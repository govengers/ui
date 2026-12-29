---
name: LoadGrid
tier: block
group: Figures
line: Who has how much to do when, against a limit
intent: [workload, capacity planning, resource planning, team planning, utilisation, who has time, balance work, shift load, machine load, allocation]
uses: [Button, Dialog, EmptyState, Field, Icon, Select, Skeleton, Tooltip, drag, format, place, submit]
livewire: false
status: ready
laws: [law-of-common-region, von-restorff-effect]
---

# LoadGrid

Rows that can do so much, a person, a machine, a room, and periods beside each other, a day, a week, a
sprint. Each cell has its sum and under it a strip: every thing in it is as long as the time it takes and has its
name on it, a grey trough and a line say what fits, the trough says "1 d free", and what goes beyond the line is hatched
and written as "1.5 d over". Over each period stands how many have too much and by how much, "1 over, 1.5 d". All strips have one scale, so a long day looks longer than a short one in every row. A thing moves
to another row or period with the mouse, a finger, the keys or a small dialog, and while it is in the hand every
row of that period says what it would have with it, and who may not have it steps back: that is the answer to
"who has time for this?".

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
| `LoadCell.vue`, `LoadPiece.vue`, `LoadCard.vue`, `LoadList.vue`, `LoadPlan.vue` | to change one of these parts | none of them is used alone |
| `moving.ts`, `card.ts` | to change what a move does, or when a card opens | the hand and the card, without markup |
| [`drag`](../../drag.md) | to change how a thing is lifted | pointer, keys, focus, the copy at the pointer |

Do not load:

| Skip | Why |
|------|-----|
| `*.test.ts` | tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `rows` | `LoadRow[]` | required | `{ id, label, capacity, note?, group?, away?, error? }`; a row with `error` says it instead of its strips, counts in no sum ("without Router" at the head) and takes nothing; `capacity` is a number for every period or one per period key, `away` says by period key why there is none |
| `periods` | `LoadPeriod[]` | required | `{ key, label, note?, now? }`, in their order; `now` is the one we are in |
| `items` | `LoadItem[]` | required | see below; those of one cell stand in the order given, done ones first, and what came into the cell since the page was opened last |
| `label` | `string` | required | what it is, for a screen reader: "Work of the team" |
| `heading` | `string` | none | what the rows are: "Person"; also the name of the field in the dialog |
| `unit` | `string` | none | behind an amount: "d", "h", "points" |
| `format` | `(amount: number) => string` | the figures of the language | an amount as text, without the unit |
| `move` | `(move: LoadMove) => unknown` | none | saves a move; a promise is waited for, a rejection puts it back and says why. Without it nothing moves |
| `refuse` | `(move: LoadMove) => string \| undefined` | none | why this may not be, in a sentence for the person; asked for every row of the period something is held over, so it answers from what is loaded and at once |
| `tray` | `boolean` | `false` | what has no place yet stands under the rows, and things can be put back there |
| `suggested` | `LoadMove[]` | none | moves somebody or something proposes: drawn in both cells, not made. One whose thing is gone, held or there already, or that is not allowed there, is left out |
| `selected` | `string` | none | the id of the thing that is open beside it |
| `marked` | `string[]` | none | only these things stand out: what a search found |
| `height` | `string` | none | a CSS length for all of it: the rows scroll in it, the head stays, and what is not planned stays in sight, so that a thing can be dragged from there to any row |
| `loading` | `boolean` | `false` | placeholders for the strips, in the rows there are or in five; things that are there already stay while they are read again |
| `error` | `string` | none | nothing could be loaded: a sentence over it, with another try |
| `v-model:period` | `string` | the one with `now` | where there is room for one period only, its key |

A thing is `{ id, label, amount, row?, period?, text?, number?, state?, fixed?, problem?, note?, icon? }`. From 4.5
rem on its `label` stands on it, cut with an ellipsis, so let it begin with what tells it apart; on a shorter one
stands `text`, a number or a short name. Is it too short even for a number of up to six letters, a longer neighbour
gives it the few px it lacks, or the free strip behind the line; where there is nothing to give nothing stands on it,
never half a number: the last one of a cell has its number behind it then, several have theirs behind the line in the
order of the boxes, "412, 416", as far as there is room, and the sum of the cell, pressed, lists all of them by name.
Is `text` a key with a part the row says anyway, "FW-214" among the people of the firmware, give the rest as `number`,
"214": under 3.5 rem, and beside a mark under 5, it stands there alone. `state` is `planned` (hollow), `running` (the
colour of work in progress) or `done` (filled). `fixed` is true, or why: "The hotel is closed only in that week". What
is fixed or done cannot be moved. `problem` has a warning sign, or the thing's own `icon`, the one it has for this
everywhere else. Without a `row` or a `period` it is not planned yet.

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

- While something is held over a period, its own included, the other rows show there what they would have: "3 → 5 of 5" and its place
  hatched. The rows `refuse` says no for fade back. No card lies over the sums; one opens only with a refusal.
- What is moved stands last in its cell, so what lies beyond the line is the thing that was added and not one that
  was there. Taken back, it has its old place. Save the order if it has to survive a reload.
- Too much is no error: it is shown and said, and dropping is allowed. Only `refuse` forbids: "Yusuf Demir is
  away next week." The reason stands at the thing while it is in the hand and after it went back.
- A press opens a card that says who in this period could take all of it, and has the three ways on: "Plan", a dialog with who and when, each with "2 d left", "fits
  exactly", "1.5 d over" or "not possible", and what both sides then have; the next period by its name, and what would
  be over there; and "Open", when there is a listener. The card of what is `suggested` elsewhere says where it stands
  and where it is proposed, and offers no next period.
- The dialog waits for the answer and stays open with the reason when it was no. A row or period that is gone meanwhile
  is refused in words.
- What is saved stands where it was put until `items` say so too, two seconds at most after the answer. A later move of
  the same thing overtakes the answer of the one before; refused, it falls back to where that one put it.
- The scale does not change while something is in the hand. It goes up in steps, 1.25, 1.5, 2, 2.5 times the
  largest capacity, so a little more work does not make everything else shorter. It does not go down again while the
  same rows and periods are shown: after a move only what moved looks different.
- Put down with the mouse, nothing opens over what the move did: the card of what then lies under the pointer waits
  until the pointer goes on.
- A `suggested` move draws the thing where it would go and its old place dashed, and the sums as "13.5 → 6 of
  8". The page has the buttons: apply the same array, or take it away, and after it a way back: the same
  moves with `from` and `to` changed over (the demo).

## Keys

All things are one tab stop; the buttons in the head and in a row, another try and the next period, are their own.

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
| L | everything in this cell as a list, as a press on its sum does |

## Motion

What moves up in its strip slides there, and the ground of the cell under the pointer fades in. With
`--ui-motion: 0` nothing slides.

## Agent

Each thing is `[data-load-item="<id>"]`, a button with a name that says all of it: "219 Table for the town
hall, 2.5 d, Planned, Tomasz Wrona, This week", or "180 Bench, 3 d, Not planned yet". Each cell is a `td` with `[data-load-row="<id>"]` and
`[data-load-period="<key>"]`, its text the sum: "6.5 of 5, 1.5 d over"; what is not planned lies in
`[data-load-tray]`. The way without a drag: press the thing, "Plan", then the selects `row` and `period`. Every
step of a move and its outcome are said in an assertive live region.

## Gotchas

- An `amount` of 0 is one nobody has given yet: it takes no room, and stands dashed and 1 rem wide behind the others, so that
  it can be seen and pressed. The sums do not count it, and where its amount would stand it says "no estimate yet".
- Capacity and amounts have the same unit. Nothing is converted: 1 d is not 8 h here.
- Under 40 rem of its own width there is one period at a time, with two buttons in the head. A finger moves
  things between rows there; into another period they go with the card, or with the arrow keys, which turn the page.
  It turns to where the thing went, and back when that was refused.
- Where a period has 16 rem or more its sum stands at the end of the strip and a row is one line of 37 px, and what is
  not planned stands under them on the edges of the periods; with less the sum
  stands over the strip, 58 px. The red figures say "over" then, and by how much is said to a screen reader and on the strip.
- A period does not get narrower than 9 rem: then it scrolls sideways and the names stay.
- One scale has an end. What goes beyond 2.5 times the largest capacity is pressed together behind the line, so that
  each thing can still be seen and taken; up to the line it is to scale, but for the few px a short thing takes for its
  number, and the sum is always right.
- The width of a thing says how much it is, so a small one is a small target: 20 px for half a day of five
  on a phone, 44 high. That is meant; do not stretch it. A finger that taps one under 44 px gets the list of its cell,
  where each thing has a line of its own.
- On a phone the lists of the dialog are the system's. They cannot draw what is left behind a name, so it is
  written into the name there: "Lena Aldermann, 1 d free".
- A thing of one row and one period is one thing. Work over two weeks is two of them, each with its amount.
- 60 rows by 6 periods with 1080 things: there in 190 ms, a step of a drag 0.5 ms, the next row 7 ms, the next
  period 28 ms (dev build on a busy laptop). For hundreds of rows give it a `height` and a part of them.
