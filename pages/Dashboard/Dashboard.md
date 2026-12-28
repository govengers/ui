---
name: Dashboard
tier: page
group: Pages
line: Start page with key figures, orders per day, newest orders and jobs
intent: [home page, overview, kpi tiles, recent activity, dashboard, start page, metrics, chart on a page, landing page after login]
uses: [Page, PageHeader, Badge, Banner, Button, Card, Chart, EmptyState, Skeleton, Sparkline, Table, StatusTile, JobProgress, format, agent]
livewire: true
status: ready
laws: [millers-law, pareto-principle]
---

# Dashboard

The start page after login: a greeting with today's date, four live tiles (active customers,
open orders, running jobs, revenue of the last 30 days with its course), the orders per day as
bars, the five newest orders, the running jobs and a billing card that shows the forbidden state.
Everything is live; a push moves a tile without a reload. The release notes (`WhatsNew`) belong to
the shell, not to this page (D62).

## When to use it

- Several figures of equal weight that people check every morning.
- A project has one start page.

## Use something else when

- One number matters most: [FigureDashboard](../FigureDashboard/FigureDashboard.md).
- Unlike figures with one that leads: [MosaicDashboard](../MosaicDashboard/MosaicDashboard.md).
- Things that are late, stopped or waiting for somebody: [WatchDashboard](../WatchDashboard/WatchDashboard.md).
- Working through records: [ListPage](../ListPage/ListPage.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Dashboard.vue`, `actions.ts`, `messages.ts` | to use it: skim; to change it: read | the behaviour |
| the cards of `Page`, `PageHeader`, `Badge`, `Banner`, `Button`, `Card`, `Chart`, `EmptyState`, `Skeleton`, `Sparkline`, `Table`, `StatusTile`, `JobProgress`, `format` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |
| `patterns/showing-figures.md` | when swapping or adding a figure | which figure takes which piece |
| the cards of its blocks, `patterns/` guide named below, the laws in `laws` | when composing | shape, reasons, review questions |

Do not load:

| Skip | Why |
|------|-----|
| `Dashboard.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## What it reads

| Piece | Read | Notes |
|-------|------|-------|
| Greeting | `useLive(live.me)` | the signed-in user's first name; while it loads the header shows its bars, when it fails the page is called "Overview" |
| Active customers tile | `useLiveList(live.customers, { filter: status eq active, limit: 1 })` | the `total`; links to `/customers?tab=active`, the same rows |
| Open orders tile | `useLive(live.ordersWaiting)` | the server counts them and those past their due date; links to `/orders?tab=open` |
| Running jobs tile and Jobs card | `useLiveList(live.jobs, { filter: status in queued, running })` | one read for both; each row a `JobProgress` with `:job` and `variant="inline"` |
| Revenue tile and Orders per day | `useLive(live.ordersPerDay)` | one read the server aggregates: the last 30 calendar days, today included, oldest first, empty days with 0, each `{ day, orders, revenue }`; the tile adds up its `revenue` and draws it as a `Sparkline`, the `Chart` shows `orders` |
| Recent orders | `useLiveList(live.orders, { limit: 5, mode: 'cursor' })` | a plain `Table` in a Card (not `flush`: the Table draws its own frame), "All orders" to `/orders` |
| Billing | `useLive(live.billing)` | always 403 in the demo: an info Banner, no Retry |

## States

| State | Shown |
|-------|-------|
| loading | each tile its skeleton (`loading`), the Chart its Skeleton, the Table its shimmer rows, the cards a `Skeleton` |
| failure | one danger Banner under the header with one Retry that resubscribes every failed read |
| forbidden | in the card that reads it: a sentence that says who may see it; not a failure, no Retry |
| stale | a warning Badge with `ui.stale` in the header's actions; the figures stay |
| empty | `EmptyState` in the Table and in the Jobs card |

What failed says "This could not be loaded" where its number, its rows or its sentence would stand, never "No orders yet"; a failed
`ordersPerDay` leaves out the Sparkline and the chart's card.

## Props

None.

## Agent

`data-page="home.dashboard"`. `actions.ts` exports an empty list: the page only reads. The tiles
and "All orders" are links the agent follows by name.

## Messages

`messages.ts` holds every string under `home.dashboard.*` in `en` and `de`. Mounted with
`useI18n({ useScope: 'global', messages })`, the convention of every page recipe: one `t` for
the page's keys and the `ui.*` keys (`ui.retry`, `ui.stale`).

## When copying

1. `node copy.mjs Dashboard` writes it to `src/pages/Dashboard/`; it takes the place of `src/pages/Home/`, which can go.
2. Read the signed-in user from the project: a `me` read, or the session (`GET /auth/me`).
3. Swap the tiles' reads for the project's figures; keep a count as the `total` of a one-row page.
4. Point the links (`/customers`, `/orders`) at the project's routes.
5. Route: `{ path: '/', name: 'home.dashboard', component: () => import('./pages/Dashboard/Dashboard.vue'), meta: { page: 'home.dashboard', title: 'Dashboard', intent: 'See the figures of the day and what needs attention' } }`.

## Gotchas

- Never sum the rows of a list read in the browser: the page has a limit and the figure is wrong
  from the first row beyond it (D117). A project serves its own read like `ordersPerDay`; the
  days are those of the server's time zone, and `revenue` counts one currency.
- The greeting picks morning, afternoon or evening from the hour when the page mounts.
- The window of 30 days moves when the server runs the read again, on the next write after
  midnight, not at midnight itself.
