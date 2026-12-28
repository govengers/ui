---
name: LoadGrid
tier: block
group: Figures
line: Who has how much to do when, against a limit
intent: [workload, capacity planning, resource planning, team planning, utilisation, who has time, balance work, shift load, machine load, allocation]
uses: [Button, Dialog, EmptyState, Field, Icon, Select, Skeleton, Tooltip, drag, format, place, submit]
livewire: false
status: ready
laws: [law-of-continuity, law-of-common-region, von-restorff-effect]
---

# LoadGrid

Rows that can do so much, a person, a machine, a room, and periods beside each other, a day, a week, a
sprint. In each cell a strip: every thing in it is as long as the time it takes, a grey trough and a line say
what fits, and what goes beyond the line is hatched and written as "1.5 d over". All strips have one scale,
so a long day looks longer than a short one in every row. A thing moves to another row or period with the
mouse, a finger, the keys or a small dialog, and while it is in the hand every row of that period says what
it would have with it: that is the answer to "who has time for this?".

## When to use it

- Work that has an amount but no hour: 2 d of this week, 3 h of Tuesday, 5 points of a sprint.
- To see who has too much and who has room, and to put it right there.
- To look at a proposal that evens things out before anybody applies it: `suggested`.

## Use something else when

- It matters when in the day or week something begins and ends, or what waits for what:
  [Lanes](../Lanes/Lanes.md), which has sums per day too.
- One amount against one limit: [Meter](../../Meter/Meter.md).
- Things go through states, not to people: [Board](../Board/Board.md).
- The sums matter and not the things in them: [Chart](../../Chart/Chart.md) or [Table](../../Table/Table.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `load.ts` to `LoadMove` | to use it | the types of rows, periods, things and moves |
| `LoadGrid.demo.vue` | to use it | people by weeks with a tray and a rule, machines by days with a proposal |
| `load.ts`, `load.test.ts` | to count the same on a server | what stands in a cell and what is over, pure |
| `LoadCell.vue`, `LoadPiece.vue`, `LoadCard.vue`, `LoadPlan.vue` | to change one of these parts | none of them is used alone |
| [`drag`](../../drag.md) | to change how a thing is lifted | pointer, keys, focus, the copy at the pointer |

Do not load:

| Skip | Why |
|------|-----|
| `*.test.ts` | tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `rows` | `LoadRow[]` | required | `{ id, label, capacity, note?, group?, away?, error? }`; `capacity` is a number for every period or one per period key, `away` says by period key why there is none |
| `periods` | `LoadPeriod[]` | required | `{ key, label, note?, now? }`, in their order; `now` is the one we are in |
| `items` | `LoadItem[]` | required | see below; those of one cell stand in the order given, done ones first |
| `label` | `string` | required | what it is, for a screen reader: "Work of the team" |
| `heading` | `string` | none | what the rows are: "Person"; also the name of the field in the dialog |
| `unit` | `string` | none | behind an amount: "d", "h", "points" |
| `format` | `(amount: number) => string` | the figures of the language | an amount as text, without the unit |
| `move` | `(move: LoadMove) => unknown` | none | saves a move; a promise is waited for, a rejection puts it back and says why. Without it nothing moves |
| `refuse` | `(move: LoadMove) => string \| undefined` | none | why this may not be, in a sentence for the person; asked at every step, so it answers from what is loaded |
| `tray` | `boolean` | `false` | what has no place yet stands under the rows, and things can be put back there |
| `suggested` | `LoadMove[]` | none | moves somebody or something proposes: drawn in both cells, not made |
| `selected` | `string` | none | the id of the thing that is open beside it |
| `marked` | `string[]` | none | only these things stand out: what a search found |
| `height` | `string` | none | a CSS length: the rows scroll in it and the head stays |
| `loading` | `boolean` | `false` | strips that are not there yet, in the rows there are or in five |
| `error` | `string` | none | nothing could be loaded: a sentence over it, with another try |
| `v-model:period` | `string` | the one with `now` | where there is room for one period only, its key |

A thing is `{ id, label, amount, row?, period?, text?, state?, fixed?, problem?, note?, icon? }`. `text` is what
is written on it, a number or a short name; where not even that fits nothing is, never half of it. `state` is
`planned` (hollow), `running` (the colour of work in progress) or `done` (filled). `fixed` is true, or why:
"The hotel is closed only in that week". What is fixed or done cannot be moved. Without a `row` or a `period`
it is not planned yet.

A move is `{ id, from, to }`, each side `{ row, period }`; `from` is null for what was not planned, `to` is null
for what goes out of the plan.

## Events

| Event | Payload | When |
|-------|---------|------|
| `open` | `(item: LoadItem)` | "Open" on the card of a thing; what cannot be moved opens with the press itself |
| `openRow` | `(row: LoadRow)` | the name of a row was pressed; without a listener it is text |
| `preview` | `(move: LoadMove \| undefined)` | what would happen now, at every step of a move; undefined when it is put down |
| `retry` | `(row?: string)` | another try was asked for: for one row, or for everything |

## Slots

| Slot | Scope | Content |
|------|-------|---------|
| `label` | `{ row }` | the name of a row: a person with a picture |
| `note` | `{ item }` | more on the card of a thing |
| `empty` | none | instead of "Nothing to plan yet" |

## Moving

- Too much is no error: it is shown and said, and dropping is allowed. Only `refuse` forbids: "Yusuf Demir is
  away next week." The reason stands at the thing while it is in the hand and after it went back.
- A press opens a card with the three ways on: "Plan", a dialog with who and when, each with what is left
  there and what both sides then have; the next period by its name; and "Open", when there is a listener.
- The scale does not change while something is in the hand. It goes up in steps, 1.25, 1.5, 2, 2.5 times the
  largest capacity, so a little more work does not make everything else shorter.
- A `suggested` move draws the thing where it would go and its old place dashed, and the sums as "13.5 → 6 of
  8". The page has the buttons: apply the same array, or take it away.

## Keys

All of it is one tab stop.

| Key | Does |
|-----|------|
| Arrow Right, Arrow Left | the next or previous thing in the row, over the periods |
| Arrow Down, Arrow Up | the row below or above, in the same period or the one nearest to it; under the last row what is not planned |
| Home, End | the first and last thing of the row; with Ctrl of all of it |
| Enter | opens the card |
| Space | lifts the thing; the arrows move it to another row or period, below the last row out of the plan |
| Space, Enter | on a lifted thing: puts it there |
| Escape | puts it back; else closes the card |
| P | the dialog with who and when |

## Motion

What moves up in its strip slides there, and the ground of the cell under the pointer fades in. With
`--ui-motion: 0` nothing slides.

## Agent

Each thing is `[data-load-item="<id>"]`, a button with a name that says all of it: "219 Table for the town
hall, 2.5 d, Planned, Tomasz Wrona, This week". Each cell is a `td` with `[data-load-row="<id>"]` and
`[data-load-period="<key>"]`, its text the sum: "6.5 of 5, 1.5 d over"; what is not planned lies in
`[data-load-tray]`. The way without a drag: press the thing, "Plan", then the selects `row` and `period`. Every
step of a move and its outcome are said in an assertive live region.

## Gotchas

- Capacity and amounts have the same unit. Nothing is converted: 1 d is not 8 h here.
- Under 40 rem of its own width there is one period at a time, with two buttons in the head. A finger moves
  things between rows there; into another period they go with the card.
- Under 17 rem for a period the sum goes over its strip. Under 9 rem it does not get: then it scrolls sideways
  and the names stay.
- The width of a thing says how much it is, so a small one is a small target: 24 px for half a day of five
  on a phone, 44 high. That is meant; do not stretch it.
- On a phone the lists of the dialog are the system's. They cannot draw what is left behind a name, so it is
  written into the name there: "Lena Aldermann, 1 d free".
- A thing of one row and one period is one thing. Work over two weeks is two of them, each with its amount.
- 60 rows by 6 periods with 1080 things: there in 190 ms, a step of a drag 0.4 ms, 22 ms when the period
  changes (dev build on a laptop). For hundreds of rows give it a `height` and a part of them.
