# Stage 03: compose

## Input
The shape, the reads and calls.

## Process
1. `copy ListPage --as invoice,invoices` puts the recipe with all it needs into `src/pages/Invoices/`, names and texts changed from customer to invoice.
   "When copying" on the recipe's page lists every place that still has a customer's fields. Work through it from top to bottom:
   - `invoices.list.ts`: columns, what is shown first, facets, tabs, the menu of a row, what the preview says;
   - `messages.ts`: every language, every key; the words the people use, a verb and an object on every button. A product in one language has only
     that one here and fixes it in `src/main.ts`, `locale: 'en-GB'`: by the language of the browser a German one reads English pages with German pieces;
   - `ListPage.vue`: the currency and its digits (`names`), the cells, the sums, what is done with several rows at once;
   - `NewInvoice.vue`: the fields and the status a new one begins with; `FirstInvoice.vue`: the examples of an empty list;
   - `actions.ts`: what an agent may call, with the parameters of the call and a sentence that is true of these records.
   Then search the folder for what only a customer has or does: a renamed sentence compiles and may still be wrong.
   No page for one record yet: `hasDetail = false` in `invoices.list.ts`.
   Take out what these records do not have. Leave how it works: the reads and calls it makes itself, how a record stands in the
   address (`sync-query`), the undo, the order of loading and error.
2. A page after an application: write `<Page>.vue` with `Page` and `PageHeader` first, then its parts in the order of the original. Every part
   that is a piece is copied (`copy <Name...>`) and used as its card says: what is put into a slot it does not have is dropped without
   a word. A part with its own logic goes into its own file beside the page.
3. A piece that takes a read or a call gets it as a prop. What the page needs beside its pieces (a count, a sum, an export) it reads as the recipes do, with
   `useLive`, `useLiveList` and `useLiveConnection` from `@/api/vue`; no `fetch`, no timer that asks again.
4. The route in `src/router.ts`: `path`, `name: '<area>.<page>'`, the component loaded when it is opened, `meta: { page: 'invoices.list', title: 'Invoices',
   intent: 'Find an invoice, see what is open' }`. The area in `nav` of
   `src/App.vue` when it is a new one; a record is reached from its list, a dashboard takes the place of `Home` and its route's name.
5. `<style scoped>` holds grid, gap and widths, from tokens. A look that needs more is a question for `DESIGN.md`, not for the page.
6. One primary action in view at a time: in `PageHeader`; while there is no record yet in the `EmptyState` instead, as the recipe does it.

## Output
```
files: <paths>   primary: <verb object|none>
calls on the page: <names>
```

## Completion
Proceed to `04-states`.
