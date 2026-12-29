---
name: Table
tier: primitive
group: Lists
line: Rows to compare: sort, group, sum, open, tick and edit in place, in two lines on a phone
intent: [data grid, thumbnail grid, gallery view, tiles, sortable columns, bulk actions, sticky header, table, data table, list, row selection, row actions, responsive table, two line rows on phone, loading rows, empty state, grouped rows, row grouping, subtotals, aggregation, totals row, expandable rows, row expansion, tree table, master detail list, frozen column, pinned column, resizable columns, column resize, sorting, shift select, inline editing, cell editing, statement, ledger]
uses: [Button, Checkbox, Icon, Menu, Skeleton, Tooltip, changed, focus, format, rows, selection, tempo]
livewire: false
status: ready
laws: [fittss-law, law-of-common-region, law-of-similarity, occams-razor]
---

# Table

The one data table, a real `<table>`. It draws what it is given: the page owns the rows, their order
and the sums. Rows can stand in groups, open in place, hold rows of their own, be ticked, be the current
one beside a pane, and carry fields. Below 34rem of its own width a row takes two lines: name left,
figure right, the rest muted under them; a matrix keeps its columns.

## When to use it

- Records or figures that people compare column by column.
- The page holds the rows; sorting, ticking and folding are models, nothing is fetched here.

```vue
<Table
  v-model:sort="sort" v-model:selected="selected" :columns="columns" :rows="invoices" row-key="number"
  caption="Open invoices" selectable group-by="due" :groups="groups" @row-click="open"
>
  <template #cell-total="{ row }">{{ money(row.total) }}</template>
  <template #total-total="{ rows }">{{ money(sum(rows)) }}</template>
  <template #bulk="{ selected }"><Button variant="primary" data-action="remindCustomers" @click="remind(selected)">Send reminder</Button></template>
</Table>
```

## Use something else when

- A live list with search, filters and pages: [SearchTable](../blocks/SearchTable/SearchTable.md).
- Things people know by name or face: [Directory](../../pages/Directory/Directory.md).
- Five to seven ranked values: [BarList](../BarList/BarList.md).
- Cards that move from state to state: [Board](../blocks/Board/Board.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `table.ts` | to describe columns and groups | the types |
| `Table.vue`, `TableHead.vue`, `TableRows.vue`, `TableCells.vue`, `SelectionBar.vue`, `TablePhoneBar.vue` | to change what is drawn | the frame, the head, the rows, the cells of one row, the bars |
| `lines.ts`, `useRowActs.ts`, `useRowFocus.ts`, `useRoom.ts`, `useWidths.ts`, `moves.ts` | to change what it does | one job each |
| `Table.css`, `rows.css`, `rows.phone.css`, `tiles.css` | to change the layout | frame, rows, rows in two lines, rows as tiles |
| the cards of `Checkbox`, `Menu`, `Tooltip`, `focus`, `selection` | when their props show up here | what the composed pieces do |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Table.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

A model works unbound too: the table then keeps it.

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `columns` | `TableColumn[]` | required | see below |
| `rows` | `Row[]` | required | what is shown; the table never sorts, filters or pages |
| `rowKey` | `keyof Row \| (row) => string \| number` | required | the identity of a row, never its index |
| `sort` | `TableSort \| null` | `null` | model: `{ key, direction: 'asc' \| 'desc' }` |
| `selected` | `(string \| number)[]` | `[]` | model: row keys; keys of rows that are not here are kept |
| `allMatching` | `boolean` | `false` | model: "all 1,240 matching" was chosen. It holds from page to page, whose rows are ticked as they come; false again as soon as a box is cleared. `selected` then holds only the keys of the pages that were here, so its length is no count: `matching` is. Set it to false when what matches changes |
| `folded` | `(string \| number)[]` | `[]` | model: the keys of folded groups |
| `opened` | `(string \| number)[]` | `[]` | model: the keys of open rows |
| `current` | `string \| number \| null` | none | model: the row in the pane beside the list; bound, `null` for none yet, a press or an arrow key makes a row current |
| `widths` | `Record<string, number>` | `{}` | model: what a person made of the columns, in px; empty again after a reset |
| `caption` | `string` | none | its name for assistive technology; give one always |
| `loading` | `boolean` | `false` | rows that are here stay and a line runs under the head; without rows there are placeholders |
| `loadingRows` | `number` | `5` | placeholders; a list passes its page size, so the room is held |
| `error` | `string` | none | a sentence why the read failed: in place of the rows, or under those from before |
| `stale` | `string` | none | a sentence why the rows may be old, like a lost connection: quietly under them |
| `selectable` | `boolean` | `false` | the column of boxes; without it no bar stands over what `selected` still holds |
| `rowSelectable` | `(row) => boolean` | all | which rows have a box: a row that holds the field for a new one has none, and "select all" leaves it out |
| `matching` | `number` | none | how many match altogether; with all here ticked, the bar offers them |
| `capped` | `boolean` | `false` | the server stopped counting at `matching`: "Select all 1,000+" |
| `groupBy` | `keyof Row \| (row) => string \| number` | none | the key of the group a row is in |
| `groups` | `TableGroup[]` | from the rows | `{ key, label, count? }` in their order; an empty group stays, `count` when it has more rows than are here: its box says "all" only with `allMatching` |
| `groupTotalsOnly` | `boolean` | `false` | sums in the heads of groups and none at the foot: several currencies |
| `children` | `(row) => Row[] \| undefined` | none | the rows inside a row; `[]` only while they are on their way, `undefined` where none came |
| `hasDetail` | `(row) => boolean` | all | which rows open, with a `detail` slot |
| `rowTo` | `(row) => RouteLocationRaw \| undefined` | none | the first cell becomes the link, a press anywhere on the row follows it; undefined for a row without a page. Not together with `@row-click`, which would run as well |
| `rowName` | `(row) => string` | the first column | what names a row in its box and its opener, where two read the same: "Hotel Nordlicht, 2026-0917" |
| `rowAttrs` | `(row) => object` | none | attributes and listeners of a row: a class, what `useDrag` binds, `--ui-table-rule` for its line |
| `oneStop` | `boolean` | `false` | all rows are one tab stop; always so with `current`. For lists of more than a screen whose rows open, are pressed or ticked |
| `density` | `compact \| comfortable` | the look's | on touch a row keeps 44 px |
| `frameless` | `boolean` | `false` | no box of its own: in `<Card flush>`, in a pane |
| `height` | `string` | none | scrolls in itself and is at most this high; `100%` for a pane |
| `phoneBar` | `boolean` | `true` | `false`: narrow rows have no line for "Select all" and the order, because a [FilterBar](../FilterBar/FilterBar.md) offers it; "Select all" stands in the bar of the ticked rows then |
| `narrow` | `lines \| columns` | `lines` | `columns`: no two lines on a phone, the columns go by beside the names, which stand whole. For a matrix, a figure per month or person, that says nothing alone. `phone`, `hideOnPhone` and `phoneBar` do nothing then |
| `resizable` | `boolean` | `false` | the edges of the head can be dragged, on a phone not; to 64 px at least (a finger 88), the first column to half of the table at most |

`TableColumn`: `key`, `label`, and

| Field | Notes |
|-------|-------|
| `sortable` | `true`, or `'desc'` where the largest or latest comes first |
| `kind` | `'text'`, `'number'` or `'date'`: what its order is called on a phone, "A to Z", "Largest first", "Newest first". Figures at the end are numbers without it. A `date` has no line in front of it, as figures have |
| `align` | `'end'` for figures: one line, in `--ui-font-figures`, the head on the same edge |
| `figures` | a date or a number that stands at the start: in `--ui-font-figures` as well |
| `width` | a CSS length; without one the content decides and a long text gives way |
| `wrap` | a long text goes on in the next line instead of being cut, also what a `cell-` slot draws, also on a phone |
| `edit` | its cells hold a field, whose text then stands on the column's edge |
| `phone` | `'title'`, `'figure'` or `'detail'`; without it the first column is the title and the last `end` column the figure |
| `unit` | what the figure across from the name counts, `'pcs'`: it follows the figure in a narrow row, which has no column names |
| `hideOnPhone` | not in the two lines, except while the rows are in its order |
| `from` | how wide the table itself has to be, in rem, for the column to be there: `from: 46`. What matters least gives its room to the names. A sorted column stays, and on a phone one with a `phone` role |

`TableColumn`, `TableGroup`, `TableKey` and `TableSort` come from `Table.vue` as types.

## Slots

| Slot | Scope | Content |
|------|-------|---------|
| `cell-<key>` | `{ row, value }` | a cell; without it the value as text |
| `total-<key>` | `{ rows, group }` | the sum of a column: in the foot for all rows (`group` undefined), in the head of each group for its own. For the first column what the foot says in place of "Total". Where none of the columns with a sum has room there is no foot |
| `toolbar` | | search, filters, buttons over the table; the selection bar takes its place, until somebody goes back into it (`/`, `Shift+Tab`, its magnifier, which is there when the toolbar holds something to press or to type in) or while a search stands in it: then the bar stands at the foot |
| `bulk` | `{ selected, allMatching }` | what can be done with the ticked rows |
| `selection` | `{ selected, rows, words }` | other words than "3 selected": `{{ words }}, EUR {{ sumOf(selected) }}`. `words` has the count; `rows` are only those that are here. With `allMatching` the sum is the server's |
| `tile` | `{ row }` | makes tiles of the rows, for things known by their looks: this on top, under it the name and what a phone shows. Ticks, order, `current` and `rowAttrs` stay |
| `actions` | `{ row }` | the last column: one Button or [Menu](../Menu/Menu.md) |
| `detail` | `{ row }` | what a row shows when it is open. It ends where the text of the last column ends: amounts under the column before a last one of 9rem end at `calc(9rem + var(--ui-space-3) - var(--ui-table-inset))` |
| `group` | `{ group, rows }` | the name of a group, when text is not enough |
| `group-actions` | `{ group, rows }` | at the end of a group's head |
| `empty` | | in place of "No results"; an EmptyState |

## Events

| Event | Payload | When |
|-------|---------|------|
| `row-click` | `Row` | a press on a row, or Enter; with `current` Enter, a double press, or a press on the row that is current already, unless it is a link: on a phone what it opened lay over the list |
| `retry` | | Retry beside the error |
| `update:sort` | `TableSort` | a head is pressed: its first direction, then the other one |
| `update:selected` | `(string \| number)[]` | a box, a range, all, Clear |
| `absent` | `string[]` | the columns it has no room for now (`from`, `hideOnPhone`); at mount, too. A ColumnsPicker in the `toolbar` knows them anyway |

The other models say `update:<name>` as well. Rows look and act pressable only with `@row-click`, `rowTo` or `current`; else a press opens and closes one with something
inside. A press on a control in the row, or one that marks text, is not one on the row.

## Keys

| Key | What it does |
|-----|--------------|
| ArrowUp, ArrowDown, PageUp, PageDown, Home, End | from row to row, also from box to box |
| ArrowRight, ArrowLeft | opens a row or group, then goes to the first row in it; closes it, or goes out to what holds this one. With nothing to do the key is for the pane around it, and with Shift for the page: another month, for one |
| the arrows among tiles | where they point |
| Enter | `row-click`, or the link; without either it opens and closes the row. With Ctrl or Cmd the link opens in another tab; on a row that is no link the keys are left to the page, for a `bulk` Button with `keys="mod+enter"` |
| Enter, Shift with Enter in a field of an `edit` column that is typed in | the same field of the next row, of the one before; `change` is said, no form is sent off |
| Space | ticks the row |
| Shift with an arrow, Space or a press | ticks the range from the last row ticked, on over the head of a group |
| Ctrl or Cmd with A | ticks all, on a row or on its box |
| Escape | unticks all, before it closes a Dialog around the table; in a field or an open menu it is theirs |
| on the edge of a head: left and right, with Shift, Enter | 20 px, 4 px, all widths as they were |
| there: ArrowUp, ArrowDown | the edge before, the next one: all are one stop of Tab |

With `oneStop` Tab goes to the row it left, through that row's controls and out of the table.

## Motion

- Rows slide to new places and a new one fades in, while at least half of the list stays, it has 50 rows or fewer
  (`moves.ts`) and the change is on the screen. The sums and what stands under the table go with them ([rows](../rows.md)). Another page, a
  first load and most filters swap at once.
- A row the person's own act brought, created or put back by an undo, is tinted for a moment
  ([changed](../changed.md)); one that somebody else added only fades in, and so does the one that comes up from the next page after a delete.
- Once a row was ticked the columns of a table with sums stay where they stand, whatever the foot adds up then; another list, or
  another width, sets them anew.
- The selection bar fades in over the toolbar, fades out where it stood, and stays above the head where that has scrolled away. Without a toolbar, and
  always on a phone, it stands at the lower edge of the screen, or under the table where that ends before it. No row moves.
- Scrolled sideways the columns come to rest where one begins, and fade at the edges behind which more follow.
- Placeholders and the running line come after `--ui-loading-delay`.

## Agent

`<table>` with its roles and `caption`; `aria-sort` on the sorted head, whose button has the column's
name; each row is named by its first column (`th scope="row"`), its box is "Select <name>", its opener
"Details of <name>" with `aria-expanded`; the row in the pane has `aria-current`, a ground and a line around it, and only the line while others are ticked: then the ground says what Delete is about. Rows carry
`data-key`, heads of groups `data-group`. A row inside a row says whose it is ("Square tube, in Frame"). The edge
of a head is a separator with the width as its value. A `role="status"` says what is ticked, and "Loading" while the
first rows, or those inside an open one, are on their way. Buttons in `bulk` and `actions` carry `data-action`. What
goes with the focus in it hands it on: a row to the next one, what an open row shows to that row.

## Gotchas

- The column that names the row comes first, in words a person would say: it is the row header, the
  first line on a phone and the name of its box. Another column takes that over with `phone: 'title'`.
  It is also the link of `rowTo`, at every width.
- On a phone there are no column names. A second figure keeps its name, because "12" says nothing; text
  has to speak for itself ("Due 14.03." instead of "14.03.") or gets `hideOnPhone`.
- The second line has room for two or three values; leave the others out with `hideOnPhone`.
- The two lines go by the table's own width, so also in a drawer. In a flex row it needs a width (`flex: 1`).
- Wider than its box it scrolls sideways in itself, with the first column held. Its head no longer sticks to the
  page then: give such a table a `height`.
- The head, the head of the group and the foot stick at `--ui-sticky-top` and `--ui-sticky-bottom`,
  which `AppShell`, `Dialog` and `Sheet` set. A scroll box of your own sets them to `0px`.
  Under fewer than eight rows, and in a window lower than 30rem, the foot does not stick.
- A value changed where it stands is a [ValuePicker](../ValuePicker/ValuePicker.md) in the cell, text at
  rest. A field that always stands there takes `edit` on its column: an `Input`, a `Select`, a
  [NumberField](../NumberField/NumberField.md) with `block` and `:buttons="false"`. Its name has the row in it ("Quantity of Bearing 6204"). The page saves, on `change`.
- A cut text is shown whole in a tooltip on hover and when its row has the focus; rows without a link, a press or a
  box have no focus: `wrap`. What a `cell-` slot cuts, it explains itself, and with `width: 0; min-width: 100%` it does
  not widen the column. On a phone a name stands whole.
- A Button in `bulk` or `actions` may be pressed twice before the answer is there: give it `loading`.
- Where a press takes its row away, a second one within 350 ms does nothing on the row that came up under the pointer: it may be the other
  half of a double click, and "Mark as paid" would pay two. Rows that stood still take every press.
- Rows inside a row have no box and no key ticks them: they go with the row that holds them, and stand on its ground.
- Give every column but one a `width`, enough for what stands in it, and that one takes the rest. Without it the content decides, and
  the columns move when the first rows come and with every other page, order or search.
- Tiles have no sums and no heads: the order stands over them. With `v-if` on `tile` a Button goes there and back.
- `loading` goes with `!error` from a livewire read, else a refused read stays busy.
- `actions` holds one Button or Menu, on the edge of the figures. While its menu is open the row is marked, also without a pointer over it. On a phone all rows keep the widest one's room.
- Tick rows beforehand only where the page proposes what is usually right and it can be taken back or is asked about first: bills
  that are due. Never where rows are destroyed.
- Ticks outlive a filter and a page: the bar says so ("3 selected, 2 not shown"), and `bulk` is done with all of
  them. Where that is wrong, clear `selected`.
- `bulk` with `allMatching`: send the filter, not the keys, which are only those that were here. It holds two or
  three small Buttons; more go into a Menu.
- About 500 rows are fine, more belong on pages ([Pagination](../Pagination/Pagination.md)); nothing is virtualised.
- On paper toolbar, boxes, openers and `actions` are left out and cut texts are whole. A row is never torn between two sheets, the
  names of the columns stand on each, the sums once, at the end.
- How it is drawn is the look's: `--ui-table-*`, `--ui-row-py` and `--ui-table-row-min` for the height,
  `--ui-font-figures` for figures.
