---
name: Dashboard
tier: page
group: Pages
line: "Start page as the sheet of the day: what was ordered, what waits for somebody, the newest orders, jobs"
intent: [home page, overview, start page, dashboard, what waits, to do list on the start page, recent activity, metrics, chart on a page, landing page after login]
uses: [Page, PageHeader, Badge, Banner, Button, Card, Chart, Dialog, EmptyState, Figure, Icon, Skeleton, Table, Toast, JobProgress, address, dates, failure, focus, format, media, now, rows, steady, agent]
livewire: true
status: ready
laws: [pareto-principle, goal-gradient-effect, serial-position-effect]
---

# Dashboard

The start page as a sheet for the day. The day is its title. One figure leads: what was ordered in the last twelve
weeks, more or less than in the twelve before, with a bar per week. Then what waits for somebody, one line each with
its number, the late ones in red, and the jobs that failed. Then the newest orders, and what runs in the background.
On a phone what waits comes first. Every number is a link to the rows it counts, and there stand exactly as many.
Everything is live.

## When to use it

- People open it to find out what they have to do now, and only then how things go.
- The records go through steps (to pay, to ship, to confirm) and somebody has to move them on.

## Use something else when

- One number matters most and is looked at over time: [FigureDashboard](../FigureDashboard/FigureDashboard.md).
- The day begins with work that is done right there, and unlike things stand beside it: [MosaicDashboard](../MosaicDashboard/MosaicDashboard.md).
- Every single thing that is late or stopped has to be seen, with its age and who has it: [WatchDashboard](../WatchDashboard/WatchDashboard.md).
- Working through records: [ListPage](../ListPage/ListPage.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Dashboard.vue`, `OrdersPlaced.vue`, `WaitingList.vue`, `actions.ts`, `messages.ts` | to use it: skim; to change it: read | the behaviour |
| the cards of `Page`, `PageHeader`, `Card`, `Figure`, `Chart`, `Table`, `JobProgress`, `EmptyState` | when their props show up here | what the composed pieces do |
| `ui/tokens.md` | only when changing the look | the tokens it reads |
| `patterns/showing-figures.md` | when swapping or adding a figure | which figure takes which piece |

Do not load:

| Skip | Why |
|------|-----|
| `Dashboard.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## What it reads

| Part | Read | Leads to |
|------|------|----------|
| Orders placed | `useLive(live.sales)`: `{ weeks, orders, total, before }`, added up by the server | `/orders?status.not=draft,cancelled&t=<from>..<to>`, for all weeks and for the bar that was pressed |
| orders to pay | `useLive(live.ordersWaiting)` | `/orders?tab=open` |
| the late ones of them, and their sum | the same | `/orders?tab=open&dueAt=..<at>`: due until `at`, when they were counted, so there are as many |
| orders to ship, drafts | `useLive(live['orders.distinct'], { field: 'status' })` | `/orders?tab=paid`, `/orders?tab=draft` |
| customers on hold | `useLiveList(live.customers, { filter, limit: 1 })`, its `total` | `/customers?tab=onHold` |
| Newest orders | `useLiveList(live.orders, { limit: 6, mode: 'cursor' })` | the order |
| failed jobs, under what waits | `useLiveList(live.jobs, { filter, limit: 5 })`: failed within 36 hours; the others are counted, and a press shows them | "Run again" of `JobProgress`: the job goes on under In the background, and a Toast says that it runs |
| In the background | five that run or wait their turn, the others with a press, and the last three that went well or were stopped | Cancel of `JobProgress`: at once for one that waits, after a question for one that runs |

The three reads of jobs are three on purpose: in one list with a limit, five exports that went well or a full queue would push a failed
import off the page. The amounts are net, as in the lists behind them, and say so.

A week here is seven days in a row and the last one ends today, so all bars hold the same number of days and a
Monday does not look like a fall. A press on a bar, or Enter in the chart, chooses its week: over the bars stand its
value and a link to its orders. The choice is in the address (`?week=2026-11-13`, any day of it), so it is still there on
the way back; the last week needs no key.

## States

| State | Shown |
|-------|-------|
| loading | the titles and the shapes of what comes, as high as that: nothing below moves when it arrives |
| a part failed | one danger Banner with one Retry for every read that failed; in its card "This could not be loaded", never "nothing" |
| nothing came | one `EmptyState` with one Retry instead of the cards |
| part of what waits not known | each line has the state of its own read: a bar while its number is on its way, the others are there and can be pressed; one that failed is left out, one that could not be read again keeps its number, and a sentence under them says that not all of this is known |
| nothing waits | the all-clear `EmptyState`; a line that is worked off goes by itself |
| before the first order | one `EmptyState` with the way to the customers instead of the figure and the newest orders; what waits already (a customer on hold, a failed import) and what runs stays |
| no jobs | the card is not there |
| stale | a warning Badge with `ui.stale` in the header; the figures stay |

## Layout

What leads and what waits stand beside each other from 64rem on, 9 to 5. On a phone, where one is under the other, what
waits stands over the figure, in the order of the page and not only for the eye. In a look whose cards carry their titles in
a margin (`--ui-card-title: beside`, neutral) they stand under each other over the whole width.

## Agent

`data-page="home.dashboard"`. `actions.ts` lists `cancelJob` and `retryJob` of the jobs; everything else is a link the
agent follows by name.

## Texts

`messages.ts` holds every string under `home.dashboard.*` in `en` and `de`, mounted with
`useI18n({ useScope: 'global', messages })`: one `t` for the page's keys and the `ui.*` keys.

## When copying

1. `node copy.mjs Dashboard` writes it to `src/pages/Dashboard/`; it takes the place of `src/pages/Home/`, which can go.
2. Swap the reads. The server adds up (`demo/src/fake/sales.ts` shows what a week is); keep a count as the `total` of a
   page of one row.
3. Say for every line of `waiting` what somebody does with it. What nobody can work off is a figure and stands in the list.
4. The list a figure leads to needs a filter that asks for the same rows; test the two numbers against each other.
5. Route: `/` in `src/router.ts` leads here and keeps `name: 'home'`, by which the frame finds it: `{ path: '/', name: 'home', component: () =>
   import('./pages/Dashboard/Dashboard.vue'), meta: { page: 'home.dashboard', title: 'Overview',
   intent: 'See what waits for somebody' } }`.

## Gotchas

- Never sum the rows of a list read in the browser: the page has a limit and the figure is wrong from the first row
  beyond it (D117).
- `sales` counts by the days of the server's time zone and in one currency. It moves on when the server runs the read
  again, with the next write after midnight.
- The title follows the clock of `useNow`; a page that is left open shows the new day.
