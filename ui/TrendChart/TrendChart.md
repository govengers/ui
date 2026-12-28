---
name: TrendChart
tier: primitive
group: Figures
line: One series over time as a line with its area, or as bars
intent: [revenue per month, graph, chart, line chart, bar chart, sparkline, trend, time series]
uses: []
livewire: false
status: ready
laws: [selective-attention]
---

# TrendChart

One series over time as a line with its area, or as bars. No chart library: an SVG path and boxes.
Pointer, touch and arrow keys read a point; a hidden table carries every value.

## When to use it

- One measure over days or months, beside a figure that says how much it is.
- On a `BrandPanel`, with `tone="chrome"`.

## Use something else when

- Several series, axis steps or missing values: [Chart](../Chart/Chart.md).
- A small line beside a number: [Sparkline](../Sparkline/Sparkline.md).
- Names instead of periods: [BarList](../BarList/BarList.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `TrendChart.vue`, `trend.ts` | to use it: skim; to change it: read | the behaviour |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `TrendChart.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `label` | `string` | required | names the figure and its table, "Revenue per month" |
| `points` | `{ label: string; value: number }[]` | required | oldest first, evenly spaced; labels are unique |
| `format` | `(value: number) => string` | the plain number | for the reading and the table |
| `variant` | `line \| bars` | `line` | bars up to about 12 points, for counts per period |
| `tone` | `surface \| chrome` | `surface` | `chrome` on a `BrandPanel` |
| `bare` | `boolean` | `false` | no axis labels, 5rem high: the sparkline of a tile |

`trend.ts` also exports `monthly(rows, at, value, until, count, truncated)`: sums rows into whole
months. Pass `truncated` when the list has more rows than the page read (`hasMore`), so months the
page cuts off are left out instead of drawn too low.

## Agent

The plot is a named group with one tab stop; the arrow keys, Home and End move the reading, an
`<output>`. The table is there for assistive technology and for the agent.

## Gotchas

- Up to eight bars carry their value and their period; a line and longer bars name the first and last period only.
- The axis starts at 0 and has no upper label: the figure next to the chart says how much. Negative values are drawn at the baseline; a series with losses needs another piece.
- One series only. Two measures are two charts, never two axes.
- The mark is `--ui-chart` (3:1 on surface and page ground, measured). The height is 14rem; set `height` on it from the page.
