# Lathwork: what to look up here

Issues, cycles and a timeline for a team with one date that will not move. Sample `projects`, opened at
`/app/projects/`. For an agent that builds something like it with the collection: which view shows which pattern,
which pieces it is made of, where to read it. Paths are below `demo/src/samples/projects/`; a piece is `ui/<Name>/`
or `ui/blocks/<Name>/`, its card says how it is used. States of every view: `?show=loading`, `empty`, `error`,
`offline`, `slow`, `refuse`.

## Views

| Address | The pattern | Pieces | Read |
|---------|-------------|--------|------|
| `/` | An inbox of questions: list and record side by side, answered with one press, the next one takes its place, the count goes along; on a phone the record covers the list | `PageHeader`, `Markdown`, `Textarea`, `NumberField`, `Kbd` | `Today.vue`, `today/items.ts`, `today/Answer.vue` |
| `/issues` | A board with limits and a list of the same filter; tabs, filters and the open record in the address, a record beside the list or as a page | `Board`, `Table`, `FilterBar`, `FacetFilter`, `ColumnsPicker`, `ValuePicker`, `DetailDrawer` | `Issues.vue`, `issues/view.ts`, `issues/IssuesBoard.vue`, `issues/IssuesList.vue` |
| `/issues/FW-214` | A record: what somebody asks of you stands on top and the field for the answer is always there; every fact changed where it stands, links to what it waits for, history and comments in one line of time | `Composer`, `Combobox`, `Markdown`, `Activity`, `RecordNav`, `Sheet` | `Issue.vue`, `parts/Asked.vue`, `issue/IssueComment.vue`, `issue/actions.ts` |
| `/cycles/29` | A forecast that is the title; what is ticked is drawn in the chart before it is moved | `Chart`, `ItemList`, `Meter`, `SplitButton`, `Dialog` | `Cycle.vue`, `rules/cycle.ts`, `cycle/OpenIssues.vue` |
| `/timeline` | Bars that push each other, tried in the hand before anything is saved, with the margin of a booked date as the title; a list on a phone | `Lanes`, `Panes`, `DateField`, `Checklist` | `Timeline.vue`, `rules/push.ts`, `timeline/plan.ts`, `timeline/PhasePane.vue` |
| `/workload` | Who has how much in which week, moved by hand or by a suggestion that is looked at first | `LoadGrid`, `Tabs`, `Sheet` | `Workload.vue`, `rules/load.ts`, `workload/SuggestMoves.vue` |
| `/reports/flow` | A report: the answer as a sentence, one chart that proves it over the whole width, under it the outliers as a list; an issue opens over it | `Chart`, `Distribution`, `ItemList` | `Flow.vue`, `rules/pace.ts` |
| everywhere | The frame with counts, projects, search over everything, a new issue on C, news, looks, an assistant | `AppShell`, `CommandPalette`, `NotificationInbox`, `AgentDock` | `ProjectsShell.vue`, `areas.ts` |

## One thing, one place

| You need | Look at |
|----------|---------|
| Another view in navigation, keys, search and links at once | one line in `areas.ts` |
| What the search finds, and where a pick leads | `search.ts` (`searchGroup`) |
| A command: its call, its toast, its way back, its refusal in words | `commands.ts`, the calls in `server/`, the reasons in `server/refuse.ts` |
| Figures that agree everywhere, because no view adds up | `rules/` (pure functions of rows and days, tested in `rules.test.ts`), `server/reads.ts` |
| One sign and one word for a state | `marks.ts`, `Mark.vue`, `parts/standing.ts` |
| Days, spans and "due today", in both languages | `words.ts`; outside a component `told.ts` |
| A press or a key that means one thing only: not twice, not the next record that slid under it, not one that is out of sight | `useSteady` and `useUnread` in `issue/actions.ts`, `today/Answer.vue`, `today/shown.ts` |
| An answer that needs a word: the field asks for it, and what is sent from it is that answer. What was begun belongs to its record and outlives the view | `issue/talk.ts` |
| A text two people change at once: a ticked box goes into the one that is being written, for anything else both are shown before one is saved | `caughtUp` in `rules/issues.ts`, `issue/IssueEdit.vue`, `textWas` in `server/issues.ts` |
| What cannot be set, said once for the server, the cells, the bar over ticked rows and the letters | `lockedBy` in `rules/issues.ts` |
| A move the server takes back with all it brought along, and a column that says why a card cannot go there | `takeBack` and `bars` in `issues/IssuesBoard.vue` |
| A board and a list that keep what was half written while the other one is on the screen | `KeepAlive` in `Issues.vue`, `issues/onScreen.ts` |
| One question, or one small form, the same in the inbox, beside a list and on the page | `rules/today.ts` (`asksOf`), `parts/Asked.vue`, `parts/AcceptFields.vue` |
| Beside, over the page, or a page of its own: by the room of the part, not by the device | `room.ts`, `issue/opening.ts` |
| Letters on a card or a row, and in the list behind `?` | `issues/keys.ts` (`useShortcuts`) |
| Ask before what cannot be taken back; Undo for everything else | `cycle/CloseCycle.vue`, `useUndo` in `commands.ts` |
| An assistant that reads the same tables, shows the way and asks before it writes | `Assistant.vue`, `server/answers.ts`, `server/assistant.ts` |
| What can be done from a sentence, by the names of the calls | `actions.ts` (`useAgentAction`) |
| A colleague at work, on the clock of the sample | `server/colleagues.ts` |
| A guided story that a test runs, too, with drags and Undo | `story.ts`, `story.mounted.test.ts` (`Tour`) |

## Rules it keeps

- A title is a sentence with the answer: "Test lab on 8 March: 5 working days to spare". Its figures come from `rules/`.
- The one unit is the working day; days are text (`2027-02-10`, `days.ts`), never a moment with an hour.
- What is open, filtered or chosen stands in the address, so Back, a reload and a link bring it back.
- A thing is moved the same way on the board, the timeline and the workload: pull it, or Space, arrows, Space.
- All texts in `messages.en.ts` and `messages.de.ts`; what issues and people are called is data and stays.
- No colour, size or shadow of its own: eight looks in light and dark come from the tokens.

## What to copy and what not

Take the pieces from `ui/`, and from here the way they are put together: `areas.ts`, `commands.ts`, `rules/` and
`marks.ts` fit any application. `server/`, `seed/` and `world.ts` stand in for a server; in a project the reads and calls
are generated and the views stay as they are.
Board and list read up to 500 issues at once and add up what they have read, for a cycle or a backlog of one company that is all there is
(the seed has 101). Where more can match, take `SearchTable`, which reads page by page, and let the server add up.
