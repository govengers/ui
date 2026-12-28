---
name: Table
tier: primitive
group: Lists
line: Rows to compare: sort, group, sum, open, tick and edit in place, in two lines on a phone
intent: [data grid, thumbnail grid, gallery view, tiles, sortable columns, bulk actions, sticky header, table, data table, list, row selection, row actions, responsive table, two line rows on phone, loading rows, empty state, grouped rows, subtotals, totals row, expandable rows, tree table, master detail list, frozen column, resizable columns, shift select, inline editing, statement, ledger]
uses: [Button, Checkbox, Icon, Menu, Skeleton, Tooltip, changed, focus, format, selection]
livewire: false
status: ready
laws: [fittss-law, law-of-common-region, law-of-similarity, occams-razor]
---

# Table

The one data table, a real `<table>`. It draws what it is given: the page owns the rows, their order
and the sums. Rows can stand in groups that fold, open in place, hold rows of their own, be ticked, be
one of them the current one beside a pane, and carry fields. Below 34rem of its own width a row takes
two lines: name left, figure right, the rest muted under them.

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
  <template #bulk="{ selected }"><Button variant="primary" @click="remind(selected)">Send reminder</Button></template>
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
| `Table.vue`, `TableHead.vue`, `TableRows.vue`, `TableCells.vue`, `SelectionBar.vue`, `TablePhoneBar.vue`, `TableTip.vue` | to change what is drawn | the frame, the head, the rows, the cells of one row, the bars, the tooltip |
| `lines.ts`, `useRowActs.ts`, `useRowFocus.ts`, `useRoom.ts`, `useWidths.ts`, `moves.ts` | to change what it does | one job each |
| `Table.css`, `rows.css`, `rows.phone.css`, `tiles.css` | to change the layout | frame, rows, rows in two lines, rows as tiles |
| the cards of `Checkbox`, `Menu`, `Tooltip`, `focus`, `selection` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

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
| `allMatching` | `boolean` | `false` | model: "all 1,240 matching" was chosen. It holds from page to page, whose rows are ticked as they come; false again as soon as a box is cleared. Set it to false when what matches changes |
| `folded` | `(string \| number)[]` | `[]` | model: the keys of folded groups |
| `opened` | `(string \| number)[]` | `[]` | model: the keys of open rows |
| `current` | `string \| number \| null` | none | model: the row in the pane beside the list; bound, with `null` for none yet, a press or an arrow key makes a row current |
| `widths` | `Record<string, number>` | `{}` | model: what a person made of the columns, in px; empty again after a reset |
| `caption` | `string` | none | its name for assistive technology; give one always |
| `loading` | `boolean` | `false` | rows that are here stay and a line runs under the head; without rows there are placeholders |
| `loadingRows` | `number` | `5` | placeholders; a list passes its page size, so the room is held |
| `error` | `string` | none | a sentence why the read failed: in place of the rows, or under the rows from before |
| `stale` | `string` | none | a sentence why the rows may be old, like a lost connection: quietly under them, so none of them moves |
| `selectable` | `boolean` | `false` | the column of boxes |
| `matching` | `number` | none | how many rows match altogether; with all here ticked, the bar offers to select them all |
| `groupBy` | `keyof Row \| (row) => string \| number` | none | the key of the group a row is in |
| `groups` | `TableGroup[]` | from the rows | `{ key, label, count? }` in their order; an empty group stays, `count` when it has more rows than are here |
| `groupTotalsOnly` | `boolean` | `false` | sums in the heads of groups and none at the foot: several currencies |
| `children` | `(row) => Row[] \| undefined` | none | the rows inside a row; `[]` while they are on their way |
| `hasDetail` | `(row) => boolean` | all | which rows open, with a `detail` slot |
| `rowTo` | `(row) => RouteLocationRaw \| undefined` | none | the first cell becomes the link, a press anywhere on the row follows it; undefined for a row without a page of its own |
| `rowName` | `(row) => string` | the first column | what names a row in its box and its opener, where two of them read the same: "Hotel Nordlicht, 2026-0917" |
| `rowAttrs` | `(row) => object` | none | attributes and listeners of a row: a class, what `useDrag` binds |
| `oneStop` | `boolean` | `false` | all rows are one tab stop; always so with `current`. For lists of more than a screen. Only where a row itself does something: it opens, is pressed, ticked or current |
| `density` | `compact \| comfortable` | the look's | on touch a row keeps 44 px |
| `frameless` | `boolean` | `false` | no box of its own: in `<Card flush>`, in a pane |
| `height` | `string` | none | scrolls in itself and is at most this high; `100%` for a pane |
| `phoneBar` | `boolean` | `true` | `false`: narrow rows have no line for "Select all" and the order over them, because a [FilterBar](../FilterBar/FilterBar.md) offers the order; the bar of the ticked rows then stands as a whole at the lower edge of the screen |
| `resizable` | `boolean` | `false` | the edges of the head can be dragged; the first change holds every column at the width it has |

`TableColumn`: `key`, `label`, and

| Field | Notes |
|-------|-------|
| `sortable` | `true`, or `'desc'` where the largest or latest comes first |
| `kind` | `'text'`, `'number'` or `'date'`: what its order is called where a narrow table offers it, "A to Z", "Largest first", "Newest first". Figures at the end are numbers without it, everything else is "Ascending". A `date` has no line in front of it, as figures have |
| `align` | `'end'` for figures: one line, in `--ui-font-figures`, the head on the same edge |
| `figures` | a date or a number that stands at the start: in `--ui-font-figures` as well |
| `width` | a CSS length; without one the content decides and a long text gives way |
| `wrap` | a long text goes on in the next line instead of being cut; what a `cell-` slot draws too, which stands on one line otherwise. In the two lines of a phone as well: it takes as many as it needs, and what stands beside it goes under it |
| `edit` | its cells hold a field, whose text then stands on the column's edge |
| `phone` | `'title'`, `'figure'` or `'detail'`; without it the first column is the title and the last `end` column the figure |
| `unit` | what the figure across from the name counts, `'pcs'`: it follows the figure in a narrow row, which has no column names |
| `hideOnPhone` | not in the two lines, except while the rows are in its order |
| `from` | how wide the table itself has to be, in rem, for the column to be there: `from: 46`. What matters least gives its room to the names before they are cut. It covers `hideOnPhone`; a sorted column stays, and in the two lines of a phone one with a `phone` role of its own is there all the same |

`TableColumn`, `TableGroup`, `TableKey` and `TableSort` come from `Table.vue` as types.

## Slots

| Slot | Scope | Content |
|------|-------|---------|
| `cell-<key>` | `{ row, value }` | a cell; without it the value as text |
| `total-<key>` | `{ rows, group }` | the sum of a column: in the foot for all rows (`group` undefined), in the head of each group for its own. For the first column it is what the foot says in place of "Total": "Result", "To pay" |
| `toolbar` | | search, filters, buttons over the table; the selection bar takes its place, until somebody goes back into it (`/`, `Shift+Tab`, the magnifier in the bar): then the bar stands at the foot |
| `bulk` | `{ selected, allMatching }` | what can be done with the ticked rows |
| `selection` | `{ selected, rows, words }` | other words than "3 selected": `{{ words }}, EUR {{ sumOf(selected) }}`. Count and add up by `selected`: `rows` are only the ticked ones that are here, and what is done takes all of them |
| `tile` | `{ row }` | makes tiles of the rows, for things known by their looks: this on top, under it the name and what a phone shows. Ticks, order, `current` and `rowAttrs` stay |
| `actions` | `{ row }` | the last column: one Button or [Menu](../Menu/Menu.md) |
| `detail` | `{ row }` | what a row shows when it is open |
| `group` | `{ group, rows }` | the name of a group, when text is not enough |
| `group-actions` | `{ group, rows }` | at the end of a group's head |
| `empty` | | in place of "No results"; an EmptyState |

## Events

| Event | Payload | When |
|-------|---------|------|
| `row-click` | `Row` | a press on a row, or Enter; with `current` Enter, a double press, or a press on the row that is current already: on a phone what it opened lay over the list |
| `retry` | | Retry beside the error |
| `update:sort` | `TableSort` | a head is pressed: its first direction, then the other one |
| `update:selected` | `(string \| number)[]` | a box, a range, all, Clear |
| `absent` | `string[]` | the columns it is too narrow for now, by `from` and `hideOnPhone`; at mount, too. A ColumnsPicker in the `toolbar` knows them without it |

Bind `@row-click` and rows look and act pressable; without it, `rowTo` or `current` they are plain, except that
a press on one with something inside opens and closes it.
A press on a control in the row, or one that marks text, is not one on the row.

## Keys

| Key | What it does |
|-----|--------------|
| ArrowUp, ArrowDown, PageUp, PageDown, Home, End | from row to row, also from box to box |
| ArrowRight, ArrowLeft | opens a row or group, then goes in; closes it, or goes out to the row or the group that holds this one |
| the arrows among tiles | where they point |
| Enter | `row-click`, or the link; without either it opens and closes the row |
| Enter, Shift with Enter in a field of an `edit` column | the same field of the next row, of the one before |
| Space | ticks the row |
| Shift with an arrow, Space or a press | ticks the range from the last row ticked |
| Ctrl or Cmd with A | ticks all, on a row or on its box |
| Escape | unticks all |
| on the edge of a head: arrows, with Shift, Enter | 20 px, 4 px, all widths as they were |

With `oneStop` Tab goes to the row it left, through that row's controls and out of the table.

## Motion

- Rows slide to new places and a new one fades in, while at least half of the list stays and it has 50
  rows or fewer (`moves.ts`); a longer one stays quick instead. Another page, a first load and most filters swap at once.
- A row the person's own act brought, created or put back by an undo, is tinted for a moment
  ([changed](../changed.md)); one that somebody else added only fades in.
- A change that starts above the screen swaps at once, so the row being read stays under the eye.
- The selection bar fades in over the toolbar, and where that has scrolled away it stays above the head, whose
  column names one still needs. Without a toolbar it stands at the lower edge of the screen, or under the table
  where that ends before it. No row moves. On a phone it stands where Select all and the order stood, and its
  actions at the lower edge of the screen; with `phoneBar` off all of it there.
- Scrolled sideways the columns come to rest where one begins, and fade beside the held names and at the edge
  behind which more of them follow.
- When the last row goes, the columns stay where they stood until new rows come.
- Placeholders and the running line come after `--ui-loading-delay`. The line runs as in a
  [ProgressBar](../ProgressBar/ProgressBar.md); with reduced motion it rests pale in the middle.
- `prefers-reduced-motion`: everything is in place at once.

## Agent

`<table>` with its roles and `caption`; `aria-sort` on the sorted head, whose button has the column's
name; each row is named by its first column (`th scope="row"`), its box is "Select <name>", its opener
"Details of <name>" with `aria-expanded`; the row in the pane has `aria-current`. Rows carry
`data-key`, heads of groups `data-group`. A row inside a row says whose it is ("Square tube, in Frame"). The edge of a
head with `resizable` is a separator with the width as its value. A `role="status"` says what is ticked, and
"Loading" while the first rows are on their way. Buttons in `bulk` and `actions` carry `data-action`.

## Gotchas

- The column that names the row comes first, in words a person would say: it is the row header, the
  first line on a phone and the name of its box. Another column takes that over with `phone: 'title'`.
- On a phone there are no column names. A second figure keeps its name, because "12" says nothing; text
  has to speak for itself ("Due 14.03." instead of "14.03.") or gets `hideOnPhone`.
- The second line has room for two or three values; leave the others out with `hideOnPhone`.
- The two lines are a container query on the table's own width: in a drawer or a pane it does the same.
  In a flex row the table needs a width (`flex: 1`).
- Wider than its box it scrolls sideways in itself, with the first column held. A box that scrolls
  sideways holds the head too, so the head no longer sticks to the page; give such a table a `height`.
- The head, the head of the group and the foot stick at `--ui-sticky-top` and `--ui-sticky-bottom`,
  which `AppShell`, `Dialog` and `Sheet` set. A scroll box of your own sets them to `0px`.
  Under fewer than eight rows the foot does not stick.
- A value changed where it stands is a [ValuePicker](../ValuePicker/ValuePicker.md) in the cell, text at
  rest. A field that always stands there takes `edit` on its column: an `Input`, a `Select`, a
  [NumberField](../NumberField/NumberField.md) with `block` and `:buttons="false"`. Its name has the row in it ("Quantity of Bearing 6204"). The page saves, on `change`.
- A cut text is shown whole in a tooltip on hover and when its row has the focus. What a `cell-` slot
  cuts, it explains itself. On a phone, where nothing hovers, a name takes up to three lines instead, and what
  a slot drew stays in one piece on the next line.
- A matrix, a column per month, has no place in two lines. Its sum is the figure, the others get `hideOnPhone`
  and are `sortable`: the order menu brings the one that is asked for into the second line.
- Rows inside a row have no box and no key ticks them: they go with the row that holds them.
- Columns stand elsewhere under placeholders than under the first rows, unless they have a `width`.
- Under groups the names of the rows step back to normal weight, so the name of the group leads.
- Tiles have no sums and no heads: the order stands over them. With `v-if` on `tile` a Button goes there and back.
- `loading` goes with `!error` from a livewire read, else a refused read stays busy.
- `actions` holds one Button or Menu, on the edge of the figures. On a phone all rows keep the widest one's room.
- Ticks outlive a filter and a page, because people collect across them. The bar says so ("3 selected, 2
  not shown", in a folded group, too); what is done in `bulk` is done with all of them. Where that is wrong,
  clear `selected`.
- `bulk` with `matching`: with `allMatching` send the filter to the server, not the keys, which are only
  those that were here.
- `bulk` holds two or three small Buttons, on one line with the count; more go into a Menu.
- About 500 rows are fine, more belong on pages ([Pagination](../Pagination/Pagination.md)); nothing is
  virtualised, so the browser's search and a print have every row.
- How it is drawn is the look's: `--ui-table-*` for box, rules, head, stripes, groups and sums,
  `--ui-row-py` and `--ui-table-row-min` for the height, `--ui-font-figures` for figures.
