---
name: SearchTable
tier: block
group: Lists
line: Live list with search, sorting, groups with sums, selection, row menu and pager
intent: [data table, live table, list toolbar, search table, live list, list page, searchable list, filtered list, paginated list, cursor pagination list, list with bulk actions, list with row menu]
uses: [Table, Pagination, Input, Button, Icon, Menu, EmptyState]
livewire: true
status: ready
laws: [cognitive-load, doherty-threshold, flow, parkinsons-law, postels-law, selective-attention]
---

# SearchTable

The live list of the `ListPage` recipe (D32) over one livewire list read: a debounced search
box, a toolbar and a chip row for the page's filter kit, the `Table` with sort, selection and a row
menu, and the pager in offset or cursor mode. With ticked rows the selection bar stands in the place of
the toolbar. Loading, refused, empty and stale states are built in. The facet filter is a sibling
block: the page passes its document in as `filter`.

## When to use it

- The list of one kind of record, read over livewire; search, sort and page can stand in the
  address.
- Filters, time range and column choice go into its `toolbar` slot.

```vue
<SearchTable v-model:selected="selected" :target="live.customers" :filter="filter" :columns="columns" row-key="id" caption="Customers"
  searchable search-label="Search customers" selectable sync-query :row-to="(row) => ({ name: 'customers.detail', params: { id: row.id } })">
  <template #toolbar><FacetFilter v-model="clauses" :facets="facets" sync-query /></template>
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
| the cards of `Table`, `Pagination`, `Input`, `Button`, `Icon`, `Menu`, `EmptyState` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |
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
| `columns` | `TableColumn[]` | required | as on `Table` |
| `rowKey` | `keyof Item \| (row) => string \| number` | required | livewire items: `"id"` |
| `defaultSort` | `TableSort \| undefined` | none | `{ key, direction }`; none is the resource's default sort |
| `pageSize` | `number` | `25` | the read's `limit`, and the number of placeholder rows on a load; the rows-per-page select changes it in offset mode |
| `mode` | `offset \| cursor` | `offset` | must match the resource: cursor resources have no total; read once |
| `selectable` | `boolean` | `false` | checkbox column and selection bar |
| `selectMatching` | `boolean` | `false` | with all rows of the page ticked the bar offers "Select all 1,248". Only where the actions in `bulk` heed `allMatching` |
| `rowActions` | `(row) => MenuItem[]` | none | one `Menu` per row in the actions column, named "Actions for <first column>" |
| `searchable` | `boolean` | `false` | the search box; its text goes into the filter document's `search` 200 ms after the last key |
| `searchLabel` | `string \| undefined` | `ui.search` | name and placeholder of the search box; name the noun ("Search customers") |
| `syncQuery` | `boolean` | `false` | `sort`, `page` and `search` stand in the address (`router.replace`); a link, Back and the menu change the list. The prop is read once |
| `current` | `string \| number \| null` | none | model: the row in a pane beside the list, `null` for none yet; as on `Table` |
| `allMatching` | `boolean` | `false` | model: all that match were chosen. Another filter or search ends it |
| `emptyTitle` | `string \| undefined` | `ui.noResults` | title of the empty state while nothing is searched; a search is named in it |
| `caption` | `string \| undefined` | none | the table's hidden caption |
| `hideStale` | `boolean` | `false` | drops the muted stale line, for a page that shows its own stale notice |
| `rowTo`, `groupBy`, `groups`, `groupTotalsOnly`, `children`, `hasDetail`, `density`, `frameless` | as on `Table` | none | handed on as they are. Groups and sums are those of the page: sort by the group, and take a sum of all pages from the server |

Models: `v-model:selected` (row keys, optional: unbound it is internal) and `v-model:search`
(optional: bind it to preset or read the search).

## Slots

| Slot | Scope | Content |
|------|-------|---------|
| `toolbar` | | beside the search box: `FacetFilter` (its button and chips wrap in one row), `RangePicker`, `ColumnsPicker`, tab-like toggles |
| `chips` | | a row under the toolbar, for chips that live apart from their button; FacetFilter needs none |
| `cell-<key>`, `total-<key>`, `detail`, `group`, `group-actions`, `selection` | as on `Table` | passed through |
| `bulk` | `{ selected, allMatching, filter }` | what can be done with the ticked rows, in the bar that takes the place of the toolbar. With `allMatching` send `filter`, not the keys |
| `empty` | `{ search, stale }` | replaces the empty state (EmptyState with "Clear search" while searching); `stale` is true while the rows and total on screen are not known to be the current query's (a changed filter, search, sort or page whose first page has not arrived, or a socket that is not open; livewire D76), so an empty state that tells cases apart by the current query (a first run against a filtered list) keeps what it showed until `stale` is false |

Exposed through a template ref: `clearSearch()`, which empties the box and the search at once, a
text still in the 200 ms debounce included (a page's Clear filters calls it).

## Events

| Event | Payload | When |
|-------|---------|------|
| `row-click` | `Item` | a row is clicked or Enter is pressed on it; binding it makes rows clickable |
| `update:selected` | `(string \| number)[]` | the selection changed |
| `update:search` | `string` | the debounced search changed |
| `rows` | `Item[]` | the rows on screen changed (at mount too): hand their ids to `DetailDrawer` |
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
Another page is read from its first row: when its rows are there, the head of the list comes back into
sight if it is out of it, and the focus stays on the pager.

## Agent

The search box is `<input type="search" name="search">` labelled by `searchLabel` ("Search" by
default); sort headers, row checkboxes and the pager are named by `Table` and `Pagination`. All rows
together are one tab stop, the arrow keys go through them (the keys are on `Table`'s card). Where the
rows take two lines, a button named "Sort by: Revenue, Descending" opens a menu of the columns. Row
menu items carry `data-action` from
`MenuItem.action`; bulk buttons in the `bulk` slot carry their own. Sort, page and search in the
URL (`syncQuery`) let the agent link to a list state. A `role="status"` says what a search found ("3 results").

## Gotchas

- Placeholder rows, as many as the page size, show only while `!error && loading` and nothing was
  loaded yet, after `--ui-loading-delay` (a faster read shows none). A changed search, filter, sort or
  page keeps the rows before it, with a line running under the head until the new ones are there.
- A failed read says why, with Retry: in the place of the rows, or on a line under the rows and the
  total of the query before, which stay (livewire D76, its first page never arrives). What is not there or
  not for this person (`not_found`, `forbidden`) has no Retry, because asking again changes nothing.
- Ticks outlive a search, a filter and a page, and the bar says how many of them are not shown.
- Below 34rem of its own width the Table shows its rows in two lines and a bar over them has Select all
  and the sort, which the head carries when there is one.
- The block is a size container like Table: inside a flex row it needs a width (`flex: 1` or
  `width: 100%`).
- Live errors carry no HTTP status: the text branches on `error.code`, every other refusal shows its message.
- A dropped socket keeps the last rows on screen with the muted `ui.stale` line under them (`hideStale`
  drops it where the page has its own notice); the shell's `ConnectionBanner` says the rest.
- Cursor mode: livewire's `useLiveList` tiles pages for "load more"; previous and next step
  through the loaded tiles and load the next tile when stepping past them. Every visited page
  stays subscribed until the filter, search or sort changes.
- A non-empty search replaces a `search` the page's `filter` carries; the filter's `where` is
  kept untouched. Only resources with a searchable field accept a search.
- `syncQuery` owns the URL keys `sort`, `page` and `search`. DetailDrawer owns `item`,
  RangePicker `t`, FacetFilter one key per facet plus `<facet>.not`, so no facet may be named
  `search`, `sort`, `page`, `item` or `t`. Two syncing lists on one page would share their keys.
- `mode`, `syncQuery` and `target` are read at mount; key the component to swap them.
