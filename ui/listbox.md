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
| `note` | `string` | a second line: what it means, or why it cannot be chosen |
| `icon`, `tone` | `IconName`, `info \| success \| warning \| danger` | an icon before the label, in the colour of a state |
| `avatar` | `string \| boolean` | a person: the address of the picture, or `true` for the initials |
| `group` | `string` | options of one group stand together under this heading |
| `disabled` | `boolean` | stands there, cannot be chosen; say why in `note` |

## Functions

| Function | Answer |
|----------|--------|
| `moveActive(active, count, key, enabled?)` | the active index after a key: arrows wrap, Home and End jump, an index `enabled` refuses is skipped; `-1` when an arrow finds none; `undefined` for a key that is not the list's |
| `fold(text)` | the text as it is compared: lower case, no accents (Latin, Greek, Cyrillic), `ß` as `ss` |
| `matchOptions(options, text)` | the options (`{ label, hint? }`) whose label and hint hold every typed word, in any order; labels that start with the text first, else in the given order; no fuzzy match |
| `highlight(label, query)` | the label as `{ text, match }` runs, `match` on every occurrence of each typed word, compared as `matchOptions` compares: "muller" marks "Müller" |
| `typeAhead(labels, typed, active, enabled?)` | for a list without a text field: the next option whose label starts with the letters, around the end; the same letter again goes on to the next one; `-1` when none does |
| `grouped(options)` | `{ name, rows: { option, index }[] }[]`: options without a group first, then the groups in the order they first appear; `index` counts through all of them |

```ts
const next = moveActive(active.value, rows.value.length, event.key, (index) => !rows.value[index]!.disabled)
if (next !== undefined) {
  event.preventDefault()
  active.value = next
}
```

## Gotchas

- Home and End move the caret of a text field: ask `moveActive` for them only while the field is
  empty (CommandPalette) or never (Combobox, MarkdownEditor).
- Return first while `event.isComposing`: an input method uses the arrows and Enter itself.
- Grouped options are drawn in another order than they were given. Everything that counts, the active
  index, ids, `aria-activedescendant`, counts the drawn order: the `index` of `grouped`.
- `typeAhead` keeps no letters: the piece forgets them after a pause of about 700 ms.
- `highlight` answers text, never HTML: render the runs as text nodes.
- A `role="listbox"` may own options and groups of options only. "No results", a failure and a
  loading line stand outside it, and a `role="status"` that is always in the page says the first two.
