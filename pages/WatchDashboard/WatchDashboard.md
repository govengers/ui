---
name: WatchDashboard
tier: page
group: Pages
line: Start page of what has stopped, is late or waits, and the last day
intent: [watch list, monitoring, on call, exceptions, incidents, overdue list, control room, triage, operations dashboard, what needs attention, to-do overview]
uses: [Page, PageHeader, Badge, Button, Card, EmptyState, Icon, ItemList, Menu, SegmentedControl, Skeleton, Table, Tooltip, address, agent, dates, failure, format, media, now, steady, submit, Toast, undo]
livewire: true
status: ready
laws: [von-restorff-effect, serial-position-effect, zeigarnik-effect]
---

# WatchDashboard

A start page for people who keep something running. It shows what has stopped, what is late and what
waits for one of us, from every kind of record in one list. What stands still comes first, then what one of us can finish, last the payments that wait for somebody else; in each group the longest wait first, why it is so, whose it is,
and the step that settles it at the end of its row. Under it the last 24 hours on one line of time.
No headline figure, no chart: the title counts what is left to do.

## When to use it

- People come to act on what went wrong or got stuck, several times a day.
- A project has one start page.

## Use something else when

- Figures of equal weight that people read every morning: [Dashboard](../Dashboard/Dashboard.md).
- One number matters most: [FigureDashboard](../FigureDashboard/FigureDashboard.md).
- One kind of work that is done right there, and unlike things beside it: [MosaicDashboard](../MosaicDashboard/MosaicDashboard.md).
- Records of one kind, with search and filters: [ListPage](../ListPage/ListPage.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `WatchDashboard.vue`, `needs.ts`, `actions.ts`, `messages.ts` | to use it: skim; to change it: read | the list, the steps, the words |
| `NeedOwner.vue`, `NeedStep.vue`, `rows.ts` | to change them | whose it is, the button at the end of a row, where the focus goes on when rows change; both arrangements have them |
| `WatchPanes.vue` | only for `arrange="panes"` | the two panes |
| `DayStrip.vue`, `day.ts` | to change the strip | the lanes and the keys; the places on the line |
| the cards of `Table`, `PageHeader`, `SegmentedControl`, `undo` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `WatchDashboard.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `arrange` | `list \| panes` | `list` | `list`: one [Table](../../ui/Table/Table.md), columns compared from row to row, a long reason on a second line. The number of the order stands behind its name at every width, and so does the amount in its row: a payment is matched by both, so the amount is with VAT, as it is transferred, and its column says so, without columns the line under the title. The owner stays at every width, on a tablet under the name. `panes`: two [ItemLists](../../ui/ItemList/ItemList.md) side by side, what has stopped or is late and what waits, every reason written out; from 68rem each scrolls for itself. For looks whose blocks touch (`slate`) |

## What it reads

| Piece | Read | Notes |
|-------|------|-------|
| Title and list | `useLive(live.needs, () => ({ owner: 'me', limit: 25 }))`, without `owner` for everyone | the server gathers, sorts and counts: `{ late, stopped, waiting, items }`, the first `limit` of each group; the counts are those of all |
| One row | `Need` | `{ id, group, act, record, number, name, note, since, owner, amount, route, lasting }`; `act` says which step settles it. `amount` is with VAT: it is what stands on the bank statement of who marks it paid |
| Strip | `useLive(live.lastDay)` | `DayEvent[]`: `{ id, kind, at, name, number, amount, route }` since this time yesterday |
| "You" | `useLive(live.me)` | the signed-in user's id; what waits for the reader is as strong as the name of the row, the names of the others are plain; what nobody has carries the Badge |

## The steps

| `act` | Call | Afterwards |
|-------|------|-----------|
| `pay` | `payOrders` | the order is no longer late and waits to be shipped: its row moves up, the focus goes on to the row that followed it |
| `ship`, `confirm` | `shipOrders`, `confirmOrder` | the row leaves |
| `retry` | `retryJob` | the row leaves; the only step without Undo. For a job whose failure is `lasting` the row says that it will stop there again until its cause is gone |
| `answer` | none | "Open" leads to the record the question is about: what one does there settles it |

The row that comes to where another one was, or gets the focus of one that left, takes no press for half a second: a second Enter is not for the next customer. Each button says in its name what it is about ("Mark as paid, SO-10532, Hostel Gleis 4"). The first three go through [undo](../../ui/undo.md) and answer to Ctrl or Cmd and Z. Without a `provideUndo()` in
the application the page brings a history of its own.

## States

| State | Shown |
|-------|-------|
| loading | bars for the title, rows of the Table, a bar in every lane. After a change of the switch the rows of before stay, marked as busy, until the others are there; so does the title |
| failure | the list or the strip says it in its own place, with a Retry; when neither came there is one for both. Rows that could not be read again stay, and beside them stands that they may be from before. The title then counts nothing |
| stale | a Badge in the header, the rows stay. Where there are none, nobody says that nothing is late: "Not up to date", the title counts nothing, and neither does the strip |
| empty | "Nothing is late, nothing has stopped"; the strip says since when nothing came in. A pane that is empty beside a full one stays, with a line of its own, so nothing jumps |
| many | 25 rows of a group, its real count in the head, and a Button for the next 25; the focus goes to the first of them, unless one has gone on to something else. A mark of the strip fetches its row if that is not there yet |

## Address

`?whose=mine` opens it with what waits for the reader: a link for the morning.

## Keys

| Keys | What |
|------|------|
| `Tab` | the switch, the list or each pane (one stop), the strip (one stop) |
| `ArrowUp`, `ArrowDown`, `ArrowRight`, `ArrowLeft`, `Enter` | in the list, as in [Table](../../ui/Table/Table.md); in a pane as in [ItemList](../../ui/ItemList/ItemList.md) |
| `ArrowLeft`, `ArrowRight`, `Home`, `End` | in the strip: earlier, later, the first, the last |
| `ArrowUp`, `ArrowDown` | in the strip: the nearest mark in the next lane |
| `Enter` | in the strip: to the record. The focus stays with its event when others come beside it; on marks too close to be hit one by one, a [Menu](../../ui/Menu/Menu.md) of them |

## Agent

`data-page="home.dashboard"`. `actions.ts` declares `payOrders`, `shipOrders`, `confirmOrder` and `retryJob`; the
button of each row carries the same name as `data-action`, the row its need as `data-key` ("order:ord-0612"), in a pane as `data-row`.

## When copying

1. `node copy.mjs WatchDashboard` writes it to `src/pages/WatchDashboard/`; it takes the place of `src/pages/Home/`, which can go.
2. Serve `needs` and `lastDay` as reads of your own: decide what counts as late, stopped and waiting, and name for each the one step
   that settles it. Types: `Need`, `Needs`, `DayEvent` in `demo/src/fake/data.ts`.
3. In `needs.ts` the calls behind the steps, in `messages.ts` the words of the groups, the reasons, the steps and the lanes.
4. In `WatchDashboard.vue` what `whyOf` says for the normal case, and how many rows a group begins with (`each`).
5. The hours in which people work: `:hours="[7, 16]"` on `DayStrip`.
6. Route: `/` in `src/router.ts` leads here and keeps `name: 'home'`, by which the frame finds it: `{ path: '/', name: 'home', component: () =>
   import('./pages/WatchDashboard/WatchDashboard.vue'), meta: { page: 'home.dashboard', title: 'Overview',
   intent: 'See what waits for somebody' } }`.

## Gotchas

- Only what somebody can settle belongs on it. A warning nobody acts on makes people stop reading the list.
- Give every need an owner. "Nobody" is the one mark in that column, because that is how things get lost.
- The strip draws one mark per event, and those closer than a finger or a pointer can tell apart are one button. Past about 200 a day let the server count per hour and take a
  [Chart](../../ui/Chart/Chart.md).
- On wide screens the strip stays at the lower edge, on the ground a look gives it (`--ui-strip`), and sets
  `--ui-toast-lift` and the `scroll-padding` of the page, so that neither a toast nor the row with the focus is under it; with
  other lanes the two heights in `DayStrip.vue` change, too. Under 48rem it is the last section of the page.
- Under a day the wait is in full hours, from then on in days of the calendar: the number fits the date beside it and
  the "days late" of the lists. Count them the same way in yours.
