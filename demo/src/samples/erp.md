# Stillage: what to look up here

The works office of a maker of workbenches, sample `erp`, opened at `/app/erp/`. For an agent that builds
something like it with the collection: which view shows which pattern, which pieces it is made of, where to
read it. Paths are below `demo/src/samples/erp/`; a piece is `ui/<Name>/` or `ui/blocks/<Name>/`, its card says
how it is used. States of every view: `?show=loading`, `empty`, `error`, `offline`, `slow`, `refuse`.

## Views

| Address | The pattern | Pieces | Read |
|---------|-------------|--------|------|
| `/?part=AC-650` | A morning's worklist: what is short, what hangs on it, fixes to tick with their effect worked out before the press; the next one opens by itself | `Panes`, `ItemList`, `Chart`, `Checkbox` | `shortages/ShortagesPage.vue`, `shortages/useShortage.ts` |
| `/sales?tab=late` | A list with tabs, filters, marking several, a look at the record beside it; what is not under this tab says under which it is | `SearchTable`, `Tabs`, `FacetFilter`, `DetailDrawer` | `sales/OrdersPage.vue` |
| `/sales/SO-4121` | A record that begins with the answer (when it ships, why) and proves it on an axis of days, on a phone as a list | `Lanes`, `ItemList`, `RecordNav`, `Activity` | `sales/RunningOrder.vue`, `sales/WhyThisDate.vue` |
| `/sales/new` | A form that answers while one types: lines, price, and dates to choose from | `LiveForm`, `LineItems`, `Combobox`, `RadioGroup`, `ActionBar` | `sales/DraftOrder.vue`, `sales/DatePanel.vue` |
| `/production` | A planning board: drag, or a dialog with the same days for keys and touch; a day by work centre on a phone | `Lanes`, `Meter`, `Tabs`, `SegmentedControl` | `production/PlanPage.vue`, `production/HallBoard.vue`, `production/DayPlan.vue` |
| `/production/MO-2207` | Work at a machine: one next step with large controls, and what was entered without a connection is kept and sent later | `Card`, `NumberField`, `Banner`, `ActionBar` | `production/OrderPage.vue`, `production/AtWork.vue`, `outbox.ts` |
| `/receiving/PO-3318` | Count what came against what was ordered: scan, deviations with a reason and photographs, then where everything goes | `Panes`, `Input`, `NumberField`, `Combobox`, `FileUpload` | `receiving/ReceivingPage.vue`, `receiving/useBooking.ts` |
| `/purchasing?tab=approve` | Approve with the facts beside it: what it costs, what it is for, what happens without it | `DecisionCard`, `Panes`, `Chart` | `purchasing/ToApprove.vue`, `purchasing/Approval.vue` |
| `/purchasing` | A proposal one corrects and orders, grouped by supplier | `Table`, `NumberField`, `Checkbox` | `purchasing/ToOrder.vue`, `purchasing/basket.ts` |
| `/purchasing/PO-3307` | A record whose first sentence is worked out: when it comes, how much later than confirmed, who waits; the drawer in the list begins with the same one | `PageHeader`, `Table`, `Chart`, `Activity` | `purchasing/PurchasePage.vue`, `purchasing/standing.ts` |
| `/stock?item=AC-650` | One stock from two sides: items as a table, racks as a map; what comes and goes with what is left after it | `SearchTable`, `CellGrid`, `FilterBar`, `DetailDrawer` | `stock/StockItems.vue`, `stock/StockPlaces.vue`, `stock/ItemCard.vue` |

`patterns/building-a-list-page.md`, `building-a-form.md`, `showing-figures.md` and `showing-a-change.md` of the
collection say the same in general; here they are at work.

## One thing, one place

| You need | Look at |
|----------|---------|
| The frame: areas with counts, search, news, the menu of the person, Undo | `shell/ErpShell.vue` (`AppShell`, `NotificationInbox`, `ConnectionBanner`) |
| Search over records, places and actions with Ctrl K | `shell/search.ts` (`CommandPalette`) |
| Counts that agree everywhere: one plan is worked out from the rows after every change, no view adds up | `rules/plan.ts`, `world/reads.ts` |
| From a button to the server and back: what was done, what it did to the promises, Undo, a refusal in words | `commands.ts`, `rules/refused.ts` |
| Trying and doing are the same: a command is a list of changes | `rules/changes.ts`, `commands/`, `rules/fixes.ts` |
| Every number of a record leads to it, in a sentence, too | `records.ts`, `RecordLink.vue`, `RecordText.vue` |
| One state, one word, one tone, one icon | `marks.ts` |
| Dates, quantities and money inside a sentence, in both languages | `words.ts`, `messages.ts` |
| A list and what is open beside it, with address and Back | `useBeside.ts` |
| News that are written when they are read, in the reader's language | `world/notices.ts` |
| Others who act: a supplier answers after 40 seconds | `world/calls.ts` |
| A guided story, by hand and as a test | `story.ts` (`Tour`), `story.mounted.test.ts` |
| A whole working day as a test: counts, links, Undo from every view | `day.mounted.test.ts`, `testing.ts` |

## Where a change goes

- A figure: a rule in `rules/` (pure, days counted from today, tested against the specification), read in
  `world/`, shown in a view. Only `rules/calendar.ts` knows dates.
- An action: `commands/` returns changes or a refusal, `world/calls.ts` offers it to the views, `commands.ts` says
  what happened. The name of the call is the `data-action` of its button.
- A word: `messages.ts`, or `messages.ts` in the folder of the area, both languages at once.
- Rows: `data/rows.ts`; what is made, bought and from whom: `data/catalogue.ts`.

## What to copy and what not

- Take the pieces from `ui/`, the way of putting them together from here. `commands.ts`, `records.ts`,
  `useBeside.ts` and `marks.ts` fit any application that has records.
- `world/` stands in for the server. In a project its reads and calls are the generated client, and the views stay.
- No view has a colour or a shadow of its own: all eight looks and both themes come from the tokens.
