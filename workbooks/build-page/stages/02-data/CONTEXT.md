# Stage 02: data

## Input
The records the page shows and what happens to them.

## Process
1. List what the page needs. For a recipe the command knows it: `copy ListPage --as invoice,invoices --dry` writes nothing and names every read
   (`live.invoices`, `live['invoices.item']`), call, upload and export of the recipe under "Left to do". Cross out what these records do not
   have, add what the human asked for (`calls.sendInvoice`). `src/api/api.ts` has them all: go to stage 03. A server is there and one is
   missing: that is a task for the server; name it and stop.
2. Without a server they are written in `src/mock/data.ts`, as the example in the pattern does it: the record's interface, its rows, its
   fields, its calls, the exported types (`Invoice`, `InvoiceStatus`, `InvoicesFilter`, `CreateInvoice`). `ListPage --as invoice,invoices` asks for exactly these
   names. Keep `me` and `users`, the frame and the names of people read them.
3. States are named after what happened, not after a colour: `draft`, `sent`, `paid`. What follows from other fields is computed when it is
   read, never stored: an invoice is overdue when it was sent, something of it is still owed and its due date has passed.
4. Rows somebody can believe: twenty to sixty, names and amounts of the trade, dates counted from `now`, states that fit their dates, sums
   that add up. One long name, one empty optional field, one large amount, two umlauts.
5. `bun run check`: clean before the page starts. The recipe stands in `src/pages/` already, copied earlier: it still asks for a customer's fields, so change
   the two together in stage 03 and check then. Never give a record a field or a state only to make the check pass.

## Output
```
reads: <names>   calls: <names>   missing on the server: <none|names>
rows: <n> <records>
```

## Completion
Proceed to `03-compose`.
