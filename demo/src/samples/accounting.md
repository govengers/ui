# Strazze: what to look up here

The books of a small printing house, sample `accounting`, opened at `/app/accounting/`. For an agent that builds
something like it with the collection: which view shows which pattern, which pieces it is made of, where to
read it. Paths are below `demo/src/samples/accounting/`; a piece is `ui/<Name>/` or `ui/blocks/<Name>/`, its card
says how it is used. States of every view: `?show=loading`, `empty`, `error`, `offline`, `slow`, `refuse`.

## Views

| Address | The pattern | Pieces | Read |
|---------|-------------|--------|------|
| `/` | A worklist that explains itself: a proposal with its reason per row, one press for all that is certain, a sum that proves the rest; the next one opens by itself | `Panes`, `ItemList`, `Tabs`, `EmptyState` | `views/Bank.vue`, `views/bank/LineDetail.vue`, `views/bank/Equation.vue` |
| `/?line=t29` | No proposal: what fits stands there at once, split it with the rest and the button in sight, or ask a colleague | `Panes`, `Combobox`, `MoneyInput` | `views/bank/FindMatch.vue`, `views/bank/AskForm.vue`, `parts/PaneForm.vue` |
| `/invoices` | Every tab begins with its figure and what follows from it: letters to all who are late, shares that filter what is open; a look at the record beside it | `Figure`, `ShareBar`, `Table`, `DetailDrawer` | `views/Invoices.vue`, `views/invoices/ReminderDialog.vue` |
| `/invoices/draft-1` | A form beside the paper it becomes: saved while one types, a press on the paper leads to the field; a long text goes on over the page | `LineItems`, `PageViewer`, `SplitButton` | `views/Invoice.vue`, `views/invoice/DraftForm.vue`, `views/invoice/useDraft.ts`, `parts/paper.ts` |
| `/bills` | Check what a machine has read, with the original beside it: doubts at their field, the entry before the press, a second copy | `Panes`, `PageViewer`, `FileUpload`, `JobProgress` | `views/Bills.vue`, `views/bills/DocumentForm.vue`, `views/bills/CopyDesk.vue` |
| `/bills/pay` | Tick, and see what it does before it is ordered: the figure says on which condition it holds, what is certain stands under it | `Table`, `DateField`, `Figure`, `Chart`, `Dialog` | `views/BillsPay.vue`, `views/pay/CashLowest.vue` |
| `/vat` | Something final: a form whose figures open to what is behind them, checks, a question, progress, a receipt, the corrected one | `Checklist`, `JobProgress`, `DescriptionList`, `PeriodPicker` | `views/Vat.vue`, `views/vat/FilingPanel.vue`, `views/vat/FormTable.vue` |
| `/reports` | A statement that explains itself: the result, what moved it, and the group with that account open; months to press | `Figure`, `Chart`, `ColumnsPicker`, `Banner` | `views/reports/ResultView.vue`, `views/reports/ResultTable.vue` |
| `/reports/accounts/1200` | The last page down: what it came to per month, what is still missing on it, every entry with its source; J and K from account to account | `RecordNav`, `Chart`, `Table`, `PeriodPicker` | `views/Account.vue`, `views/reports/AccountLead.vue`, `parts/EntryDrawer.vue` |

`patterns/showing-figures.md`, `building-a-form.md`, `building-a-list-page.md` and `showing-a-change.md` of the
collection say the same in general; here they are at work.

## One thing, one place

| You need | Look at |
|----------|---------|
| The frame: areas with counts, search, news, the person's menu | `StrazzeShell.vue` (`AppShell`, `NotificationInbox`, `ConnectionBanner`) |
| Counts and figures that agree everywhere: nothing is stored that can be worked out | `state/derived.ts`, `rules/` |
| Undo for every command, over every page: a command writes rows and answers its way back | `state/books.ts`, `commands/`, `acts/acts.ts` |
| Ask before what cannot be taken back, and end the undo there | `views/vat/FilingPanel.vue`, `final` in `acts/acts.ts` |
| A refusal as a sentence: the rule throws its reason, the words come from the messages | the class Refused of `state/books.ts`, `parts/words.ts` |
| Where a record stands, for links, search, news and toasts | `parts/places.ts`, `routes.ts` |
| What needs a look among what is certain: the doubt in the row, not only behind it | `state/reason.ts`, `views/bank/lines.ts` |
| One name, one sign, one tone for a state | `marks.ts`, `parts/words.ts` |
| Search over records, places and actions with Ctrl K | `search.ts`, `parts/commands.ts` (`CommandPalette`) |
| News made from the books, not kept beside them: settled, they are gone | `state/notices.ts`, `parts/notices.ts` |
| Tab, search and open record in the address; Back closes what was opened | `parts/address.ts` |
| Figures that change in front of the person who comes back from the work | `state/seen.ts` |
| A question to a colleague and the answer, beside the record | `commands/questions.ts`, `parts/Talk.vue` |
| Paper on the screen: invoices, scans, receipts | `parts/paper.ts`, `parts/papers/` |
| The agent's actions are the page's buttons | `actions.ts`, `acts/agent.ts` |
| A guided story, by hand and as a test | `story.ts` (`Tour`), `story.mounted.test.ts` |
| A working day as a test: counts, links, Undo, Back | `day.mounted.test.ts`, `testing.ts` |

## Where a change goes

- A figure: a pure rule in `rules/` in whole cents, read in `state/derived.ts`, shown in a view.
- An action: `commands/` changes rows or refuses, `acts/` says what happened and offers Undo, `actions.ts` gives
  it to the agent. The name of the command is the `data-action` of its button.
- A word: the file of its view in `messages/`, English and German at once; the types name what is missing.
- Rows: `seed.ts`; `seed.test.ts` proves that the books balance.

## What to copy and what not

- Take the pieces from `ui/`, the way of putting them together from here. `parts/address.ts`, `parts/places.ts`,
  `acts/acts.ts` and `marks.ts` fit any application with records.
- `state/` and `world.ts` stand in for the server. In a project commands are calls, and the views stay.
- The tax rules are a sample's: no advice, and no substitute for the real form.
- No view has a colour or a shadow of its own; only the papers of others in `parts/papers/` do.
