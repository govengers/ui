---
name: FigureDashboard
tier: page
group: Pages
line: Start page around one leading figure, without cards
intent: [headline figure, single metric, revenue page, dashboard, financial overview, editorial dashboard, start page without cards]
uses: [Page, PageHeader, Badge, Banner, BarList, Button, EmptyState, Skeleton, TrendChart, format, agent]
livewire: true
status: ready
laws: [von-restorff-effect, law-of-proximity]
---

# FigureDashboard

A start page built around one number: the headline figure with its year as a line, then two plain
columns (the largest customers, the orders waiting for payment). No cards; rules and space group.

## When to use it

- One number matters most and everything else explains it.
- A project has one of the three start pages.

## Use something else when

- Several figures of equal weight: [Dashboard](../Dashboard/Dashboard.md).
- Unlike figures with one that leads: [MosaicDashboard](../MosaicDashboard/MosaicDashboard.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `FigureDashboard.vue`, `actions.ts`, `messages.ts` | to use it: skim; to change it: read | the behaviour |
| the cards of `Page`, `PageHeader`, `Badge`, `Banner`, `BarList`, `Button`, `EmptyState`, `Skeleton`, `TrendChart`, `format` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `FigureDashboard.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## What it reads

| Piece | Read | Notes |
|-------|------|-------|
| Headline, sentence and chart | `useLive(live.ordersPerMonth)` | one read the server aggregates: `{ month: '2026-12', orders, revenue }` for the twelve whole months before this one, then this one so far; the page leaves the last one out |
| Largest customers | `useLiveList(live.customers, { sort: ['-revenue'], limit: 6 })` | each links to its record |
| Orders waiting for payment | `useLiveList(live.orders, { filter: status eq open, limit: 6, mode: 'cursor' })` | each links to `/orders/:id` |

## States

Loading: a Skeleton per block. Failure: one Banner with one Retry for every failed read. Stale: a
Badge in the header. Empty: a sentence instead of the chart, a sentence instead of the orders.

## Agent

`data-page="home.dashboard"`; `actions.ts` is empty, the page only reads.

## When copying

1. `ui-copy FigureDashboard` lands it in `src/pages/FigureDashboard/`; rename the folder to the area.
2. Rewrite the descriptor line: `@/fake/api` becomes `@/api/api`.
3. Serve the months as a read of their own, as above; point `/customers/:id` and `/orders/:id` at the project's routes.

## Gotchas

- The server adds up (D117): a sum over the rows of a list page is wrong from the first order it leaves out.
- The year ends with the last whole month: one that has just begun would look like a fall. The subtitle names the months shown.
