---
name: SearchTable
tier: block
group: Lists
line: Live list with search, order, ticked rows and pages
intent: [data table, live table, list toolbar, search table, live list, list page, searchable list, filtered list, paginated list, cursor pagination list, list with bulk actions, list with row menu]
uses: [address, Button, EmptyState, failure, FilterBar, format, Menu, Pagination, submit, Table, Tooltip, way]
livewire: true
status: ready
laws: [cognitive-load, doherty-threshold, flow, parkinsons-law, postels-law, selective-attention]
---

# SearchTable

The live list of the `ListPage` recipe (D32) over one livewire list read: one row with the search, the
filters as chips and the tools of the view (a [FilterBar](../../FilterBar/FilterBar.md)), the `Table` with order,
ticked rows and a row menu, and the pager in offset or cursor mode. On a phone the row is the search and one button,
"Filter and sort", with a sheet behind it. With ticked rows their bar stands in the place of the toolbar, on a phone at the lower edge of the screen. Loading,
refused, empty and stale states are built in, and with `sync-query` all of it stands in the address. The facet filter
is a sibling block: the page passes its document in as `filter`.

## When to use it

- The list of one kind of record, read over livewire.
- Filters go into its `toolbar` slot, the choice of columns into `tools`.

```vue
<SearchTable v-model:selected="selected" :target="live.customers" :filter="filter" :columns="choice.shown.value" row-key="id" caption="Customers"
  searchable search-label="Search customers" selectable sync-query :noun="(n) => t('customers.noun', n)" :row-to="(row) => ({ name: 'customers.detail', params: { id: row.id } })">
  <template #toolbar><FacetFilter v-model="clauses" :facets="facets" :distinct="live['customers.distinct']" sync-query /></template>
  <template #tools><ColumnsPicker :choice="choice" /></template>
  <template #cell-revenue="{ row }">{{ formatCurrency(row.revenue, locale, 'EUR') }}</template>
  <template #bulk="{ selected }"><Button size="sm" data-action="exportCustomers" @click="exportThem(selected)">Export</Button></template>
</SearchTable>
```

## Use something else when

- A few rows the page already has: [Table](../../Table/Table.md).
- The whole page with tabs, drawer and create dialog:
  [ListPage](../../../pages/ListPage/ListPage.md).
- Work that moves through columns: [Board](../Board/Board.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `SearchTable.vue`, `searchTable.ts`, `useListAddress.ts` | to use it: skim; to change it: read | the behaviour |
| `useWalk.ts` | to change the steps from record to record | where the open one stands, over the edge of a page, and when it is gone |
| the cards of `Table`, `FilterBar`, `Pagination`, `Menu`, `EmptyState` | when their props show up here | what the composed pieces do |
| `ui/tokens.md` | only when changing the look | the tokens it reads |
| `@/api/runtime`, `@/api/vue` types named under "With livewire" | when wiring it | the descriptor props |

Do not load:

| Skip | Why |
|------|-----|
| `SearchTable.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `target` | `LiveTarget<Query, ListResponse<Item>>` | required | the list read, e.g. `live.customers`; types `Item` and the filter |
| `filter` | `Query['filter'] \| undefined` | none | the page's filter document: FacetFilter's clauses through `toFilterDocument(clauses, { base, facets })` from `FacetFilter/facets.ts`, or a tab's; the search is added beside its `where` |
| `of` | `unknown` | none | what it is a list of where one place shows several: the tab. No `:key` for that, it leaves an empty table for as long as the read takes. The rows before stay until those of the new one are there, and `columns`, `selectable` and `groupBy` change with them; the order is `defaultSort` again, and a tab that was empty says nothing of the next one |
| `columns` | `TableColumn[]` | required | as on `Table`; `kind` gives the order its words in the sheet of a phone, "Newest first". All but one with a `width`, or they stand elsewhere on every page. Those that change together with the filter or `of` come with its rows |
| `rowKey` | `keyof Item \| (row) => string \| number` | required | livewire items: `"id"` |
| `defaultSort` | `TableSort \| undefined` | none | `{ key, direction }`; none is the resource's default sort |
| `orderBy` | `TableColumn[]` | `columns` | what a phone can put it in order by, where `columns` are only those somebody has chosen: `choice.all.value` of [useColumns](../ColumnsPicker/ColumnsPicker.md) |
| `pageSize` | `number` | `25` | the read's `limit`, and the number of placeholder rows on a load; the rows-per-page select changes it in offset mode. Where the resource's `MaximumLimit` is lower the pages are counted in the rows that come |
| `mode` | `offset \| cursor` | `offset` | must match the resource: cursor resources have no total; read once. By cursor the pager says which rows these are, "26–50" |
| `countCap` | `number` | none | offset: the resource's `CountCap`, if it has one. A total above it is shown as "1,000+", in the offer to select all, too, and the pager leads on past it; without it a capped total looks like the whole. The end is known once a page is not full, or the one after a full one is empty |
| `selectable` | `boolean` | `false` | checkbox column and selection bar |
| `selectMatching` | `boolean` | `false` | with all rows of the page ticked the bar offers "Select all 1,248", once it is known how many match. Only where the actions in `bulk` heed `allMatching` |
| `rowActions` | `(row) => MenuItem[]` | none | one `Menu` per row in the actions column, named "Actions for <first column>" |
| `searchable` | `boolean` | `false` | the search box; its text goes into the filter document's `search` 200 ms after the last key, and at once when somebody leaves the box |
| `searchLabel` | `string \| undefined` | `ui.search` | name and placeholder of the search box; name the noun ("Search customers") |
| `syncQuery` | `boolean` | `false` | `sort`, `page`, `search` and `size` stand in the address, what is as the list begins stays out; a link, Back and the menu change the list, and a link with a filter opens on its page. The prop is read once |
| `way` | `string` | none | the name the list goes by, `customers`: how it was left is kept for the page of a record, where [RecordNav](../RecordNav/RecordNav.md) goes through it and [way](../../way.md) leads back. The prop is read once |
| `noun` | `(n: number) => string` | none | what is listed, in the form that fits: "1–25 of 312 customers", "Show 38 customers" |
| `knownTotal` | `number \| undefined` | none | how many there are, where the page says it over the list already: the count of the tab. So many placeholder rows stand there on a load, and a list of one page has no foot that says the number again; one that a search has made shorter has it |
| `current` | `string \| number \| null` | none | model: the row in a pane beside the list, `null` for none yet; as on `Table` |
| `open` | `string \| number \| null` | none | model: the record that is open over the list or beside it, in a [DetailDrawer](../DetailDrawer/DetailDrawer.md). A press on a row or Enter opens one; while one is open it is the marked row, and a press and the arrow keys go to another. With `rowTo` Enter and a second press lead to the page, and so does the name with <kbd>Ctrl</kbd>, <kbd>Cmd</kbd> or the middle button; a plain press on it does what one on the rest of the row does |
| `allMatching` | `boolean` | `false` | model: all that match were chosen. Another filter or search ends it |
| `emptyTitle` | `string \| undefined` | `ui.noResults` | title of the empty state while nothing narrows the list; a search and the filters are named in it by themselves |
| `caption` | `string \| undefined` | none | the table's hidden caption |
| `hideStale` | `boolean` | `false` | drops the muted stale line, for a page that shows its own stale notice |
| `rowTo`, `rowName`, `rowAttrs`, `groupBy`, `groups`, `groupTotalsOnly`, `children`, `hasDetail`, `density`, `frameless` | as on `Table` | none | handed on as they are. Groups and sums are those of the page: sort by the group, and take a sum of all pages from the server |

Models: `v-model:selected` (row keys, optional: unbound it is internal) and `v-model:search`
(optional: bind it to preset or read the search).

## Slots

| Slot | Scope | Content |
|------|-------|---------|
| `toolbar` | | what narrows the list, beside the search: `FacetFilter`, whose chips follow its button. On a phone its facets are rows of the sheet |
| `tools` | | the tools of the view, at the end of the row: `ColumnsPicker`, list or board. On a phone rows of the sheet, too |
| `cell-<key>`, `total-<key>`, `tile`, `detail`, `group`, `group-actions`, `selection` | as on `Table` | passed through. `total-<key>` also gets `old`: the rows are still those of the filter before, so a sum the page has read for the new one does not belong under them yet |
| `bulk` | `{ selected, allMatching, filter }` | what can be done with the ticked rows, in the bar that takes the place of the toolbar. With `allMatching` send `filter`, not the keys |
| `empty` | `{ search, filters, clear, stale }` | replaces the empty state, which names the search and the filters and takes them away. `search` and `filters` (one sentence each) are those of the last query that was answered, so a first run is `!search && filters.length === 0`; `clear()` is `clearFilters()`. `stale` is true while the rows and total on screen are not known to be the current query's (a changed filter, search, sort or page whose first page has not arrived, or a socket that is not open; livewire D76), so an empty state that tells cases apart by the current query (a first run against a filtered list) keeps what it showed until `stale` is false |

Exposed through a template ref: `clearSearch()`, which empties the box and the search at once, a
text still in the 200 ms debounce included; `clearFilters()`, which takes the filters in the bar as well and emits `clear`;
`walk`, the way through the list for the record that is `open`, over its pages: `:walk="list?.walk"` on a DetailDrawer, and
`walk.row` is that record as the list has it. The step over the edge of a page knows that it waits (`coming`) and that the page did
not come (`again`). `loading` is true until there are rows or the word that there are none, for what stands beside the list and
waits with it. `old` is true while the rows are still those of another filter or search, as the `total-` slots hear it.

## Events

| Event | Payload | When |
|-------|---------|------|
| `row-click` | `Item` | a row is clicked or Enter is pressed on it; binding it makes rows clickable |
| `update:selected` | `(string \| number)[]` | the selection changed |
| `update:search` | `string` | the debounced search changed |
| `clear` | none | "Clear all" or "Clear filters" was pressed: the page empties what it narrows by outside the bar |
| `rows` | `Item[]` | the rows on screen changed (at mount too) |
| `total` | `number \| null` | the total under filter and search changed; `null` until the first page (at mount); kept while a page loads; feeds a subtitle or tab count without a second read |

## With livewire

Takes the list read as `target` (D5); the block calls `useLiveList(target, { filter, sort,
limit, mode })` and `useLiveStatus()` on the provided pair. The page names the descriptor and
nothing else: `<SearchTable :target="live.customers" :filter="facetDocument" ... />`.
Mutations stay on the page (row actions, bulk actions); their pushes update the rows in place,
no local upsert. A filter, search or sort change keeps the last rows on screen until the new
first page arrives; the end of the connection (logout, 4401) or a new pair (account switch) never
keeps them. In offset mode a page whose rows all left (deletes, live changes) steps back to the
last page instead of standing empty past it, with placeholders until that page arrives, never an
empty state. A page that has rows never steps back: under a count cap the total is a lower bound.
A page that does not come leaves the rows and their range as they were, with the way back open.
Another page is read from its first row: when its rows are there, the head of the list comes back into
sight if it is out of it, and the focus stays on the pager. Paged by key the list does not scroll, or the focus would be
out of sight. A page that did not come leaves the pager on the one before; the next press asks again.

## Agent

The search box is `<input type="search" name="search">` labelled by `searchLabel` ("Search" by
default); sort headers, row checkboxes and the pager are named by `Table` and `Pagination`. All rows
together are one tab stop, the arrow keys go through them (the keys are on `Table`'s card), and <kbd>Down</kbd> in the
search box leads to the first one, of the text that stands in the box: pressed before its rows are there, it waits for
them. Where a row is current already, that one is from then on. The filters open with
`data-action="filter"` on every width. Row
menu items carry `data-action` from
`MenuItem.action`; bulk buttons in the `bulk` slot carry their own. Sort, page and search in the
URL (`syncQuery`) let the agent link to a list state. A `role="status"` says what a search found ("3 results").

## Gotchas

- Placeholder rows, as many as the page size, show only while `!error && loading` and nothing was
  loaded yet, after `--ui-loading-delay` (a faster read shows none). A changed search, filter, sort or
  page keeps the rows before it, with a line running under the head until the new ones are there.
- A failed read says why, with Retry: in the place of the rows, or on a line under the rows and the
  total of the query before, which stay (livewire D76, its first page never arrives). There it stands until new rows came, also while Retry is on its way. What is not there or
  not for this person (`not_found`, `forbidden`) has no Retry, because asking again changes nothing.
- Ticks outlive a search, a filter and a page, and the bar says how many of them are not shown. To look for more, the keyboard
  goes back into the toolbar (the page's `/`): it has its place again then, and the bar lies over the head of the table. A ticked row that
  somebody deletes is ticked no longer.
- Below 34rem of its own width the Table shows its rows in two lines; the order stands in the sheet then, "Select all" in
  the bar of the ticked rows. Without a search, toolbar or tools there is no sheet, and Table has its own line for both.
- The block is a size container like Table: inside a flex row it needs a width (`flex: 1` or
  `width: 100%`).
- Live errors carry no HTTP status: the text branches on `error.code`; every other failure is a sentence for a person, by `errorText` of [submit](../../submit.md).
- A dropped socket keeps the last rows on screen with the muted `ui.stale` line under them (`hideStale`
  drops it where the page has its own notice); the shell's `ConnectionBanner` says the rest.
- Cursor mode: livewire's `useLiveList` tiles pages for "load more"; previous and next step
  through the loaded tiles and load the next tile when stepping past them. Every visited page
  stays subscribed until the filter, search or sort changes.
- A non-empty search replaces a `search` the page's `filter` carries; the filter's `where` is
  kept untouched. Only resources with a searchable field accept a search.
- `syncQuery` owns the keys `sort`, `page`, `search` and `size` of the address. DetailDrawer owns `item`,
  RangePicker `t`, FacetFilter one key per facet plus `<facet>.not`, so no facet may be named
  `search`, `sort`, `page`, `size`, `item` or `t`. Two syncing lists on one page would share their keys.
- `mode`, `syncQuery` and `target` are read at mount; key the component to swap them.
