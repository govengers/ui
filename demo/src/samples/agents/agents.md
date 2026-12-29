# Tillerway, for whoever builds with the collection

One application over one question: whose turn is it, the person's or the agent's? Ormsund Ferries runs eight
agents here. Read this, then the one folder that has your pattern, then the cards of its pieces. Copy
the pattern, not the domain.

Open it: `just demo`, `/app/agents/`. `?look=`, `?theme=`, `?show=loading|empty|error|slow|refuse|offline`,
`?story=1`. The clock starts at 19.11.2026 09:42 and what the agents do goes on by itself.

## Which view shows what

| Address | Folder | Pattern | Pieces |
|---------|--------|---------|--------|
| `/` | `desk/` | an inbox that empties: three groups, the record beside the list, a decision at the foot, then the next one | Panes, PaneHead, PaneFoot, ItemList |
| `/?item=A-322` | `desk/bodies/` | one frame for eight kinds of request, one body each: a list to tick, order against invoice, a check by phone, a question, a change in code, a scan | Checkbox, Field, Input, Diff, RadioGroup, AgentReplies |
| `/fleet` | `fleet/` | a day and a week on lanes, a planned bar that is moved, a glance beside it; a list instead on a phone | Lanes, ItemList, DateField |
| `/fleet?view=rules` | `fleet/` | rules in a table with a switch in the row and the rest in a sheet | Table, Switch, CellGrid, RecurrenceField, Sheet |
| `/runs/:id` | `run/` | a log that grows and is followed, a plan that is changed while it is worked on, a word to whoever works | Activity, Checklist, Composer |
| `/runs/:id/trace` | `trace/` | where time and money went, the finding first, what repeats as one row | Lanes, CellGrid, DescriptionList |
| `/chat/:id` | `chat/` | question and answer with sources, versions of a document beside it (two tables are compared as a table, `TableChanges.vue`), tries, a verdict | MessageList, AgentAnswer, Composer, FileTile, Diff |
| `/agents/:id` | `agent/` | settings as a draft: change, see what it would have done, test, publish | Tabs, SegmentedControl, MarkdownEditor, Meter |
| `/tests` | `tests/` | how good each agent is as marks in a row, and below by name what is still wrong | Table, CellGrid with `show="cells"` |
| `/tests/:id` | `tests/` | a verdict that never hides what got worse and is larger than the name of the page, every case at once, those to look at below | CellGrid, Table, ProgressBar |
| `/costs` | `costs/` | one figure, what stands out, a chart that filters the table under it, a budget that is a figure until somebody changes it | Figure, Meter, Chart, PeriodPicker, Table |
| everywhere | `TillerwayShell.vue`, `news.ts`, `search.ts` | search over all records, shortcuts, Undo, live updates that rest, a toast for what comes by itself | AppShell, CommandPalette, ConnectionBanner, Toast |

## How it is put together

- `model.ts` and `data/`: flat tables and the seed. A figure is never typed in twice: a month of runs is made so that
  its sums are the ones named elsewhere, and `data.test.ts` adds them up.
- `rules/`: pure functions over the state. A view asks them and works nothing out itself. The same count on the
  Desk, the Fleet and the menu is one function.
- `commands/`: what a person can do, one pure function each. It answers `{ state, said, undo }` or `{ refused }`.
- `act.ts`: the only way from a press to a command. `const refused = await act('decideRequest', input)`; null means done
  and said in a toast with Undo. A refusal is a sentence with `at`, the place that settles it: show it there.
- `play/`: what happens by itself, as cues in the state. `advance(state, now)` plays what is due, so a jump of the
  clock, a lost connection and a test all go the same way. No `setTimeout` for things that happen.
- `store.ts`: one shallow state; `useReading()` gives a view loading, failed and `retry`.
- `routes.ts`: `linkTo(name, params, query)`. What is open, searched and chosen stands in the address, so a link, Back
  and reload lead to the same place. Beside a list a choice replaces the entry in the history, on a phone it adds one.
- `marks.ts`: one sign, one tone and one word per state. Take it from there, also for a bar or a cell.
- `messages/<area>.ts`: both languages side by side. What an agent or a colleague wrote is data and stays as it is.

## Decisions worth copying

- The button says what will happen: "Pay 13 refunds, €702.60". What is odd is asked about first, and the button does not work
  around it: a press leads to the open line. "No" has the words of its kind too (`desk/answers.ts`), and a question has none.
- Undo instead of "Are you sure?" where it can be taken back; a dialog that lists the effect where many are touched (pause all,
  publish); a typed check where money leaves for a new account.
- Every rule can be tried on the past before it holds: "12 of 13 would have gone out alone."
- The way back is part of the view: an answered request leads to the rule that asked, a test case to the run it was kept from.
- A fact stands in one place: what the list says of an agent its page does not say again, what a table names the cells above it do
  not (`names`), what waits on the Desk is said beside the document or in the answer, never in both.
- Rows stand by what was observed, not by what is set: a row does not jump away under the hand that has just switched it.
- A figure on top leads to what settles it: "Stuck" opens the request that frees the run, not the list it stands in.
- On a phone a view is another one, not a narrower one: the Fleet is a list, a pane covers the screen, the decision stands at the foot.

## Before you change it

- A new view: a line in `routes.ts`, a folder, a file in `messages/`. A new command: `commands/`, its sentence in
  `messages/answers.ts`, a test of its Undo in `commands.test.ts`.
- `bun test --no-isolate demo/src/samples/agents`. `day.mounted.test.ts` follows every link in both languages, opens every view in every
  state and compares the counts; `story.mounted.test.ts` plays the guided minute with its figures.
- The agents that ask, the marks and the amounts belong together. A changed seed shows in `data.test.ts` first, then in the story.
