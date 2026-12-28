---
name: Board
tier: block
group: Lists
line: Kanban board whose cards move by mouse, touch, keyboard or menu
intent: [trello board, task board, drag and drop cards, kanban board, board with columns, move card, reorder cards, work in progress limit, status columns]
uses: [Badge, Banner, Button, Icon, Menu, Skeleton, drag]
livewire: true
status: ready
laws: [jakobs-law, law-of-common-region, fittss-law, doherty-threshold]
---

# Board

A kanban board over ONE board-wide livewire list read: columns and their order are computed on
the client from a column field and a numeric rank field. Cards move by pointer (mouse and pen
anywhere on the card, a finger on the grip at once or resting on the card), by keyboard on the grip
(Space, Enter or a click lifts, arrows move, Space, Enter or a click drops, Escape cancels) and by the
card menu ("Move to <column>", up, down); the lifting is [drag](../../drag.md). A move calls the page's move mutation with the moved card as the optimistic item.
Column headers count their cards against an optional limit; empty, loading, refused, stale and
cut states are built in; on phones each column takes most of the screen and swipes sideways.

## When to use it

- Work that passes through a few states and has an order in each: tasks, deals, repairs.
- One live read fills all columns; a limit per column can be shown.

## Use something else when

- Comparing, sorting or changing many at once: [SearchTable](../SearchTable/SearchTable.md).
- The state of one record and its next steps: [WorkflowStatus](../WorkflowStatus/WorkflowStatus.md).
- Background jobs: [JobProgress](../JobProgress/JobProgress.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Board.vue`, `board.ts` | to use it: skim; to change it: read | wiring, model |
| [`drag`](../../drag.md) | to change how a card is lifted | pointer, keys, focus, the copy at the pointer |
| the cards of `Badge`, `Banner`, `Button`, `Icon`, `Menu`, `Skeleton` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |
| `@/api/runtime`, `@/api/vue` types named under "With livewire" | when wiring it | the descriptor props |

Do not load:

| Skip | Why |
|------|-----|
| `Board.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `target` | `LiveTarget<Query, ListResponse<Item>>` | required | the board-wide list read, e.g. `live.tasks`; `Item` needs an `id` |
| `filter` | `Query['filter'] \| undefined` | none | e.g. the cards of one board, an assignee, a search; a new value reloads the cards, the old ones stay until then |
| `sort` | `Query['sort'] \| undefined` | none | rank first (`['position']`) so a cut list keeps the top cards; followed like `filter` |
| `limit` | `number` | `100` | cards loaded at most, followed like `filter`; the server clamps it to the resource's MaximumLimit; more cards show "Showing n of m cards" |
| `columns` | `BoardColumn[]` | required | `{ key, label, limit? }`; `key` is the value of the column field; cards of other values are not shown |
| `columnField` | `keyof Item & string` | required | e.g. `status` |
| `rankField` | `keyof Item & string` | required | a number, e.g. `position`; ties order by id |
| `itemLabel` | `(item) => string` | required | the card's name in menus and announcements |
| `move` | `MutationTarget<Params, Body, Item>` | required | e.g. `calls.moveTask`; must answer the moved item and carry an `upserts` effect on the read's resource |
| `moveArgs` | `(item, placement) => { parameters, body }` | required | maps a `Placement` (`column`, `index`, `before`, `after`, `rank`) to the call |
| `cardActions` | `(item) => MenuItem[]` | none | more items in the card menu, under the move items |
| `label` | `string \| undefined` | none | the board's accessible name |

## Slots

| Slot | Scope | Content |
|------|-------|---------|
| `card` | `{ item, column }` | the card's body (default: `itemLabel`) |
| `column-actions` | `{ column }` | the header's end: an add button, a column menu |
| `empty` | `{ column }` | a column without cards (default `ui.noCards`) |

## Events

| Event | Payload | When |
|-------|---------|------|
| `moved` | `(item, placement)` | the move mutation answered |
| `move-error` | `(error, item)` | it was refused; the runtime already took the optimistic card back |

## With livewire

One `useLiveList(target, { filter, sort, limit })` for the whole board, grouped and ordered here.
Never subscribe per column: the runtime upserts an optimistic item into every live list of its
resource whatever their filter, so a per-column list would flash a moved card in every column.
A move runs `connection.call(move, parameters, body, { optimistic })` where the optimistic item
is the card with the new column and rank; the push replaces it. Other people's moves arrive as
pushes and re-render the columns.

The rank is the midpoint between the new neighbours, or 1024 past an end (`board.ts`
`rankBetween`). The server stores what it gets and should renumber a column when two
neighbours come closer than about 1e-6; `before` and `after` are in the placement for a server
that computes ranks itself.

## Agent

Every card menu item carries `data-action` = the move mutation's name; the menu is named
"Actions for <card>". Grips are buttons named "Move <card>" with the keyboard help as their
description. Each card is `[data-board-card="<id>"]`, each column `[data-board-column="<key>"]`.
Moves and their outcome are announced in an assertive live region. After a keyboard or menu move
or a cancel, focus is back on the moved card's grip until the move settled (its call answered);
later pushes never move focus, and a press, focus elsewhere or the card's menu opened again ends
the restore at once. A lift aims between two cards, not at a position number: a card another
user puts into the column keeps the spot the user picked (the drop lands between the same
neighbours) and leaves the lifted card's element in place. Until the user moves it, a lift sits
wherever the list has the card, so putting it back down reads as cancelled after any push. A card lifted by keyboard keeps focus
on its grip through pushes that still move it (a neighbour moved elsewhere), so another user's
move never cancels the lift.

## Gotchas

- Cards select no text (`user-select: none`), so a mouse drag never starts a selection; buttons and
  fields inside a card do not start a drag, a link does and is not followed then.
- A pointer drag hides the original card (`data-origin`) instead of unmounting it: a finger's events
  end with the element it went down on.
- The column is chosen by the pointer's place across alone: under a short column's last card is still
  that column. More than 48 px above or below the board is nowhere, and a drop there puts the card back.
- The board scrolls sideways, and the page up and down, for as long as the pointer is within 48 px of an edge.
- A keyboard lift ends when focus leaves its grip (Tab, a click elsewhere), and when a push
  removes the lifted card. While a card is lifted by keyboard no other card lifts by keyboard; a
  pointer drag takes over a lift a click or a tap on a grip began.
- Cards stay on screen while a new `filter`, `sort` or `limit` loads, and under the danger banner
  when it is refused (livewire D76: its first page never arrives); they stay movable then. Never
  across the end of the connection or a new pair: after a logout, an ended session (4401) or an account switch the board
  shows no card of the old identity, no lift and no announcement naming one. A move still in
  flight then neither announces nor emits `moved` or `move-error`.
- Two boards on one page over the same read and pair show each other's optimistic card until the
  push; give a second board a pair of its own.
- No swim lanes: for rows by team or priority, render one Board per lane with its own `filter`
  and its own pair.
- `columnField` values must be the column `key`s; a card whose value has no column is invisible.
