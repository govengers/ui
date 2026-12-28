---
name: MosaicDashboard
tier: page
group: Pages
line: Start page of unlike tiles, one of which leads
intent: [bento grid, operations overview, dashboard, mosaic, tiles of different sizes, overview, start page]
uses: [Page, PageHeader, Badge, Banner, BarList, BrandPanel, Button, Card, Chart, EmptyState, ProgressRing, Skeleton, JobProgress, StatusTile, format, agent]
livewire: true
status: ready
laws: [von-restorff-effect, law-of-common-region]
---

# MosaicDashboard

A start page of unlike tiles on one grid: a large lead in the chrome colours (a sentence and bars),
a share as a ring, a count, a ranking and the running jobs.

## When to use it

- The day is made of several kinds of figures and one of them leads.
- A project has one start page.

## Use something else when

- Several figures of equal weight: [Dashboard](../Dashboard/Dashboard.md).
- One number matters most: [FigureDashboard](../FigureDashboard/FigureDashboard.md).
- Things that are late, stopped or waiting for somebody: [WatchDashboard](../WatchDashboard/WatchDashboard.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `MosaicDashboard.vue`, `actions.ts`, `messages.ts` | to use it: skim; to change it: read | the behaviour |
| the cards of `Page`, `PageHeader`, `Badge`, `Banner`, `BarList`, `BrandPanel`, `Button`, `Card`, `Chart`, `EmptyState`, `ProgressRing`, `Skeleton`, `JobProgress`, `StatusTile`, `format` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `MosaicDashboard.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## States

Loading: a Skeleton per tile. Failure: one Banner with one Retry for every failed read, and
"This could not be loaded" in each tile it concerns, never its sentence for "nothing there". Stale: a Badge in the
header. Empty: a sentence in the tile.

## Layout

Four columns, the lead three wide and two high; two columns under 64rem, one under 48rem. Exactly
one lead: two would cancel each other out.

## Agent

`data-page="home.dashboard"`; `actions.ts` is empty, the page only reads.

## When copying

1. `node copy.mjs MosaicDashboard` writes it to `src/pages/MosaicDashboard/`; it takes the place of `src/pages/Home/` at the route `/`.
2. Write the lead's sentence for the product: a whole sentence with the number in it, not a label.

## Gotchas

- The bars come from `live.ordersPerMonth`, a read the server aggregates (D117): `{ month: '2026-12', orders, revenue }`, the running month last. The page shows the six whole months before it; one that has just begun would look like a fall.
- The lead reads the chrome tokens: only a `Chart` with `ground="chrome"` and plain text belong in it.
