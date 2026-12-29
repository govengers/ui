---
name: Board
tier: block
group: Lists
line: Kanban board whose cards move by mouse, finger, keys or menu
intent: [trello board, task board, drag and drop cards, kanban board, board with columns, move card, reorder cards, work in progress limit, status columns]
uses: [Avatar, Badge, Banner, Button, changed, drag, EmptyState, Field, fit, focus, Icon, Menu, Skeleton, submit, tempo, Textarea, Toast, Tooltip, undo, failure]
livewire: true
status: ready
laws: [jakobs-law, law-of-common-region, fittss-law, doherty-threshold]
---

# Board

Work that passes through a few states, one column each, with an order inside every column. A card that is
put down stands there at once; the others make room, a card somebody else moved travels to its new
column in front of your eyes, and one the server refuses flies back and the screen says why. On a phone one
column fills the screen, the next one looks in at the edge, and a row of names leads to the others.

It reads ONE live list for the whole board and works out columns and order from two fields of the item.

## When to use it

- Repairs, tasks, deals, applications: three to seven states, and people who push things along.
- The order in a column means something, for example what comes next.

## Use something else when

- Comparing, sorting or changing many at once: [SearchTable](../SearchTable/SearchTable.md).
- The state of one record and its next step: [WorkflowStatus](../WorkflowStatus/WorkflowStatus.md).
- One list whose order changes, or things dropped on folders: [drag](../../drag.md) alone.
- Background jobs: [JobProgress](../JobProgress/JobProgress.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `board.ts` | always | the types, and what a `Placement` holds |
| `Board.vue`, `context.ts` | to change it | the read, the lift, the keys, what columns and cards get |
| `BoardColumn.vue`, `column.css`, `BoardCard.vue`, `card.css`, `BoardNew.vue`, `BoardJump.vue` | to change the look of a part | column, card, the field for a new card, the names above it on a phone |
| `moves.ts`, `travel.ts`, `newcards.ts` | to change what a move says, how it is seen, or what stands there for a new card | server, history and toast; the ways the cards go; places for cards on their way |
| [`drag`](../../drag.md) | to change how a card is lifted | pointer, finger, keys, focus, the copy at the pointer |

Do not load:

| Skip | Why |
|------|-----|
| `Board.demo.vue`, `workshop.ts`, `*.test.ts` | the demo, its bicycle workshop and the tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `target` | `LiveTarget<Query, ListResponse<Item>>` | required | the read for the whole board, e.g. `live.repairs`; `Item` needs an `id` |
| `filter`, `sort` | the read's | - | a new value loads anew, the cards stay until then. Rank first in `sort`, so that a cut list keeps the top cards. A filter without a match is an empty board, too: the page says which of the two it is in the slot `none` |
| `limit` | `number` | `100` | so many cards are loaded. When there are more, the board says "Showing 100 of 240 cards" and brings as many again with a press. Counts, sums and limits are of the loaded ones: a count says "4+" then, and the menu has no "Move to the bottom", for nobody knows where that is. A card put behind the last loaded one stands right after it, before all that are not loaded |
| `columns` | `BoardColumn[]` | required | `{ key, label, limit?, hidden?, cap?, create? }`. `key` is the value of the column field. `limit` is a warning, nothing is refused. `hidden`: with a `filter`, so many cards of the column it leaves out; they count against the limit, so that a full column looks full (at its limit the count has a ground, above it that of a warning), and `sum` can say how many are shown. `cap`: so many cards are drawn, the rest stand behind "Show 16 more". `create: false`: no plus, where nothing begins |
| `columnField` | `keyof Item & string` | required | e.g. `stage` |
| `rankField` | `keyof Item & string` | - | a number, e.g. `rank`; ties go by id. Leave it out where the order is not for people to change (by day, by priority): the cards stand in the order of `sort`, and only their column can be changed |
| `itemLabel` | `(item) => string` | required | the title of a card. In menus and in what is said its `id` from `cardFacts` stands behind it, so that two of one name are told apart |
| `cardFacts` | `(item) => CardFacts` | - | `{ id?, note?, facts?, person? }` below the title: a number, one line about what holds it up, at most three short facts, who has it. A fact is a string or `{ text, icon?, tone? }`; one with a tone comes first and larger |
| `cardTo` | `(item) => RouteLocationRaw \| undefined` | - | makes the whole card a link |
| `current` | `string` | - | the id of the card that is open beside the board. The board shows its column and the card itself when it comes with the page or another one is opened; a folded column is open for it until somebody folds it, and `folded` stays as it was |
| `move` | `MutationTarget<Params, Body, Item>` | required | answers the moved item and upserts into the read's resource |
| `moveArgs` | `(item, placement) => { parameters, body }` | required | `placement` is `{ column, index, before, after, rank }`; without a `rankField` only `column` says something |
| `takeBack` | `(answer) => Promise<unknown>` | - | the server's own way back, by what it answered to the move: for a move that changes more than column and rank (the day it was begun, who was asked to look). Without it Undo moves the card to where it was |
| `bars` | `(item, column) => string \| undefined` | - | why a card cannot go into a column, in words, where the page knows it before the server says so. Held over it the column says the reason and takes nothing, the menu has the entry disabled with the reason, the keys leave the card where it is. The server still checks |
| `hideStale` | `boolean` | `false` | drops "Connection lost, showing the last known data", for an application whose `ConnectionBanner` says it |
| `moveError` | `(failure, item) => string \| undefined` | - | why a move was refused, in the words of the application; else the general ones |
| `create` | `(title, placement) => Promise<unknown>` | - | gives every column a plus, but not one with `create: false`. The card stands there from Enter on, with a ring until this answers. Rejects when it was refused: the text comes back into the field with the reason, or, when the next one is being written there, the card stays with the reason, Edit, Discard, and Retry where the same may go through a moment later |
| `createLabel` | `string` | "New card" | "New repair" |
| `sum` | `(items, column) => string` | - | a sum in the header: "12.5 h". Of the loaded cards: add a "+" where some have no figure. In a narrow column it has a line of its own |
| `cardActions` | `(item) => MenuEntry[]` | - | under the moves in the menu of a card |
| `label` | `string` | - | the name of the board |
| `v-model:folded` | `string[]` | `[]` | the keys of the folded columns; keep it where the person's settings live. On a phone nothing is folded, and nothing there changes it |

```vue
<Board
  v-model:folded="settings.folded"
  :target="live.repairs" :sort="['rank']" column-field="stage" rank-field="rank" label="Repairs"
  :columns="[{ key: 'in', label: 'Brought in' }, { key: 'stand', label: 'On the stand', limit: 3 }, { key: 'done', label: 'Collected', cap: 10 }]"
  :item-label="(repair) => repair.bike"
  :card-facts="(repair) => ({ id: repair.number, facts: [repair.hours === null ? undefined : hours(repair.hours)], person: repair.mechanic ?? undefined })"
  :card-to="({ id }) => ({ query: { repair: id } })" :current="openId"
  :move="calls.moveRepair" :move-args="({ id }, { column, rank }) => ({ parameters: { id }, body: { stage: column as Stage, rank } })"
  :create="(title, { column, rank }) => connection.call(calls.createRepair, {}, { bike: title, stage: column as Stage, rank })" create-label="New repair"
/>
```

`connection` is `useLiveConnection()`. `column` is a string: where the API has an enum of its stages, `as Stage` says that it is one of them.

`--ui-board-h` (80dvh) is how high the columns get before they scroll inside themselves. `none` in a flex column of a
given height, such as a `Page` with `width="fill"`: then they take all that is left, also with few cards, so that a card can be dropped anywhere below the last one.
`--ui-board-column` (13.5rem) is the least width of a column before the board scrolls sideways: five have room in a window of 1280 px in every look.

## Events

| Event | Payload | When |
|-------|---------|------|
| `moved` | `(item, placement)` | the server took the move |
| `move-error` | `(error, item)` | it did not; the card is back and the toast is up |

## Slots

| Slot | Scope | Content |
|------|-------|---------|
| `card` | `{ item, column }` | in place of title and facts. With `cardTo` the card is still one link; a control in it needs `position: relative` to lie above it |
| `column-actions` | `{ column }` | the end of a column's header |
| `empty` | `{ column }` | a column without a card (default "No cards") |
| `none` | `{ create }` | in place of the columns while the whole board has no card: an [EmptyState](../../EmptyState/EmptyState.md). `create()` opens the field for a new card in the first column, also when that one is folded; without the prop `create` it is `undefined`. When the board has a `filter` of the person, offer to clear it instead |

## Keys

| Key | What it does |
|-----|--------------|
| Tab | from column to column: the name, the plus, one card, its handle and its menu; back to the card one was on |
| Arrows, Home, End | from card to card, sideways at the same height |
| Enter | on the title opens the card, on the handle lifts it. A card without a link has the handle alone |
| Space | lifts it from both; then arrows, Home and End carry it, Space or Enter puts it down, Escape puts it back |
| Ctrl/Cmd+Z | takes the move back, where the application calls `provideUndo` ([undo](../../undo.md)); the focus stays with the card. Neither that nor doing it again when somebody else moved it on since: that would undo theirs. A card that is not on the board just now (a filter) counts as moved, for nobody can say |
| Enter, Escape in the field for a new card | makes it and is free for the next one; closes it, and what was written is there when it is opened again |
| Enter on a name above the columns | goes to that column, and the focus with it |

By hand: the whole card is the handle. A finger rests on it for 400 ms, so that scrolling never lifts;
held at the edge the board scrolls on; a card can be dropped on a folded column and on a name above
the columns. Carried with the keys a folded column opens while the card is in it, and stays open only when it is put down there. Everything is also in the menu of the card, which the right button and the menu key open on
the card itself.

## Motion

| What | How |
|------|-----|
| the others make room and close up | `ui-list-move` |
| a column folded or opened | every column goes to its new place as a whole, with its cards, in `--ui-duration`; one that gets wider shows its end on the way |
| a column folded or opened because the board got more or less room | the same, from where the columns were seen last; the cards have their new width at once |
| a new card | `ui-list-enter`; one's own fades in where it was written, with the room of the number it will get when `cardFacts` gives the others an `id`, and the one from the server takes its place without moving again |
| a card that changes its column without a hand: menu, undo, somebody else | flies over in `--ui-duration-slow`, above everything; to a place scrolled out of sight it fades on the way |
| a card dropped on a column that is cut at the edge | the board goes on until that column is in sight; on a phone it stands at the start then |
| refused | turns round where it is and flies back |
| carried by keys | stands at each place at once |
| reduced motion | everything stands at once; a card in a new column is tinted for a moment |

More than 50 cards that would slide at once, or a new set of cards after a filter: no movement.

## Agent

The link of a card is described by what else stands on the card: its note, its number, its facts and who has it.
The board is a `region` with its name, every column a heading and a list, every card a list item with
`data-board-card="<id>"` in `data-board-column="<key>"`. The items of a card's menu carry `data-action`, the name of the
move call, and are the way to move one without dragging; they are made when the pointer or the focus comes
to the card. The Button for a new card is `data-action="create"`. Moves and what became of them are said aloud.

## Gotchas

- The page needs one `<Toast />`; a refused move is said there. Without `provideUndo` there is no Undo, everything else works.
- One read for the board, never one per column: the runtime puts an optimistic item into every live list of
  its resource, so a read per column would show the moved card in all of them for a moment. Two boards over the
  same read and connection show each other's optimistic card for the same reason.
- The rank is the middle between the neighbours, or 1024 past an end. Let the server renumber a column
  when two ranks come closer than about 1e-6; `before` and `after` are there for a server that ranks by itself.
- "Move to" in the menu puts a card on top of the other column, where it is in sight; without a `rankField` it stands where the order of the list has it.
- A lift aims between two cards, not at a number: a card somebody else puts into the column changes nothing
  about where yours lands. A lift not moved yet stays where the list has the card. Taken to another column by somebody else while it is carried,
  the card falls out of the hand, and a toast says where it is.
- "Connection lost" and a failed read of a board with cards are said at its lower edge, over the columns: no card moves for it.
- The handle and the menu of a card come on its upper edge, in the gap above it, and cover no word. With a finger the menu always stands in the
  corner; the first lines of a card slot end before it. On a screen that takes a mouse and a finger they always show.
- Under the last card of a short column is still that column. More than 48 px beside the board, on any side, is
  nowhere, and a drop there puts the card back.
- A title with a link is cut after three lines, for the rest is said where it leads; one without a link says all of it.
- A card whose field names none of the `columns` is not shown. Its text cannot be selected.
- After a logout or an account switch no card, no lift and no word of the old identity stays, nor what was written for a new card, and its moves can
  no longer be taken back. The history is the application's: it calls `clear()` ([undo](../../undo.md)) there, too.
- What is written for a new card belongs to the board on the screen. Where one place shows another board after the other, give each its `:key`.
- Measured with 200 cards on the built site: 60 frames per second while one is dragged across, no task over 50 ms; with a CPU four times slower 95 percent
  of the frames still come in time, and picking up takes 140 ms. A `card` slot is drawn anew at every step, so keep it light.
- No lanes across: for rows by team, one Board per team with its own `filter` and its own connection.
