---
name: Lanes
tier: block
group: Figures
line: Bars on a time axis and their links
intent: [gantt chart, timeline, project plan, schedule, production plan, resource planning, day plan, trace, waterfall, roadmap, planning board, booking plan]
uses: [Button, DateField, Dialog, EmptyState, Field, Icon, Menu, Select, Skeleton, TimeField, TokenField, Tooltip, changed, dates, drag, format, now, place, rows, submit, tempo]
livewire: false
status: ready
laws: [law-of-common-region, fittss-law, postels-law]
---

# Lanes

Rows, and on each of them what happens when. The same piece is the plan of a project over months, the doors
of a warehouse today, the orders of a week at each machine and the steps of a run in seconds: only `scale`
differs. A name stands on its bar, beside it when the bar is too short, and not at all when it is the name of
the row, or when marks stand on one spot. What is over is filled, what lies ahead is hollow, what runs has the
colour of work in progress and shows how far it is. A bar moves with the mouse, a finger, the keys, its menu or
two date fields; what waits for it gives way in the same move, and before it is dropped all that would follow is
drawn and written beside it. At the pointer, or with the focus, a bar shows how far
it may still go before it runs into a date that will not move; a column can say it of every row. On a phone it is a
table with the same rows, dates and menus; of a run, how long each step took and what failed.

## When to use it

- Work that has a beginning and an end, where it matters what lies beside, before and after what.
- Things that share something, a door, a machine, a room, and must not meet there.
- What a run did step by step, how long each step took, and which ones waited.
- Hours or money that have to fit into each day of a place: `capacity` on the row, `load` on the bar.

## Use something else when

- States without dates, cards that go from one to the next: [Board](../Board/Board.md).
- A list with a start and an end that nobody compares: [Table](../../Table/Table.md).
- What happened on one record, one after the other: [Stepper](../Stepper/Stepper.md) for its steps.
- An amount over time, not single things: [Chart](../../Chart/Chart.md).
- The state of one job that runs now: [JobProgress](../JobProgress/JobProgress.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `lanes.ts` to `LaneMove`, `time.ts` to `Working` | to use it | the types of rows, bars and moves |
| `Lanes.demo.vue` | to use it | a plan, a day in hours, a load per day, a trace |
| `rules.ts`, `rules.test.ts` | when a server has to move by the same rules, or to change them | what gives way, pure |
| `axis.ts` | to change what is written above the time | the units, the ticks, the zoom |
| `LanesRow.vue`, `LanesHead.vue`, `LanesLinks.vue`, `LanesNote.vue`, `LanesTable.vue`, `LanesDates.vue`, `LanesLoad.vue` | to change one of these parts | none of them is used alone |
| `sight.ts`, `card.ts`, `moving.ts`, `ties.ts`, `far.ts`, `glides.ts`, `folding.ts` | to change one of these jobs | scroll and zoom; the card at a bar; moves; links; the rows out of sight; the lines that go along with a gliding bar; how a row closes |
| [`drag`](../../drag.md) | to change how a bar is lifted | pointer, keys, focus, the copy at the pointer |

Do not load:

| Skip | Why |
|------|-----|
| `*.test.ts` | tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `rows` | `LaneRow[]` | required | `{ id, label, bars, parent?, note?, icon?, fixed?, capacity?, foreseen?, away?, values?, shares?, error? }`, in the order they stand; `parent` makes a tree that folds; `fixed` (true, or why) for a row in which nothing moves: one lock at its name instead of one on every bar, also over `fixed: false` on a bar; `away` without a `label` is only ground; `foreseen: { at, text, label }[]` for periods that will hold more than their bars say, once parts are here that some wait for: `text` stands in place of the sum, `label` says all of it |
| `label` | `string` | required | what it is, for a screen reader: "Plan of the release" |
| `heading` | `string` | none | what the rows are, over their names: "Phase", "Machine" |
| `scale` | `'hours' \| 'days' \| 'weeks' \| 'months' \| 'elapsed'` | `'days'` | what one looks at; `elapsed` counts from the start of a run |
| `from` | `LaneTime` | the first bar | where the time begins |
| `to` | `LaneTime` | the last bar | where it ends; a day is part of it |
| `working` | `Working` | none | `{ days: [1, 2, 3, 4, 5], hours?, closed? }`; the rest is shaded, and a bar of whole days keeps its working days when it moves |
| `workedOnly` | `boolean` | `false` | days, in hours also hours, that are not worked take no room; a line stands where some are left out, from afar at each month |
| `weekNumbers` | `boolean` | `false` | over the days stands their week: "Wk 3, January 2027", as a plant counts |
| `step` | `number` | by the scale | minutes of one step of a move: 15 in hours, a day in days and weeks, a week in months |
| `columns` | `LaneColumn[]` | none | `{ key, label, of? }` behind the time; the texts are in `values` of a row; a number from 0 to 1 in its `shares` draws a line under the figure, and the most stands out. `of: 'spare'` is counted here: how far the row may still slip, "5 days", the least of all in it, what is `fixed` included; red below zero, live while something is in the hand. A phone shows them in the table only, each with its `label`; the only one of a measured run stands without it at the end of the line |
| `selected` | `string` | none | the id of the bar or the row that is open beside it; a bar comes into sight, also when what opened took the room it stood in |
| `marked` | `string[]` | none | only these bars stand out: what a search found |
| `links` | `'near' \| 'all'` | `'near'` | the links of the bar at the pointer and every broken one, or all of them |
| `margins` | `boolean` | `false` | how much room is left before each `fixed` thing stands in its row at all times: a measure from the end of the last thing it waits for, and "5 working days to spare" behind it, where a move that is too much says "5 working days too early"; no number while something before it begins too early itself. For the one date a plan is about; of every row says it the column `of: 'spare'` |
| `move` | `(move: LaneMove) => unknown` | none | saves a move; a promise is waited for, a rejection puts all of it back and says why. Without it nothing moves |
| `refuse` | `(move: LaneMove) => string \| undefined` | none | why this may not be, in a sentence for the person; asked at every step of a move, so it answers from what is loaded |
| `link` | `(link: LaneLink) => unknown` | none | makes or cuts a link: `{ id, after, cut }`, "`id` waits for `after`"; answers like `move`. Without it links are only read |
| `refuseLink` | `(link: { id, after }) => string \| undefined` | none | why `id` may not wait for `after`, in a sentence for the person, beside the circles that are refused anyway: "A phase starts after another phase, not after a gate." The dialog leaves such a one out, a pulled link says the sentence |
| `resize` | `boolean` | `true` | an end can be moved alone |
| `across` | `boolean` | `false` | a bar may go into another row |
| `actions` | `(item: LaneItem, row: LaneRow) => MenuItem[]` | none | more entries for the menu of a bar, over the moves |
| `loadText` | `(load: number, capacity?: number) => string` | the figures | a sum of `load` in words: "26.8 h", "26.8 of 24 h" |
| `now` | `boolean` | `true` | a line at this moment; where every bar is of whole days, today is a column |
| `height` | `string` | none | a CSS length: the rows scroll in it and the head stays, in the table too; without it they are as high as they are |
| `asTable` | `boolean` | `true` | the button "Show as a table"; `false` where the page has a list of the same things |
| `tall` | `boolean` | `false` | bars of two lines before the first `detail` is there: with it nothing grows when a plan arrives |
| `loading` | `boolean` | `false` | placeholders for the bars, in the rows there are or in six; bars that are there already stay while they are read again |
| `error` | `string` | none | nothing could be loaded: a sentence with another try, in place of rows without bars, or over the bars that are there |
| `v-model:zoom` | `number` | `1` | how wide the time is; never narrower than the room |
| `v-model:folded` | `string[]` | none folded | the ids of the closed rows |
| `v-model:view` | `'lanes' \| 'table'` | by the room | under 40 rem a table, until somebody asks for the lanes |

`--ui-lanes-name` on it or around it sets the width of the names, 15rem; under 64 rem of window it is 12, and 15 at most.
For a finger it is 12.5 at least, except on a phone.

A bar is `{ id, label, start, end? }`, a diamond `{ id, label, at, early? }`: on a whole day it stands for its end, with
`early` for its beginning, like a delivery whose parts are used the same day. Both take `state` (`planned`, `running`,
`paused`, `waiting`, `done`, `failed`, `skipped`), `after` (the ids of what has to end first), `fixed` (true, or why:
"Booked with the lab"), `problem` ("Waits for castors"), `load`, `series`, `note`, `text`, `detail`, `brief` and `icon`
(in place of the sign of its state); a bar also `progress` from 0 to 1. Without an `end` it runs up to now.
`spare: false` says that the page knows better how much is left before what is fixed: its parts come later than its date.
`brief` is what stands on a bar whose name has no room, "2211" of MO-2211: give it where the names begin alike,
else what is left of them says nothing.
`detail` is a quieter second line, "12 WB-1500" under the number of the order: give it when the first thing
everybody asks of a bar is not its name. One bar with it makes all of them two lines high.

A `LaneTime` is a whole day, `'2027-02-26'`, or a moment: ms, or an ISO text with a time. Give whole days as
days. The last day belongs to the bar, a move answers in the form the bar was given in, and no time zone can
make a day of the day before out of it.

## Events

| Event | Payload | When |
|-------|---------|------|
| `open` | `(item: LaneItem, row: LaneRow)` | a bar was pressed; without a listener a press shows its card |
| `openRow` | `(row: LaneRow)` | the name of a row was pressed; without a listener it folds the row |
| `preview` | `(move: LaneMove \| undefined)` | what would happen now, at every step of a move; undefined when it is put down |
| `retry` | `(row?: string)` | another try was asked for: for one row, or for everything |

## Slots

| Slot | Scope | Content |
|------|-------|---------|
| `label` | `{ row, level }` | the name of a row: a person with a picture. In the table on the line of a row with more than one bar, or none |
| `note` | `{ item }` | more on the card at a bar |
| `load` | `{ row, at, load, capacity, items, close }` | what to do about one day of a row with a capacity; with it every sum is a button that opens it |
| `empty` | none | instead of "Nothing is planned yet" |

## Exposes

| Method | What |
|--------|------|
| `toNow()` | scrolls to this moment |
| `goTo(id)` | scrolls to a bar, also in the table, and gives it the focus: from the card of a day to one of its orders |

## Moving

- A move is one change: `move.shifts` has what was moved and then everything that gave way. Save them together;
  `rules.ts` is pure, so a server can count the same.
- What waits for a bar goes later only as far as it has to, after the free days between them are used up, and
  keeps its working days. Nothing is pulled forward: a gap stays.
- What is `fixed`, done, failed or skipped does not move, not even when it is in the way. The contradiction is
  drawn as a broken line and said in days, and dropping is allowed: only `refuse` forbids. Space on it says why it stays.
- What runs or is paused has begun: only its end moves, and it gives way to nothing. What has no end yet does not move.
- A row that is `fixed`, or could not be read, takes nothing: it says why, and the keys and the dialog leave it out.
- The bar goes from step to step in the row it is held over, and stands on a line of its own where it meets another;
  its old place stays dashed. Let go of more than 48 px beside the rows it goes back. By hand it never leaves the
  time that is shown; the dialog reaches further.
- `move` answers with a promise: the bars stand at their new places until the answer, and then until `rows` have it,
  two seconds at most. A no puts back what was not moved again since, with its reason at the bar or in its row of the table.
- What a move would overload out of sight stands on its card: "Press, Mar 9: 12 of 8 h". Under the dates that are put
  in the dialog stands every day it would, of what gives way as well: the sums of the board lie behind it.
- With Ctrl or Cmd held it moves alone and nothing gives way.
- What waits, directly or through others, for something `fixed`, done or running has room to spare: a dotted
  line from its end to the last day it may have, and "5 working days to spare before Inspection" on its card. It
  is only told to who can move.
- `refuse` says no with a reason: "Door 3 is closed from 11:00 to 13:00." The reason stands at the bar while it
  is in the hand and after it went back. With `across` the rows that would say no at this time step back, up to 60 rows.
- The dialog sends its links first, each by its own call, then the move. Until the answers it cannot be cancelled; after
  a no it stays open with the reason and what was put in, and what went is not sent again. A day off is the next working day.

## Links

With `link` a bar at the pointer has a ring at its foot. Pulled onto another bar it makes that one wait for this
one; the line is drawn as it will be, and a bar that would begin too early says so before it is let go. A link that
is there already, would close a circle, or that `refuseLink` forbids, is refused in words. A finger, the keys and a screen reader do the same
in the dialog of a bar (`D`, or "Dates and links" in its menu), field "Starts after": it also cuts a link, offers no
circle, and opens for something fixed too, with the links alone. A link moves nothing: what then begins too early
is drawn as a contradiction, and the person decides what goes.

## Keys

The rows and their bars are one tab stop; the buttons over them are their own.

| Key | Does |
|-----|------|
| Arrow Up, Arrow Down | the row above or below, on a bar the one nearest in time |
| Arrow Right, Arrow Left | from the name through the bars of a row; on a name they open and close it |
| Arrow Right after the last bar | with the slot `load`: the sums of the row, Enter opens one |
| Home, End | the name of the row, its last bar; with Ctrl the first and last row |
| Enter | opens the bar or the row |
| Space | lifts the bar; the arrows move it a step, Page Up and Page Down a larger one, up and down into another row where `across` allows it |
| Shift with an arrow | on a lifted bar: only its end |
| Space, Enter | on a lifted bar: puts it there |
| Escape | puts it back; else closes the card |
| D | the dates of the bar as two fields, with `link` also what it waits for |
| +, - | nearer and further; so does the wheel with Ctrl or a pinch on a trackpad |

## Motion

What gives way slides to its new place, one after the other within 160 ms, and the lines of its links with it; what somebody else changed is just
there. What the person took back slides back: [undo](../../undo.md) and [submit](../../submit.md) say so, else
`own()` from [changed](../../changed.md). When a row closes or opens, what is under it slides, and then the rows in it are there.
With `--ui-motion: 0` nothing slides.

## Agent

Each row is `[data-lane-row="<id>"]`, each bar `[data-lane-item="<id>"]` with a name that says all of it: "Pour
the slab, Thu, Mar 4 to Fri, Mar 5, 2 working days, Planned, after Dig the pit, holds up Walls, 5 working days to
spare before Inspection". A plan of one day says only times; its day is in the name of the head. Each bar has a
menu "Actions for <bar>" with the moves by one step and "Set dates" or "Dates and links", the way without a drag;
bars with the same name add their row and their dates to it. The table (button
"Show as a table") has the same rows as text and the same menus; a folded row is one line in it, too. Every step of a move and its outcome are said
in an assertive live region.

## Gotchas

- The name of a row that folds is a button: a link in its `label` would be one control inside another. Put the way to the
  record on the rows under it, or on a bar.
- Ids are unique over all rows, not only in one; `after` names them.
- Bars of one row that meet stand under each other and the row grows. If they must not meet, `refuse` says so.
- A page that shows `preview` draws itself anew at every step: give `rows` and `working` as constants or computeds. An
  object written in the template is another one each time, counts as other dates, and asks for the next preview.
- `refuse` and `move` get the whole move: check every shift that lands somewhere, not only the first.
- Times are those of the browser. A site in another time zone needs its times moved before they come in here.
- From 40 rows on, a row more than 600 px out of sight keeps its name and its height and leaves out its bars. Find in
  the page and printing miss them there; the table has them all.
- A name behind a small bar is part of the bar: pressed, dragged and pointed at like it. With room for only one of
  the two, what is wrong comes before the name and the name before "was Jan 18". Where nothing fits behind it, the
  name stands before the first bar of a line, unless that waits for another.
- Names go over two lines, with a second line on the bars over one.
- A finger lifts a bar after resting on it; moving before that scrolls. The ends and the foot have no handle for a
  finger: the menu and the dialog do that. Every line of bars and every sum is 44 px high for it, and the free room beside
  a short bar belongs to it.
- With all of the time in sight there is no "Today": there is nowhere to come back from.
- On a phone, and for a finger where bars have two lines, "Today" stands in the head in place of `heading`.
- While a pointer holds a bar over another row, the bar itself stays in its own, dashed, and a copy without a name
  (`[data-lane-comes]`) stands where it would go.
