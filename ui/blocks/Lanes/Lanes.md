---
name: Lanes
tier: block
group: Figures
line: Bars on a time axis and their links
intent: [gantt chart, timeline, project plan, schedule, production plan, resource planning, day plan, trace, waterfall, roadmap, planning board, booking plan]
uses: [Button, DateField, Dialog, EmptyState, Field, Icon, Menu, Select, Skeleton, TimeField, TokenField, Tooltip, changed, dates, drag, format, now, place, submit]
livewire: false
status: ready
laws: [law-of-continuity, law-of-common-region, fittss-law, postels-law]
---

# Lanes

Rows, and on each of them what happens when. The same piece is the plan of a project over months, the doors
of a warehouse today, the orders of a week at each machine and the steps of a run in seconds: only `scale`
differs. A name stands on its bar, beside it when the bar is too short, and not at all when it is the name of
the row, or when marks stand on one spot. What is over is filled, what lies ahead is hollow, what runs has the
colour of work in progress and shows how far it is. A bar moves with the mouse, a finger, the keys, its menu or
two date fields; what waits for it gives way in the same move, and before it is dropped all that would follow is
drawn and written beside it. At the pointer, or with the focus, a bar shows how far
it may still go before it runs into a date that will not move; a column can say it of every row. Where there
is no room for a time line, on a phone, it is a table with the same rows, dates and
menus; of a run, how long each step took and what failed.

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
| `sight.ts`, `card.ts`, `moving.ts`, `ties.ts`, `far.ts` | to change one of these jobs | scroll and zoom; the card at a bar; moves; links; the rows out of sight |
| [`drag`](../../drag.md) | to change how a bar is lifted | pointer, keys, focus, the copy at the pointer |

Do not load:

| Skip | Why |
|------|-----|
| `*.test.ts` | tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `rows` | `LaneRow[]` | required | `{ id, label, bars, parent?, note?, icon?, fixed?, capacity?, away?, values?, shares?, error? }`, in the order they stand; `parent` makes a tree that folds; `fixed` (true, or why) for a row in which nothing moves: one lock at its name instead of one on every bar, also over `fixed: false` on a bar; `away` without a `label` is only ground |
| `label` | `string` | required | what it is, for a screen reader: "Plan of the release" |
| `heading` | `string` | none | what the rows are, over their names: "Phase", "Machine" |
| `scale` | `'hours' \| 'days' \| 'weeks' \| 'months' \| 'elapsed'` | `'days'` | what one looks at; `elapsed` counts from the start of a run |
| `from` | `LaneTime` | the first bar | where the time begins |
| `to` | `LaneTime` | the last bar | where it ends; a day is part of it |
| `working` | `Working` | none | `{ days: [1, 2, 3, 4, 5], hours?, closed? }`; the rest is shaded, and a bar of whole days keeps its working days when it moves |
| `workedOnly` | `boolean` | `false` | days, in hours also hours, that are not worked take no room; a line stands where some are left out, from afar at each month |
| `weekNumbers` | `boolean` | `false` | over the days stands their week: "Wk 3, January 2027", as a plant counts |
| `step` | `number` | by the scale | minutes of one step of a move: 15 in hours, a day in days and weeks, a week in months |
| `columns` | `LaneColumn[]` | none | `{ key, label, of? }` behind the time; their texts are in `values` of a row; with a number from 0 to 1 in its `shares` a line under the figure says how much of the most it is, and the most itself stands out. `of: 'spare'` is counted here instead: how far the row may still slip, "5 days", the least of all in it, red below zero, also when what is `fixed` in it lacks days, and live while something is in the hand. A phone shows them in the table only |
| `selected` | `string` | none | the id of the bar or the row that is open beside it |
| `marked` | `string[]` | none | only these bars stand out: what a search found |
| `links` | `'near' \| 'all'` | `'near'` | the links of the bar at the pointer and every broken one, or all of them |
| `move` | `(move: LaneMove) => unknown` | none | saves a move; a promise is waited for, a rejection puts all of it back and says why. Without it nothing moves |
| `refuse` | `(move: LaneMove) => string \| undefined` | none | why this may not be, in a sentence for the person; asked at every step of a move, so it answers from what is loaded |
| `link` | `(link: LaneLink) => unknown` | none | makes or cuts a link: `{ id, after, cut }`, "`id` waits for `after`"; answers like `move`. Without it links are only read |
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
For a finger it is 12.5, or what you set above that, except on a phone: the buttons over the names need that much.

A bar is `{ id, label, start, end? }`, a diamond `{ id, label, at, early? }`: on a whole day it stands for its end, with
`early` for its beginning, like a delivery whose parts are used the same day. Both take `state` (`planned`, `running`,
`waiting`, `done`, `failed`, `skipped`), `after` (the ids of what has to end first), `fixed` (true, or why:
"Booked with the lab"), `problem` ("Waits for castors"), `load`, `series`, `note`, `text`, `detail` and `icon`
(in place of the sign of its state); a bar also `progress` from 0 to 1. Without an `end` it runs up to now.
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
| `goTo(id)` | scrolls to a bar, in the table to its name, and gives it the focus: from the card of a day to one of its orders |

## Moving

- A move is one change: `move.shifts` has what was moved and then everything that gave way. Save them together;
  `rules.ts` is pure, so a server can count the same.
- What waits for a bar goes later only as far as it has to, after the free days between them are used up, and
  keeps its working days. Nothing is pulled forward: a gap stays.
- What is `fixed`, done, failed or skipped does not move, not even when it is in the way. The contradiction is
  drawn as a broken line and said in days, and dropping is allowed: only `refuse` forbids. Space on it says why it stays.
- What runs has begun: only its end moves, and it gives way to nothing. What has no end yet does not move.
- A row that is `fixed`, or could not be read, takes nothing: it says why, and the keys and the dialog leave it out.
- The bar goes from step to step in the row it is held over, and stands on a line of its own where it meets another;
  its old place stays dashed. Let go of more than 48 px beside the rows it goes back. By hand it never leaves the
  time that is shown; the dialog reaches further.
- `move` answers with a promise: the bars stand at their new places until the answer, and then until `rows` have it,
  two seconds at most. A no puts them back with its reason, at the bar or, in the table, in its row.
- A no to an earlier move while a later one is on its way puts back only what was not moved again, and stands at the
  first of those.
- What a move would overload beyond the time that is shown stands on the card: "Press, Mar 9: 12 of 8 h".
- With Ctrl or Cmd held it moves alone and nothing gives way.
- What waits, directly or through others, for something `fixed`, done or running has room to spare: a dotted
  line from its end to the last day it may have, and "5 working days to spare before Inspection" on its card. It
  counts what stands between them, and is only told to who can move.
- `refuse` says no with a reason: "Door 3 is closed from 11:00 to 13:00." The reason stands at the bar while it
  is in the hand and after it went back. With `across` the rows that would say no at this time step back, up to 60 rows.
- The dialog waits for the answer of `move` and `link` and stays open with the reason when it was no, what was put in still there;
  meanwhile it cannot be cancelled, because the move could not. A day off that was put in is the next working day,
  and the dialog says so before it is saved. Links go first, each by its own call, then the move: when one is refused,
  what went stays and is not sent again.

## Links

With `link` a bar at the pointer has a ring at its foot. Pulled onto another bar it makes that one wait for this
one; the line is drawn as it will be, and a bar that would begin too early says so before it is let go. A link that
is there already, or would close a circle, is refused in words. A finger, the keys and a screen reader do the same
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

What gives way slides to its new place, one after the other within 160 ms; what somebody else changed is just
there. What the person took back slides back: [undo](../../undo.md) and [submit](../../submit.md) say so, else
`own()` from [changed](../../changed.md). With `--ui-motion: 0` nothing slides.

## Agent

Each row is `[data-lane-row="<id>"]`, each bar `[data-lane-item="<id>"]` with a name that says all of it: "Pour
the slab, Thu, Mar 4 to Fri, Mar 5, 2 working days, Planned, after Dig the pit, holds up Walls, 5 working days to
spare before Inspection". A plan of one day says only times; its day is in the name of the head. Each bar has a
menu "Actions for <bar>" with the moves by one step and "Set dates" or "Dates and links", the way without a drag;
bars with the same name add their row and their dates to it. The table (button
"Show as a table") has the same rows as text and the same menus. Every step of a move and its outcome are said
in an assertive live region.

## Gotchas

- Ids are unique over all rows, not only in one; `after` names them.
- Bars of one row that meet stand under each other and the row grows. If they must not meet, `refuse` says so.
- A page that shows `preview` draws itself anew at every step: give `rows` and `working` as constants or computeds. An
  object written in the template is another one each time, counts as other dates, and asks for the next preview.
- `refuse` and `move` get the whole move: check every shift that lands somewhere, not only the first.
- Times are those of the browser. A site in another time zone needs its times moved before they come in here.
- From 40 rows on, a row more than 600 px out of sight keeps its name and its height and leaves out its bars. Find in
  the page and printing miss them there; the table has them all. A hundred rows with 400 bars over 189 days scroll
  and drag at 60 frames a second, and the wheel zooms them at 30 to 60 (measured on a busy laptop).
- A name behind a small bar is part of the bar: pressed, dragged and pointed at like it. With room for only one of
  the two, what is wrong comes before the name and the name before "was Jan 18".
- A row whose bars are all scrolled out of sight has an arrow at that edge with the date of the nearest one: "Apr 6".
- A diamond that will not move has a core, also where there is no room for its lock.
- A sum with too little room says what is too much, "+2.8 h", and with less only the sign.
- A link leaves at the foot of a bar, so a name behind a bar ends 14 px before the next one that waits for something.
- Names go over two lines, with a second line on the bars over one. Under 64 rem of window they take less room.
- A finger lifts a bar after resting on it; moving before that scrolls. The ends and the foot have no handle for a
  finger: the menu and the dialog do that. Every line of bars and every sum is 44 px high for it; a short bar is as
  narrow as its time, so the free room beside it belongs to it.
- On a phone "Today" stands in the head in place of `heading`, on a line of its own.
- While a pointer holds a bar over another row, the bar itself stays in its own, dashed, and a copy without a name
  (`[data-lane-comes]`) stands where it would go: a finger's events end with the element they began on.
