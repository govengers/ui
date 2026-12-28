---
name: Lanes
tier: block
group: Figures
line: Rows on one time axis with bars that move, links that push, a now line and what each day adds up to
intent: [gantt chart, timeline, project plan, schedule, production plan, resource planning, day plan, trace, waterfall, roadmap, planning board, booking plan]
uses: [Button, DateField, Dialog, EmptyState, Field, Icon, Menu, Select, Skeleton, TimeField, Tooltip, changed, dates, drag, format, now, place, submit]
livewire: false
status: ready
laws: [law-of-continuity, law-of-common-region, fittss-law, postels-law]
---

# Lanes

Rows, and on each of them what happens when. The same piece is the plan of a project over months, the doors
of a warehouse today, the orders of a week at each machine and the steps of a run in seconds: only `scale`
differs. A name stands on its bar, beside it when the bar is too short, and not at all when it is the name of
the row. What is over is filled, what lies ahead is hollow, what runs has the colour of work in progress and
shows how far it is. A bar moves with the mouse, a finger, the keys, its menu or two date fields; what waits
for it gives way in the same move, and before it is dropped everything that would follow is drawn and written
beside it. Where there is no room for a time line, on a phone, it is a table with the same rows, dates and
menus.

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
| [`drag`](../../drag.md) | to change how a bar is lifted | pointer, keys, focus, the copy at the pointer |

Do not load:

| Skip | Why |
|------|-----|
| `*.test.ts` | tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `rows` | `LaneRow[]` | required | `{ id, label, bars, parent?, note?, icon?, capacity?, away?, values?, error? }`, in the order they stand; `parent` makes a tree that folds |
| `label` | `string` | required | what it is, for a screen reader: "Plan of the release" |
| `heading` | `string` | none | what the rows are, over their names: "Phase", "Machine" |
| `scale` | `'hours' \| 'days' \| 'weeks' \| 'months' \| 'elapsed'` | `'days'` | what one looks at; `elapsed` counts from the start of a run |
| `from` | `LaneTime` | the first bar | where the time begins |
| `to` | `LaneTime` | the last bar | where it ends; a day is part of it |
| `working` | `Working` | none | `{ days: [1, 2, 3, 4, 5], hours?, closed? }`; the rest is shaded, and a bar of whole days keeps its working days when it moves |
| `workedOnly` | `boolean` | `false` | days, in hours also hours, that are not worked take no room |
| `step` | `number` | by the scale | minutes of one step of a move: 15 in hours, a day in days and weeks, a week in months |
| `columns` | `LaneColumn[]` | none | `{ key, label }` behind the time; their texts are in `values` of a row |
| `selected` | `string` | none | the id of the bar or the row that is open beside it |
| `marked` | `string[]` | none | only these bars stand out: what a search found |
| `links` | `'near' \| 'all'` | `'near'` | the links of the bar at the pointer and every broken one, or all of them |
| `move` | `(move: LaneMove) => unknown` | none | saves a move; a promise is waited for, a rejection puts all of it back and says why. Without it nothing moves |
| `refuse` | `(move: LaneMove) => string \| undefined` | none | why this may not be, in a sentence for the person; asked at every step of a move, so it answers from what is loaded |
| `resize` | `boolean` | `true` | an end can be moved alone |
| `across` | `boolean` | `false` | a bar may go into another row |
| `actions` | `(item: LaneItem, row: LaneRow) => MenuItem[]` | none | more entries for the menu of a bar, over the moves |
| `loadText` | `(load: number, capacity?: number) => string` | the figures | a sum of `load` in words: "26.8 h", "26.8 of 24 h" |
| `now` | `boolean` | `true` | a line at this moment |
| `height` | `string` | none | a CSS length: the rows scroll in it and the head stays; without it they are as high as they are |
| `loading` | `boolean` | `false` | bars that are not there yet, in the rows there are or in six |
| `error` | `string` | none | nothing could be loaded: a sentence over it, with another try |
| `v-model:zoom` | `number` | `1` | how wide the time is; never narrower than the room |
| `v-model:folded` | `string[]` | none folded | the ids of the closed rows |
| `v-model:view` | `'lanes' \| 'table'` | by the room | under 40 rem a table, until somebody asks for the lanes |

A bar is `{ id, label, start, end? }`, a diamond `{ id, label, at }`. Both take `state` (`planned`, `running`,
`waiting`, `done`, `failed`, `skipped`), `after` (the ids of what has to end first), `fixed` (true, or why:
"Booked with the lab"), `problem` ("Waits for castors"), `load`, `series`, `note`, `text` and `icon`; a bar also
`progress` from 0 to 1. Without an `end` it runs up to now.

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
| `label` | `{ row, level }` | the name of a row: a person with a picture |
| `note` | `{ item }` | more on the card at a bar |
| `load` | `{ row, at, load, capacity, items, close }` | what to do about one day of a row with a capacity; with it every sum is a button that opens it |
| `empty` | none | instead of "Nothing is planned yet" |

## Exposes

| Method | What |
|--------|------|
| `toNow()` | scrolls to this moment |
| `goTo(id)` | scrolls to a bar and gives it the focus |

## Moving

- A move is one change: `move.shifts` has what was moved and then everything that gave way. Save them together;
  `rules.ts` is pure, so a server can count the same.
- What waits for a bar goes later only as far as it has to, after the free days between them are used up, and
  keeps its working days. Nothing is pulled forward: a gap stays.
- What is `fixed`, done, failed or skipped does not move, not even when it is in the way. The contradiction is
  drawn as a broken line and said in days, and dropping is allowed: only `refuse` forbids.
- What runs has begun: only its end moves. What has no end yet does not move.
- With Ctrl or Cmd held it moves alone and nothing gives way.
- `refuse` says no with a reason: "Door 3 is closed from 11:00 to 13:00." The reason stands at the bar while it
  is in the hand and after it went back.

## Keys

All of it is one tab stop.

| Key | Does |
|-----|------|
| Arrow Up, Arrow Down | the row above or below, on a bar the one nearest in time |
| Arrow Right, Arrow Left | from the name through the bars of a row; on a name they open and close it |
| Home, End | the name of the row, its last bar; with Ctrl the first and last row |
| Enter | opens the bar or the row |
| Space | lifts the bar; the arrows move it a step, Page Up and Page Down a larger one, up and down into another row where `across` allows it |
| Shift with an arrow | on a lifted bar: only its end |
| Space, Enter | on a lifted bar: puts it there |
| Escape | puts it back; else closes the card |
| D | the dates of the bar as two fields |
| +, - | nearer and further; so does the wheel with Ctrl or a pinch on a trackpad |

## Motion

What gives way slides to its new place, one after the other within 160 ms; what somebody else changed is just
there. Undone from outside after a press, it slides back. With `--ui-motion: 0` nothing slides.

## Agent

Each row is `[data-lane-row="<id>"]`, each bar `[data-lane-item="<id>"]` with a name that says all of it: "Pour
the slab, Thu, Mar 4 to Fri, Mar 5, 2 working days, Planned, after Dig the pit, holds up Walls". Each has a
menu "Actions for <bar>" with the moves by one step and "Set dates", the way without a drag. The table (button
"Show as a table") has the same rows as text and the same menus. Every step of a move and its outcome are said
in an assertive live region.

## Gotchas

- Ids are unique over all rows, not only in one; `after` names them.
- Bars of one row that meet stand under each other and the row grows. If they must not meet, `refuse` says so.
- `refuse` and `move` get the whole move: check every shift that lands somewhere, not only the first.
- Times are those of the browser. A site in another time zone needs its times moved before they come in here.
- A hundred rows with 400 bars over 189 days scroll and drag at 60 frames a second (measured on a laptop);
  all of them are on the page. For thousands give it a part: folded groups, a shorter `from` and `to`.
- Links are read, not made: there is no drag from bar to bar that ties two together. Change `after` in the form
  of the thing.
- Under 64 rem of window the names take less room, under 40 rem they go over two lines.
- A finger lifts a bar after resting on it; moving before that scrolls. The ends have no handle for a finger:
  the menu moves them.
