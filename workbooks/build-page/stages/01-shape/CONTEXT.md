# Stage 01: shape

## Input
The page in the human's words.

## Process
1. Say it in one line: who opens it, what they want to know or do first, which records it shows. Name it `<area>.<page>`
   (`customers.list`). `DESIGN.md` or `src/pages/` has it already: change that one.
2. Take the shape.

   | The page | Recipe | The same thing in a whole application |
   |----------|--------|---------------------------------------|
   | many records: find, compare, filter, act | `ListPage` | the list of any of them |
   | records known by a face or a name | `Directory` | |
   | one record: fields, state, related lists | `DetailPage` | `erp`: a production order |
   | the start of a product: one leading figure, unlike tiles, one figure and what waits, what is late or stuck | `FigureDashboard`, `MosaicDashboard`, `Dashboard`, `WatchDashboard` | `projects`: today; `documents`: the desk |
   | preferences | `SettingsPage` | |
   | sign-in | `LoginPage` | |
   | what users sent as feedback, worked through | `Feedback`; every project has it from its start | |
   | a record with positions that is written, not only read: an invoice, an order, a repair | `DetailPage`, the smaller part of it: "When copying" | `accounting`: the invoice |
   | something beside what it is judged by: a receipt and its fields, a run and its steps | | `accounting`: bills; `agents`: the run |
   | a queue worked through one by one, keyboard in hand | | `erp`: shortages; `documents`: approvals |
   | figures over time, with the rows behind them | | `accounting`: reports; `agents`: costs |
   | cards in columns, a plan over weeks | | `projects`: issues, the timeline; `erp`: the production plan |
   | a conversation, with a list of them | | `chat`: the channel; `agents`: the chat |
   | a document to read, compare or approve | | `documents`: the document, two versions |

   `https://govengers.github.io/ui/apps.md` lists every view with its pieces; `apps/<name>.md` leads to the source of one. Look at it
   running, `app/<name>/`, before reading it.
3. Take the one that fits the question of the page, not the one that shows most. A page after an application, or none that fits:
   write it into `DESIGN.md` under "Exceptions" (page, closest recipe, why, date). Its order and its proportions are taken over, its
   code is read, not copied whole.
4. What stays out: a figure nobody acts on, a second way to the same thing, a column that is the same in every row.

## Output
```
page: <area>.<page>, for <who>, to <do what>
shape: <Recipe> | after <application>: <view>, exception written
```

## Completion
Proceed to `02-data`.
