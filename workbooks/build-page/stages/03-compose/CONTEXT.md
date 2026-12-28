# Stage 03: compose

## Input
The shape, the reads and calls.

## Process
1. `copy ListPage --as invoice,invoices` puts the recipe with all it needs into `src/pages/Invoices/`, names and texts changed from customer to invoice.
   "When copying" on the recipe's page lists every place that still has a customer's fields. Work through it from top to bottom:
   - `invoices.list.ts`: columns, what is shown first, facets, tabs, row and bulk actions;
   - `messages.ts`: every language, every key; the words the people use, a verb and an object on every button;
   - `ListPage.vue`: the cells, the sums, the drawer;
   - `NewInvoice.vue`: the fields and the status a new one begins with; `FirstInvoice.vue`: the examples of an empty list;
   - `actions.ts`: what an agent may call, with the parameters of the call.
   No page for one record yet: `hasDetail = false` in `invoices.list.ts`.
   Take out what these records do not have. Leave how it works: the watch on `item`, the undo, the order of loading and error.
2. A page after an application: write `<Page>.vue` with `Page` and `PageHeader` first, then its parts in the order of the original. Every part
   that is a piece is copied (`copy <Name...>`) and used as its card says: what is put into a slot it does not have is dropped without
   a word. A part with its own logic goes into its own file beside the page.
3. Reads and calls go into the pieces as props. The page fetches nothing itself.
4. The route in `src/router.ts`: `path`, `name: '<area>.<page>'`, the component loaded when it is opened, `meta: { page, title, intent }`. The area in `nav` of
   `src/App.vue` when it is a new one.
5. `<style scoped>` holds grid, gap and widths, from tokens. A look that needs more is a question for `DESIGN.md`, not for the page.
6. One `variant="primary"`, in `PageHeader`.

## Output
```
files: <paths>   primary: <verb object|none>
calls on the page: <names>
```

## Completion
Proceed to `04-states`.
