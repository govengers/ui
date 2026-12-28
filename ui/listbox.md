---
name: listbox
tier: primitive
group: Modules
line: Arrow keys, text match and marked words for a list under a text field
intent: [active option, filter options, highlight match, listbox keys, arrow keys in a list, match typed text, accent insensitive search]
uses: []
livewire: false
status: ready
laws: [jakobs-law, postels-law]
---

# listbox

What a list driven from a text field needs besides its markup: the active option under the arrow
keys (`moveActive`), typed text matched without case and accents (`fold`, `matchOptions`), the
typed words marked in a label (`highlight`). A single file, `ui/listbox.ts`, without a component;
`Combobox`, `CommandPalette` and `MarkdownEditor` use it, so the keys behave alike in all three.

## When to use it

- A new piece where typing narrows a list and the arrow keys move in it.

## Use something else when

- Choosing a value: [Combobox](Combobox/Combobox.md).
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

## Functions

| Function | Answer |
|----------|--------|
| `moveActive(active, count, key, enabled?)` | the active index after a key: arrows wrap, Home and End jump, an index `enabled` refuses is skipped; `-1` when an arrow finds none; `undefined` for a key that is not the list's |
| `fold(text)` | the text as it is compared: lower case, no accents (Latin, Greek, Cyrillic), `ß` as `ss` |
| `matchOptions(options, text)` | the options (`{ label, hint? }`) whose label and hint hold every typed word, in any order; labels that start with the text first, else in the given order; no fuzzy match |
| `highlight(label, query)` | the label as `{ text, match }` runs, `match` on every case-insensitive occurrence of each typed word |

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
- `highlight` keeps accents apart, `matchOptions` does not: "muller" finds "Müller" and marks nothing.
- `highlight` answers text, never HTML: render the runs as text nodes.
- A `role="listbox"` may own options and groups of options only. "No results", a failure and a
  loading line stand outside it, and a `role="status"` that is always in the page says the first two.
