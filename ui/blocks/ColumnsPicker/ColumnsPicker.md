---
name: ColumnsPicker
tier: block
group: Lists
line: Which columns of a table are shown, and their order
intent: [column chooser, show columns, hide columns, column visibility, column order, reorder columns, table settings, table columns, useColumns]
uses: [Button, Checkbox, drag, FilterBar, format, Icon, Input, listbox, Menu, Popover, Table]
livewire: false
status: ready
laws: [choice-overload, millers-law, cognitive-bias]
---

# ColumnsPicker

The columns of a table to tick and to put in order (D34). A press on a word ticks it, the grip carries a column to
another place, and the table behind it changes at once. Reset leads back to what the page wants. `useColumns` holds the
choice, keeps it in the browser and answers the columns for the Table. In the sheet of a narrow
[FilterBar](../../FilterBar/FilterBar.md) it is a row with a page of its own.

## When to use it

- A table with more columns than most people need every day, or whose order depends on the work.

```ts
const choice = useColumns(() => [
  { key: 'name', label: t('customers.name'), required: true },
  { key: 'email', label: t('customers.email'), optional: true },
  { key: 'revenue', label: t('customers.revenue'), align: 'end' },
], { storageKey: 'customers.columns' })
```

```vue
<SearchTable :target="live.customers" :columns="choice.shown.value" row-key="id">
  <template #tools><ColumnsPicker :choice="choice" /></template>
</SearchTable>
```

## Use something else when

- Fewer rows instead of fewer columns: [FacetFilter](../FacetFilter/FacetFilter.md).
- A column that only narrow tables leave out: `hideOnPhone` or `from` on the columns of [Table](../../Table/Table.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `columns.ts` | always | `useColumns`, the options of a column |
| `ColumnsPicker.vue`, `ColumnsList.vue` | to change it | the button, the list |

Do not load:

| Skip | Why |
|------|-----|
| `ColumnsPicker.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `choice` | `ColumnChoice` | required | what `useColumns(columns, { storageKey? })` answered |
| `order` | `{ key, direction } \| null` | that of the FilterBar | `sort` of the Table: the column the rows are in the order of says so here, "newest first", also while it is hidden and no head can |
| `absent` | `string[]` | that of the Table around it | the columns a narrow table leaves out now. Needed only outside the `toolbar` of a Table: `@absent` of the Table answers them |

`columns` is a list, a ref or a getter of [Table](../../Table/Table.md)'s columns, each with two more options: `required`
(always shown; at the start it keeps its place, too) and `optional` (off until somebody wants it). `storageKey` keeps
the choice in `localStorage`.

| Of the choice | What |
|---------------|------|
| `shown` | the columns for the Table, in the person's order |
| `all`, `isOn(key)`, `changed`, `pinned` | what the list draws; `all` is also what a SearchTable can be put in order by (`order-by`), or a phone has no name for the order of a hidden column |
| `set(key, on)`, `move(key, to)`, `reset()` | the same by code |
| `undo` | after `reset()`: puts back what was there, until something else is changed |
| `release(key)` | a column that was asked for in a narrow table is again as the page wants it |

## Slots

None.

## Exposes

`open()`: opens the list (a keyboard shortcut).

## Keys

| Keys | What |
|------|------|
| `Up`, `Down`, `Home`, `End` | from box to box, past those that cannot be ticked |
| `Tab` | from a box to the grip of its row; `Enter` there opens the ways to move it |
| `Space` | ticks |
| `Alt+Up`, `Alt+Down` | moves the column |
| `Escape` | closes |

A row is dragged by its grip, with the mouse or a finger; its words tick the box. The gap shows where it lands, also while the
pointer is beside the list, and `Escape` puts it back. A press on the grip opens
"Move up", "Move down", "To the start" and "To the end" (WCAG 2.5.7).

## Motion

A lifted row leaves a gap, the others make room (`ui-list`). The columns of the table change at once.

## Texts

`ui.columns`, `ui.reset`, `ui.undo`, `ui.columnsShown`, `ui.columnNoRoom`, `ui.columnsKeys`, `ui.moveUp`, `ui.moveDown`, `ui.moveFirst`, `ui.moveLast`, `ui.moveCard`,
`ui.dragPosition`, `ui.orderedByThis`, `ui.search`, `ui.searchIn`, `ui.noMatches`.

## Agent

The button is named "Columns"; every row carries `data-column="<key>"`, its box has the column's name. By code:
`choice.set('email', true)`.

## Gotchas

- Kept is what a person decided, not the list: a column that comes later is there for everybody the way its page wants
  it, and one that is gone is left out. So a page may offer fewer in one of its views (no status in a view of one status):
  leave it out of what `useColumns` is given, not out of `shown`, or the box says that it stands there.
- A box says what stands in the table now. Where that is too narrow for a column (`from`, `hideOnPhone`) its box is empty and
  "Chosen, no room now" stands beside it; a tick brings it there all the same, because `shown` takes `from` and `hideOnPhone` off it. Unticked, it is again as the page wants it: a try on
  the phone hides nothing on the desk.
- Reset becomes Undo until something else is changed, also when the list was closed in between.
- The last column cannot be taken away. From 13 columns on they are found by typing; while a search is on the grip offers
  only the start and the end, and the search is empty after it. The panel keeps its width from the first letter on.
- A blocked or full `localStorage` keeps the choice until the page is left, silently.
