---
name: listbox
tier: primitive
group: Modules
line: What an option is, and what every list to choose from needs: keys, typed text, marked words, groups
intent: [active option, filter options, highlight match, listbox keys, arrow keys in a list, match typed text, accent insensitive search, type ahead, option groups, option type]
uses: [Icon]
livewire: false
status: ready
laws: [jakobs-law, postels-law]
---

# listbox

What a list to choose from needs besides its markup: what an option is (`ListOption`), the active
option under the arrow keys (`moveActive`) and under typed letters (`typeAhead`), typed text matched
without case and accents (`fold`, `matchOptions`), the typed words marked in a label (`highlight`),
options by group (`grouped`). A single file, `ui/listbox.ts`, without a component; `Select`,
`Combobox`, `CommandPalette` and `MarkdownEditor` stand on it, so options and keys are alike in all.

## When to use it

- A new piece where typing narrows a list and the arrow keys move in it.

## Use something else when

- Choosing a value: [Select](Select/Select.md), or [Combobox](Combobox/Combobox.md) for a long list.
- Searching the whole application: [CommandPalette](blocks/CommandPalette/CommandPalette.md).
- A list of actions: [Menu](Menu/Menu.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `listbox.ts` | to use it: skim; to change it: read | the behaviour |
| the card of `Combobox` | to choose one record in a form | the finished piece; this file is for building another |

Do not load:

| Skip | Why |
|------|-----|
| `listbox.test.ts` | tests are not copied and not needed to use it |
| other pieces | one piece per need |

## ListOption

| Field | Type | Meaning |
|-------|------|---------|
| `value` | `string \| number` | what the model holds |
| `label` | `string` | what is read, already translated |
| `hint` | `string` | muted at the end of the row, and matched too: a town, a number, a date |
| `detail` | `string` | behind the `hint`, never broken and not matched: what it costs. On a phone the `hint` then stands under the label and this alone at the end of the row. In the lists of Combobox, TokenField, ValuePicker and LineItems |
| `note` | `string` | a second line: what it means, or why it cannot be chosen |
| `icon`, `tone` | `IconName`, `info \| success \| warning \| danger` | an icon before the label, in the colour of a state |
| `avatar` | `string \| boolean` | a person: the address of the picture, or `true` for the initials |
| `group` | `string` | options of one group stand together under this heading |
| `disabled` | `boolean` | stands there, cannot be chosen; say why in `note` |

## Functions

| Function | Answer |
|----------|--------|
| `moveActive(active, count, key, enabled?, page?)` | the active index after a key: arrows wrap, Home and End jump, an index `enabled` refuses is skipped; with `page`, Page up and Page down go on by so many rows and stop at the ends, from the last row when the list has become shorter; `-1` when an arrow finds none; `undefined` for a key that is not the list's |
| `fold(text)` | the text as it is compared: lower case, no accents (Latin, Greek, Cyrillic), `ß` as `ss`, `ı ł ø đ æ œ` as somebody types them without them, one sigma. A search on the server compares the same way, or "aydin" finds Aydın in one list and not in the other |
| `foldName(text)` | a whole name as it is compared with another one: folded, one space between its words |
| `matchOptions(options, text)` | the options (`{ label, hint? }`) whose label and hint hold every typed word, in any order; the label that is the text first, then those that start with it, else in the given order; no fuzzy match |
| `highlight(label, query)` | the label as `{ text, match }` runs, `match` on every occurrence of each typed word, compared as `matchOptions` compares: "muller" marks "Müller". A single letter beside longer words is marked only where it stands alone: "rev D" |
| `typeAhead(labels, typed, active, enabled?)` | for a list without a text field: the next option whose label starts with the letters, around the end; the same letter again goes on to the next one; `-1` when none does |
| `grouped(options)` | `{ name, rows: { option, index }[] }[]`: options without a group first, then the groups in the order they first appear; `index` counts through all of them |

A search field over a list, whole: the rows in the order they are drawn, the active one by its value so
that it stays when others arrive above it, a whole name before the first row, the keys that are not the
list's left alone, and what a screen reader needs to follow. `take(option)` is yours.

```vue
<script setup lang="ts">
const id = useId()
const text = ref('')
const sections = computed(() => grouped(matchOptions(options, text.value)))
const rows = computed(() => sections.value.flatMap((section) => section.rows.map(({ option }) => option)))
const enabled = (index: number) => !rows.value[index]!.disabled
const activeValue = ref<string | number | null>(null)
const active = computed(() => rows.value.findIndex(({ value }) => value === activeValue.value))
const activate = (index: number | undefined) => (activeValue.value = rows.value[index ?? -1]?.value ?? null)

// Who types a whole name means it, wherever its group stands, and nobody else when it cannot be taken.
watch(text, () => {
  const named = rows.value.findIndex(({ label }) => foldName(label) === foldName(text.value))
  activate(named < 0 ? moveActive(-1, rows.value.length, 'ArrowDown', enabled) : enabled(named) ? named : -1)
}, { immediate: true })

function onKeydown(event: KeyboardEvent) {
  // An input method uses the arrows and Enter itself; with Shift, Ctrl or Cmd they are the text's.
  if (event.isComposing || event.keyCode === 229 || event.shiftKey || event.ctrlKey || event.metaKey) return
  // Asked again: it may have become unavailable since the arrow went there.
  if (event.key === 'Enter' && active.value >= 0 && enabled(active.value)) take(rows.value[active.value]!)
  else if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp'].includes(event.key)) activate(moveActive(active.value, rows.value.length, event.key, enabled, 6) ?? active.value)
  else return // Home and End move the caret.
  event.preventDefault()
}
</script>

<template>
  <input v-model="text" role="combobox" aria-label="Search customers" autocomplete="off" aria-autocomplete="list" :aria-expanded="rows.length > 0" :aria-controls="rows.length > 0 ? `${id}-list` : undefined" :aria-activedescendant="active < 0 ? undefined : `${id}-${active}`" @keydown="onKeydown">
  <div v-if="rows.length > 0" :id="`${id}-list`" role="listbox" aria-label="Customers">
    <div v-for="section in sections" :key="section.name ?? ''" :role="section.name ? 'group' : 'none'" :aria-label="section.name">
      <div v-for="{ option, index } in section.rows" :id="`${id}-${index}`" :key="option.value" role="option" :aria-selected="index === active" :aria-disabled="option.disabled || undefined" @mousedown.prevent @click="enabled(index) && take(option)">
        <template v-for="(run, nth) in highlight(option.label, text)" :key="nth"><mark v-if="run.match">{{ run.text }}</mark><template v-else>{{ run.text }}</template></template>
      </div>
    </div>
  </div>
  <p role="status">{{ t('ui.resultCount', { n: rows.length }, rows.length) }}</p>
</template>
```

A list without a text field gives every key to `moveActive`, Home and End too, and the letters to `typeAhead`.
All of it, with a server, new options and a sheet on phones, is [OptionList](OptionList/OptionList.md).

## Gotchas

- Home and End move the caret of a text field: ask `moveActive` for them only while the field is
  empty (CommandPalette) or never (Combobox, MarkdownEditor).
- Grouped options are drawn in another order than they were given. Everything that counts, the active
  index, ids, `aria-activedescendant`, counts the drawn order: the `index` of `grouped`.
- Groups win over the order of `matchOptions`: the exact label may stand below another one. Make it the active
  one by its value, wherever it is drawn.
- An `id` is built from the `index`, never from the value: a value may hold a space, and `1` and `"1"` are two values
  but one id. `aria-activedescendant` would name nothing, or the wrong one.
- `typeAhead` keeps no letters: the piece forgets them after a pause of about 700 ms.
- `highlight` answers text, never HTML: render the runs as text nodes.
- A `role="listbox"` may own options and groups of options only. "No results", a failure and a
  loading line stand outside it, and a `role="status"` that is always in the page says the first two.
