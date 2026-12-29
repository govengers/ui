---
name: selection
tier: primitive
group: Modules
line: Which rows are ticked: one, a range with Shift, all of them
intent: [shift click, range select, multi select, select all, checkbox list, bulk selection, ticked rows]
uses: []
livewire: false
status: ready
laws: [jakobs-law]
---

# selection

`useSelection()` holds the rule behind the boxes of a list, the one people know from their files: Shift goes
from the last row ticked to this one, a nearer row makes the range shorter again, and what was ticked before
it comes back. A single file, `ui/selection.ts`; [Table](Table/Table.md) and
[ItemList](ItemList/ItemList.md) have it built in.

## When to use it

- A list of your own whose rows are ticked to do something with several: tiles with pictures, a calendar.

## Use something else when

- Rows in columns: `selectable` of [Table](Table/Table.md).
- Rows of two lines: `selectable` of [ItemList](ItemList/ItemList.md).
- A few choices in a form: a group of [Checkbox](Checkbox/Checkbox.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `selection.ts` | to change it | the rule |

Do not load:

| Skip | Why |
|------|-----|
| `selection.test.ts` | tests are not copied and not needed to use it |

## useSelection

| Argument | What |
|----------|------|
| `selected` | a ref with the keys of the ticked rows; keys of rows that are not here (another page, a filter) stay in it |
| `order` | a function that gives the keys as they stand under each other now |
| `takes` | optional: which keys can be ticked; the others are left out of a range, of "all" and of what "all" means |

| Answer | What |
|--------|------|
| `chosen` | the ticked keys as a `Set`, for `:model-value` of a box |
| `toggle(key)` | a press on a box |
| `extend(key)` | a press with Shift |
| `step(from, to)` | an arrow key with Shift: from the row with the focus to its neighbour |
| `toggleAll(keys)` | all of them, or none when all are ticked already |
| `tickedOf(keys)` | `all`, `some` or `none`, for the box over a group |
| `last()` | the row that was ticked last, also when nothing is ticked any more: there the focus goes on |
| `anchor()` | where a range would go on, for a list that steps over what cannot be ticked; `undefined` when there is none |

```ts
const selected = ref<string[]>([])
const { chosen, toggle, extend } = useSelection(selected, () => photos.value.map((photo) => photo.id))
```

## Gotchas

- The change event of a box does not say whether Shift was held: note `event.shiftKey` on its `click`.
- A selection that somebody else changed ends the range: the next Shift begins a new one.
