---
name: MosaicDashboard
tier: page
intent: [dashboard, bento grid, mosaic, tiles of different sizes, overview, start page, operations overview]
uses: [Page, PageHeader, Badge, Banner, BarList, BrandPanel, Button, Card, EmptyState, ProgressRing, Skeleton, TrendChart, JobProgress, StatusTile, format]
livewire: true
status: ready
laws: [von-restorff-effect, law-of-common-region]
---

# MosaicDashboard

A start page of unlike tiles on one grid: a large lead in the chrome colours (a sentence and bars),
a share as a ring, a count, a ranking and the running jobs.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `MosaicDashboard.vue`, `actions.ts`, `messages.ts` | to use it: skim; to change it: read | the behaviour |
| the cards of `Page`, `PageHeader`, `Badge`, `Banner`, `BarList`, `BrandPanel`, `Button`, `Card`, `EmptyState`, `ProgressRing`, `Skeleton`, `TrendChart`, `JobProgress`, `StatusTile`, `format` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `MosaicDashboard.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## When this one

The day is made of several kinds of figures and one of them leads. Equal figures are a `Dashboard`;
one number is a `FigureDashboard`. A project has one of the three.

## States

Loading: a Skeleton per tile. Failure: one Banner with one Retry for every failed read. Stale: a
Badge in the header. Empty: a sentence in the tile.

## Layout

Four columns, the lead three wide and two high; two columns under 64rem, one under 48rem. Exactly
one lead: two would cancel each other out.

## Agent

`data-page="home.dashboard"`; `actions.ts` is empty, the page only reads.

## When copying

1. `ui-copy MosaicDashboard` lands it in `src/pages/MosaicDashboard/`; rename the folder to the area.
2. Rewrite the descriptor line: `@/fake/api` becomes `@/api/api`.
3. Write the lead's sentence for the product: a whole sentence with the number in it, not a label.

## Gotchas

- The bars count at most one page of 100 orders; months the page cuts off are left out.
- The lead reads the chrome tokens: only a `TrendChart` with `tone="chrome"` and plain text belong in it.
