---
name: ListPage
tier: page
group: Pages
line: All records of one kind: views, search, filters, a preview beside the list
intent: [customers list, table page, overview page, export, list page, entity list, search and filter page, browse records, counted tabs, bulk actions, export list, preview beside a list, hand over records]
uses: [Page, PageHeader, Tabs, Badge, Button, DescriptionList, Dialog, EmptyState, Field, Figure, Icon, Input, Menu, Select, Skeleton, Table, Toast, agent, dates, format, now, shortcuts, submit, undo, way, SearchTable, FacetFilter, RangePicker, ColumnsPicker, DetailDrawer]
livewire: true
status: ready
laws: [choice-overload, cognitive-bias, jakobs-law, mental-model, pareto-principle, working-memory]
---

# ListPage

Every record of one kind (D32), written for the customers of a shop: views with their counts, one row of
tools, the list, and beside it the customer one is looking at. A press on a row, on its name too, shows it there, the
arrow keys go on, Enter and a double press lead to its page. Everything one sees stands in the address, also the filters.

## When to use it

- The page where people find, compare and change many records.
- What goes where, and why: [Building a list page](../../patterns/building-a-list-page.md).

## Use something else when

- People recognise an entry by face or picture: [Directory](../Directory/Directory.md).
- Only the list, inside another page: [SearchTable](../../ui/blocks/SearchTable/SearchTable.md).
- Work that moves from state to state: [Board](../../ui/blocks/Board/Board.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `ListPage.vue`, `customers.list.ts`, `messages.ts`, `actions.ts` | to use it: skim; to change it: read | the behaviour, and what belongs to a customer |
| `NewCustomer.vue`, `FirstCustomer.vue` | when the fields of a new one change | the form in its Dialog; the page before the first one |
| the cards of `SearchTable`, `DetailDrawer`, `FacetFilter`, `ColumnsPicker`, `way`, `undo` | when their props show up here | what the composed pieces do |
| the cards of `Page`, `PageHeader`, `Tabs`, `Badge`, `Button`, `DescriptionList`, `Dialog`, `EmptyState`, `Field`, `Figure`, `Icon`, `Input`, `Menu`, `Select`, `Skeleton`, `Table`, `Toast`, `agent`, `format`, `now`, `shortcuts`, `submit` | only when something about them is unclear | the same |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `ListPage.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Files

| File | What | Edit per entity |
|------|------|-----------------|
| `ListPage.vue` | composes the blocks; owns the filter, the counts, export, hand over, create and delete | the names of ids and codes, the cells |
| `customers.list.ts` | `columns`, `facets`, `tabs`, `rowActions`, `defaultSort`, `hasDetail`, `detailRoute`, `figures` and `facts` of the preview, status words and tones | everything |
| `NewCustomer.vue` | the Dialog with the fields of a new one; `created` once it is there and the Dialog is gone | the fields |
| `FirstCustomer.vue` | in place of the list while there is none | the examples |
| `ticks.ts` | who was ticked stays so on the way to the page of one of them and back | nothing |
| `actions.ts` | `createCustomer`, `updateCustomer`, `deleteCustomer` as `AgentAction`s (D48) | names = the call names |
| `messages.ts` | every string under `customers.list` (en, de) | the texts |

## When copying

`node copy.mjs ListPage --as invoice,invoices` writes the folder to `src/pages/Invoices/` with `customer` renamed everywhere: files, message
keys, `data-page`, routes, calls, the storage key, the export's file name. `NewCustomer.vue` is `NewInvoice.vue` then. What is left is a customer's:

1. `invoices.list.ts`: the columns, the filters (fields of the filter type, `array` with `values` for list fields), the views, the
   menu of a row, and what the preview leads with (`figures`, at most two) and says (`facts`, with `edit` where it may be changed).
2. `messages.ts`: every key in every language, the words your people use. Only the English word is renamed. The sentences still tell of a
   customer ("Who orders, whom to call", "The orders and the history go with it"), and the German texts say "Kunden".
3. `ListPage.vue`: the currency and its digits in `names.money` (whole euros in the rows) and `names.exact` (cents where there are some), the cells (`#cell-<key>`), the sums (`#total-<key>` and their read; a list of what does not add up has none), `users` where a record has no owner: then `handOver` and its Menu go, too. Its way back is `calls.undo`, which takes back what the change did and leaves
   what a colleague has done since; a server without one gives the owner back only where it is still the new one.
4. `NewInvoice.vue`: the fields, only what is needed to begin, and the status it begins with (`status: 'active'` in the call); the rest is
   filled in on the page of the record. `FirstInvoice.vue`: the three examples.
5. `actions.ts`: the calls with their parameters, and the sentences an agent reads: an invoice is no "account".
6. No detail page yet: `hasDetail = false` in `invoices.list.ts`. A press then opens the preview, on a phone in a Sheet, and nothing leads to a route that is not there.
7. The route: `{ path: '/invoices', name: 'invoices.list', component: () => import('./pages/Invoices/ListPage.vue'), meta: { page: 'invoices.list',
   title: 'Invoices', intent: 'Find an invoice, see what is open' } }`, and the area in `nav` of `src/App.vue`. `provideUndo()` stands in `App.vue` already.

The other pages of the area go into the same folder; the second recipe's texts and actions come as `<Recipe>.messages.ts` and
`<Recipe>.actions.ts`.

## What it does

- **Views** are links with a count each: how many of what the filters and the search leave stand in it. The counts are one distinct
  read on `status`; "All" is their sum. A view keeps the filters and begins at the first page. The number is said once: the pager
  tells which rows are on the screen.
- **The sentence** under the title says one thing worth knowing about all of them, whatever the view leaves: "5 are new in January."
  It leads to them. The server counts (`customersSum`): the total of a list also counts for a moment whoever was changed here. It is no count that stands at a view, in the pager or at the foot. Yours may be another (`sentence`); without one the title stands alone.
- **Order**: whom one had to do with last comes first, and somebody new counts as had to do with (`activeAt`): without an order the cell says since when, "New, 2 days ago".
- **The sum** at the foot is that of every row the view, the filters and the search leave, on the other pages too: the server adds up
  (`customersSum`: `{ customers, waiting, revenue }`, with the filter of the list). While rows are ticked it is the sum of those. It is only ever
  shown with the words of the filter or the ticks it was asked for: until the next one has come, and its rows with it, the one before stays; without a connection the foot says that it is not known. It says that the amounts are net,
  and in the two lines of a phone, where the figures have no heads, what it adds up: "To be paid by 90 customers, net". It goes with its columns when they are switched off.
- **Preview**: with room for both (56rem) a customer stands beside the list, else a press leads to its page. A link with `item`
  shows it over the list on a phone, too, also when another page of the list holds it. What can be changed there is saved at once.
- **The way through the list** (`way="customers"`): the page of a customer has "3 of 90", the one before and after, and its Back leads
  to the list as it was left.
- **A new one** ends on its row: focused, tinted for a moment, in the preview when that is open. Where a filter or another page keeps
  the row out, the toast has "Open". The server is asked whether it belongs here, because livewire shows a new row in every
  list until the push arrives.
- **Hand over to** gives the ticked rows to a colleague at once, with Undo in the toast (`together`, `change`).
- **Delete** is final, so it asks, and names what goes, of many the first five: a ticked one may stand on another page. When some of many are refused, the question stays and tries only those again. The
  focus then goes to the row that took their place.
- **Late** is what is past its date (`overdue`), not all that is open: a row says "partly late", the preview how much of it. "Overdue" is a filter, too: with an owner it is the list of whom to call.
- **Ticks** last from page to page of the list, and to the page of a customer and back; whoever goes elsewhere has given them up.
- **Export**, in the menu of the page, takes all that the view, the filters and the search leave, ticked or not, and says how many; the one over ticked rows takes those. Both in the order the list has.
- **The status** stands there only if it is not as usual; one that is as usual is said to a screen reader.

## URL keys

| Key | Owner |
|-----|-------|
| `tab` | the page (the Tabs are router links; the active tab is read from the route) |
| `search`, `sort`, `page`, `size` | SearchTable |
| `<filter>`, `<filter>.not` | FacetFilter |
| `item` | DetailDrawer |

No filter may be keyed like one of the others.

## States

| Case | Shows |
|------|-------|
| loading | the head of the list with placeholders, tabs without counts; nothing moves when the rows come |
| nothing matches | what was searched for and which filters are set, with the Button that clears them (SearchTable) |
| a view without rows | "No customer here at the moment" |
| no customer at all | FirstCustomer alone: what will stand here and one Button. Tabs, tools and the other actions come with the first row. It is known only once the counts have answered for no filter |
| the read failed | a sentence and Retry under the head; rows that were there stay (SearchTable) |

On a phone a row has two lines: the name and what they have to pay, and under it what they brought in, the last order and the status if it is not as usual.
In a view of one status that column goes, and beside an open preview the menus of the rows go: the names get the room.

## Keys

<kbd>/</kbd> goes to the search, <kbd>C</kbd> makes a new one. In the list the arrow keys go through the rows, <kbd>Space</kbd> ticks,
<kbd>Enter</kbd> opens the page. Where the preview has room, the arrow keys show it, as a press does: what a press and a double press are for the
pointer, the arrows and Enter are for the keys. <kbd>J</kbd>, <kbd>K</kbd> and <kbd>Escape</kbd> are those of DetailDrawer.

## Agent

`data-page="customers.list"`. "New customer" and the submit of its Dialog carry `data-action="createCustomer"`, Delete in the
menu of a row, over ticked rows and in the question `deleteCustomer`, the colleagues in "Hand over to" `updateCustomer`. The
search box is named "Search customers", the filter button is `data-action="filter"`, a set filter carries `data-facet`. Fields are
named after those of the api. The address is the shortcut: `?tab=onHold&country=DE` opens the filtered list.

## Gotchas

- `useUndo()` needs `provideUndo()` in the application's root component.
- An action name stands several times on the page (each row has a menu): a drive plan names the one it means by a selector
  (`{ selector: 'dialog[open] [data-action="deleteCustomer"]' }`).
- A cell that is empty on purpose returns `''`: with nothing at all in its slot the Table writes the raw value, here 0.
- A cell slot for `name` would take over the cut and the two lines from the Table: style the others.
- With `hasDetail` the names of the rows, the preview and the row menu lead to the route `customers.detail`; without that route the router throws.
