# Tillerway: what to look up here

One application over one question: whose turn is it, the person's or the agent's? Sample `agents`, opened at `/app/agents/`.
For an agent that builds something like it with the collection: which view shows which pattern, which pieces it is made of,
where to read it. Paths are below `demo/src/samples/agents/`; a piece is `ui/<Name>/` or `ui/blocks/<Name>/`, its card says
how it is used. States of every view: `?show=loading`, `empty`, `error`, `offline`, `slow`, `refuse`.

## Views

| Address | The pattern | Pieces | Read |
|---------|-------------|--------|------|
| `/` | An inbox that empties: three groups, the record beside the list, a decision at its foot, then the next one | `Panes`, `ItemList` | `desk/DeskView.vue`, `desk/RequestPane.vue`, `desk/answers.ts` |
| `/?item=A-322` | One frame for eight kinds of request, one body each: a list to tick, order against invoice, a check by phone, a question, a change in code, a scan | `Checkbox`, `Field`, `Input`, `Diff`, `RadioGroup` | `desk/bodies/` |
| `/fleet` | A day and a week on lanes, a planned bar that is moved, a glance beside it; on a phone a list | `Lanes`, `ItemList`, `DateField` | `fleet/FleetLanes.vue`, `fleet/FleetList.vue` |
| `/fleet?view=rules` | Rules in a table with a switch in the row, the rest in a sheet | `Table`, `Switch`, `CellGrid`, `RecurrenceField`, `Sheet` | `fleet/FleetRules.vue`, `fleet/RuleSheet.vue` |
| `/runs/R-2419` | A log that grows and is followed, a plan that is changed while it is worked on, a word to whoever works | `Activity`, `Checklist`, `Composer` | `run/RunActivity.vue`, `run/RunPlan.vue`, `run/follow.ts` |
| `/runs/R-2418/trace` | Where time and money went: the finding first, what repeats as one row | `Lanes`, `CellGrid`, `DescriptionList` | `trace/RunTrace.vue`, `trace/Finding.vue` |
| `/chat/T-1` | Question and answer with sources, the versions of a document beside it, tries, a verdict | `MessageList`, `Composer`, `Citation`, `FileTile`, `Diff` | `chat/Talk.vue`, `chat/DocumentPane.vue`, `chat/TableChanges.vue` |
| `/agents/refunds` | Settings as a draft: change, see what it would have done, test, publish | `Tabs`, `SegmentedControl`, `Markdown`, `Meter` | `agent/AgentPane.vue`, `agent/useAgent.ts` |
| `/tests/refund-cases` | A verdict that never hides what got worse, every case at once, those to look at below | `CellGrid`, `Table`, `ProgressBar` | `tests/TestVerdict.vue`, `tests/WrongCases.vue` |
| `/costs` | One figure, what stands out, a chart that filters the table under it | `Figure`, `Meter`, `Chart`, `PeriodPicker`, `Table` | `costs/CostsView.vue`, `costs/StandsOut.vue` |

## One thing, one place

| You need | Look at |
|----------|---------|
| The frame: search over all records, letters, Undo, live updates that rest | `TillerwayShell.vue`, `search.ts`, `news.ts` (`AppShell`, `CommandPalette`) |
| From a press to a command: done with a toast and Undo, or refused in a sentence with the place that settles it | `act.ts`, `commands/` |
| Counts that agree everywhere: pure functions over the state, no view works anything out | `rules/` |
| What happens by itself, as cues with a time: a jump of the clock and a test go the same way | `play/advance.ts`, `play/cues.ts` |
| A plan that is changed while it is worked on: the next step is chosen when one ends, a word to it changes the plan, over a limit it stops and asks | `play/onward.ts`, `rules/steer.ts`, `play/guard.ts`, `steer.test.ts` |
| A word to a run and a change of its plan until it is over, also while it waits for somebody or was stopped | `hears` in `rules/runs.ts`, `run/TellBox.vue`, `run/RunPlan.vue` |
| On a slow connection the button that was pressed turns, and no other | `press` in `desk/RequestPane.vue` and `fleet/usePlanned.ts` |
| Loading, failed and try again for a view | `useReading` in `store.ts` |
| What somebody has begun and not sent yet stands there again when they come back | `parts/drafts.ts`, `desk/drafts.ts`, `run/RunPlan.vue` |
| A stop and a pause: every clock of a run stands still, and nothing is counted twice | `delay`, `wake` and `duringRest` in `play/plan.ts` |
| "From now on": the rule changes, what was changed by hand on other days stays | `fromNowOn` in `rules/schedule.ts` |
| One sign, one tone, one word per state | `marks.ts`, `parts/StateMark.vue` |
| What is open, searched and chosen stands in the address | `linkTo` in `routes.ts` |
| Two tables compared as a table | `chat/TableChanges.vue`, `rules/compareTables.ts` |
| A guided story that a test runs, too | `story.ts`, `story.mounted.test.ts` (`Tour`) |

## Where a change goes

- A view: a line in `routes.ts`, a folder, a file in `messages/`. A command: `commands/`, its sentence in `messages/`, a test
  of its Undo in `commands.test.ts`.
- Rows: `data/`. A figure is never typed in twice; `data.test.ts` adds them up and shows a changed seed first.
- `day.mounted.test.ts` follows every link in both languages and opens every view in every state.

## Rules it keeps

- The button says what will happen: "Pay 13 refunds, €702.60". What is odd is asked about first: until then the
  button says "Decide on 58213 first" and leads there.
- A yes counts for what was seen: a decision names the bookings that were ticked, and done again after an undo it is
  refused when they are others now.
- Where money or a limit hangs on an answer there are buttons only: words nobody can read for certain are no yes.
- What was approved stays what it was: a payment the bank refuses is marked, and neither the number nor the sum of the yes
  changes. Nothing counts as done before it is.
- Who proves something is not the one who asks: the new account is confirmed by a call to the number that was on file, and
  what is heard there stands with the request.
- While live updates rest one still acts on what is there now: the picture comes to this moment first (`catchUp` in `store.ts`).
- Undo where it can be taken back, a dialog that lists the effect where many are touched, a typed check where money leaves for
  a new account.
- Every rule can be tried on the past before it holds: "12 of 13 would have gone out alone."
- The way back is part of the view: an answered request leads to the rule that asked, a test case to its run.
- A fact stands in one place: what the list says of an agent its page does not say again.
- A figure on top leads to what settles it: "Stuck" opens the request that frees the run.
- On a phone a view is another one, not a narrower one: the decision stands at the foot.

## What to copy and what not

- Take the pieces from `ui/`, the pattern from here, not the ferries. `act.ts`, `marks.ts` and the split into `commands/` and
  `rules/` fit any application.
- `store.ts`, `data/` and `play/` stand in for a server. What an agent or a colleague wrote is data and stays as it is.
