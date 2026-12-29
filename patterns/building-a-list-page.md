---
name: Building a list page
tier: pattern
line: Search, filter and sort records, look into one beside the list, change several at once
intent: [search and filter, table of records, list page, browse entities, overview page]
uses: [ListPage, Page, PageHeader, Tabs, SearchTable, FacetFilter, ColumnsPicker, DetailDrawer, DescriptionList, Button, Dialog, way, undo]
livewire: true
status: ready
---

# Building a list page

The most common page of a business application: every record of one resource, searchable,
filterable, sortable, paged, with a preview beside it and what can be done with a row. The `ListPage` recipe is the
canonical composition (D32); this guide says what goes where and why.

## Shape, top to bottom

1. `Page` with `data-page="<area>.list"`, width `page`.
2. `PageHeader`: the title, the one primary action (`createX`) and what else can be done with the whole list (export) in
   `actions`; the counted views as `Tabs` in the `tabs` slot. Each view is a fixed filter (`status in [open]`), never
   another page. Under the title stands one sentence at most, and only one that leads somewhere: "5 are new in January." opens
   those five. No number of rows: the counts stand on the tabs, the rest in the pager, and every line above the list pushes a
   row off the screen.
3. One row of tools inside `SearchTable`: the search (built in), `FacetFilter` through the `toolbar` slot, also for dates and
   amounts, `ColumnsPicker` through `tools`.
4. `SearchTable` with the `columns`, `rowKey`, `rowTo`, `rowActions`, `way` and the `bulk` slot.
5. `DetailDrawer` around it, with the same `open` as the list and its `walk`: a press shows a record beside the list, previous
   and next go over its pages, Back closes it. Where there is no room, a press leads to the page of the record.
6. A `Dialog` with what is needed to begin a new one, opened by the primary action. It ends on the new row; where the filter or
   another page keeps that row out, a toast with "Open" leads to it.

```vue
<Page data-page="invoices.list">
  <PageHeader
    title="Invoices"
    :actions="[{ label: 'New invoice', icon: 'plus', primary: true,
      action: 'createInvoice', run: () => { creating = true } }]"
  >
    <template #tabs>
      <Tabs :items="tabItems" :model-value="tab.value" label="Invoices" />
    </template>
  </PageHeader>
  <DetailDrawer
    v-model="open"
    :walk="list?.walk"
    :item="list?.walk.row"
    :target="live['invoices.item']"
    :title="invoice => invoice.name"
    :to="hasDetail ? id => detailRoute(String(id)) : undefined"
    sync-query
  >
    <template #list="{ beside }">
      <SearchTable
        ref="list"
        v-model:search="search"
        v-model:selected="selected"
        :target="live.invoices"
        :filter="filter"
        :columns="columnChoice.shown.value"
        row-key="id"
        way="invoices"
        :open="beside || open !== null || !hasDetail ? open : undefined"
        :row-to="hasDetail ? invoice => detailRoute(invoice.id) : undefined"
        :row-actions="rowMenu"
        searchable
        selectable
        sync-query
        @update:open="id => { open = id ?? null }"
      >
        <template #toolbar>
          <FacetFilter
            v-model="clauses"
            :facets="facetList"
            :distinct="live['invoices.distinct']"
            :base-filter="base"
            :search="search"
            sync-query
          />
        </template>
        <template #tools><ColumnsPicker :choice="columnChoice" /></template>
        <template #bulk="{ selected: keys }">
          <Button
            size="sm"
            variant="danger-quiet"
            data-action="deleteInvoice"
            @click="remove(keys.map(key => ({ id: String(key) })))"
          >Delete</Button>
        </template>
      </SearchTable>
    </template>
    <template #default="{ item }">
      <DescriptionList :items="factsOf(item)" />
    </template>
  </DetailDrawer>
  <NewInvoice v-model="creating" />
</Page>
```

The names are those of the recipe's script, which `node copy.mjs ListPage --as invoice,invoices` writes: this is its template without what only a
customer needs. `open` is `ref<TableKey | null>(null)`: for `SearchTable`, `null` is a closed preview which a press opens, `undefined` says that a
press goes to the page of the record; `beside` tells whether there is room for both. While a record has no page yet (`hasDetail = false`), a press opens
the preview, on a phone in a Sheet. `rowMenu` is
`rowActions(t, { remove: row => void remove([row]) })`, made once. The search belongs to the page because the counts in `FacetFilter`, the
tabs and the sums ask for the same rows as the table.

## What stands in a row

The name, and what one decides by: for customers the last order, what is to be paid, the revenue. A column leads to a
question somebody asks; the others are `optional`. Only what is not as usual has a colour: a Badge for "On hold", a red word for
what is late. "Active" is a plain word. On a phone a row has two lines, so give at most three columns `phone: 'detail'`.

Order the list by what makes a record matter now (the last order, the date it is due), not by when it was made.

## What differs from one kind of record to the next

Most of it stands in `customers.list.ts` next to the page: `columns`, `facets`, `tabs`, `rowActions(t, { remove })` for the menu of a row, `hasDetail`, and `figures`
and `facts` of the preview. The page, its form, its texts and its agent actions name the record as well, so the next kind of
record gets a folder of its own: `node copy.mjs ListPage --as invoice,invoices`. "When copying" on the
[recipe's card](../pages/ListPage/ListPage.md) lists what is left to change in it.

The texts come in English and German, and `src/main.ts` takes the language of the browser. A product in one language fixes it there, `locale: 'en-GB'`, and
takes the other out of its `messages.ts`; else a German browser shows English pages with German pieces.

## Data flow

- The page owns one `filter`: `toFilterDocument(clauses, { base, facets })` from `FacetFilter`'s `facets.ts`, `base` holding
  the clause of the view; SearchTable adds the search.
- `SearchTable` gets `target = live.customers` and that `filter`; it owns the order and the page, and has the search as `v-model:search`.
- `FacetFilter` gets the same `search` and `distinct = live['customers.distinct']`: it asks for the values of a filter when somebody opens it, under all
  the other filters and without its own. Where the backend has one read for all of them, give it as `facetsRead`.
- `syncQuery` on the three blocks puts everything into the address: a link to a filtered view is a link, and Back comes back to it.

Each key of the address has one owner, and no filter may be called like one of the others:

| Key | Owner | Back |
|-----|-------|------|
| `tab` | the page | to the view before |
| `search`, `sort`, `page`, `size` | `SearchTable` | leaves the list |
| `<filter>`, `<filter>.not` | `FacetFilter` | leaves the list |
| `item` | `DetailDrawer` | closes the record |

A view with an order or columns of its own is said to `SearchTable` with `:of="tab"`, not with a `:key`: the rows before stay until its own are
there. A view is a link (`to: { query: { ...route.query, tab, page: undefined, item: undefined } }`) and makes an entry in the history, and so
does the first record that is opened; the next one takes its place. What is searched, filtered and sorted takes the entry of the
page: whoever comes Back to the list finds it as it was.

## States the page must show

Placeholders while nothing is there yet, a failed read as a sentence, with Retry where another try can help (not where the
person may not see the list), stale rows with the quiet notice, and an
empty list that says why it is empty:

- A search or a filter narrows it: what was searched for, and the Button that clears it (`SearchTable` does that).
- A view without rows: one sentence (`emptyTitle`).
- No record at all, known once the counts have answered for no filter: what a record is for, an example and the one Button that makes the
  first. Tabs, tools and the table come with the first row.

## Changing several at once

What can be taken back is done at once with `useUndo().change(...)` and `together(rows, …)`: one toast, one Undo for all of them.
Say what happened in it: "3 customers now belong to Bo Li".

## Deleting

- Reversible (the backend soft-deletes and offers a restore call): delete at once through `change()` of
  `undo`, which offers the way back in a toast. No confirm: the undo is the safety net.
- Irreversible: a `Dialog variant="danger"` that names the item ("Delete Café Morgenrot?") or the count
  ("Delete 3 customers?"), with "Cancel" and the verb "Delete" naming the same item or count on
  the confirm button: `useConfirm()` asks it, waits for the call and shows why it was refused.
- Rare and very destructive (a workspace, an account): the dialog also asks for the typed name.
- Confirm only what cannot be undone: a dialog on every routine action trains the click-through
  (NN/g, "Confirmation Dialogs Can Prevent User Errors (If Not Overused)").

The `ListPage` recipe confirms, because its delete is final.

## Agent

The primary action carries `data-action="createCustomer"`; row menu items carry the call name;
the filter button is `data-action="filter"`. The page's `actions.ts` declares every call the page makes: `createCustomer`,
`updateCustomer` and `deleteCustomer` (D48).
