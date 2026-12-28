---
name: Chart
tier: primitive
group: Figures
line: Line or stacked bar chart over time, with a readout and its data table
intent: [graph, time series, counts per day, diagram, chart, line chart, bar chart, stacked bars, trend over time]
uses: [Skeleton]
livewire: false
status: ready
laws: [law-of-similarity, chunking, jakobs-law]
---

# Chart

Lines, or stacked bars, over ordered categories, usually days (D116). The plot is one tab stop: arrow
keys, the mouse or a finger read a category, and a tip shows its values. The same numbers stand
below in a table. The scale starts at 0. Which figure takes which piece: `patterns/showing-figures.md`.

## When to use it

- How something developed, or how many there were per day, week or month; up to six series.
- People read it by pointer, finger or arrow keys, and the exact numbers stand in the table.

## Use something else when

- The course beside one number: [Sparkline](../Sparkline/Sparkline.md).
- Which ones are the largest: [BarList](../BarList/BarList.md), or [Table](../Table/Table.md) for
  many.
- One share of a whole: [ProgressRing](../ProgressRing/ProgressRing.md).
- Unsure which figure fits: [Showing figures](../../patterns/showing-figures.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Chart.vue`, `chart.ts` | to use it: skim; to change it: read | the behaviour |
| `Chart.css`, `Chart.tones.css` | only when changing the look | the layout and the tones |
| the card of `Skeleton` | when changing the loading state | what the composed piece does |
| `ui/tokens.css` | only when changing the look | `--ui-chart-1` to `-6`, `--ui-chart-grid` |

Do not load:

| Skip | Why |
|------|-----|
| `Chart.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


```vue
<Card :title="t('orders.perDay')">
  <Chart
    :label="t('orders.perDay')" type="bar" whole :loading="days.loading.value"
    :categories="rows.map(row => ({ key: row.day, label: formatDate(row.day, locale) }))"
    :series="[{ key: 'orders', label: t('orders.title'), tone: 1, values: rows.map(row => row.orders) }]"
    :format="value => formatNumber(value, locale)"
  />
</Card>
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `label` | `string` | required | measure and period, "Orders per day, last 30 days": names the plot and the table; not shown, so the Card's title says it too |
| `type` | `line \| bar` | required | `line` for a course, `bar` for counts per period; several bar series stack |
| `categories` | `{ key, label, short? }[]` | required | in order; `key` is stable across pushes, `short` is the axis label |
| `series` | `{ key, label, tone, values, dashed? }[]` | required | one value per category, 0 or more; `null` is a missing value |
| `format` | `(value: number) => string` | required | the tip, the table and what a screen reader hears; use `format.ts` with the app locale |
| `tickFormat` | `(value: number) => string` | `format` | the axis, when `format` is long |
| `whole` | `boolean` | `false` | counts: no axis step below 1 |
| `height` | `string` | `12rem` | the plot's height, a CSS length; axis, legend and table come on top |
| `loading` | `boolean` | `false` | without data a Skeleton; with data the marks dim and the text stays |

`tone` is `1` to `6` or, for data that is a status, `success`, `warning`, `danger`, `neutral`.

## Slots

| Slot | Content |
|------|---------|
| `empty` | instead of `ui.chartEmpty` when no series has a value |

## Events

None. A chart is read, never clicked through: put the link beside it.

## Colour (D115)

- Take the slots in order, 1, 2, 3, never cycle, and tie a slot to the thing it shows: a filter
  that hides a series leaves the others their colours.
- A seventh series: sum the smallest into "Other", or draw two charts.
- Lines of tones 4 to 6 are dashed on their own, because 1 to 3 and 4 to 6 are each told apart by
  colour vision of every kind and pairs across the halves are not. `dashed: true` marks a forecast
  or a target, `dashed: false` draws one line of tone 4 to 6 solid.
- Status data takes the status tones and never shares a chart with 1 to 6.

## Agent

The plot is `role="slider"` named `label`; `aria-valuetext` reads "<category>: <series> <value>,
...". The exact numbers are in the table: open the `summary` "Values as a table: <label>".

## Gotchas

- It sits on a Card: `success` and `warning` marks reach 3:1 only on `--ui-surface`, and the ring
  around a dot has that colour.
- At most six series and about 90 categories (a bar is then about 2 px wide on a 360 px phone); the server
  aggregates to weeks beyond that. No second axis, no pie, no negative values (they draw as 0).
- A missing value is a gap, not 0: send `null` for a day without data, `0` for a day without orders.
- Only some categories get an axis label (at most 8, 4 under 30rem). Unordered names belong in a
  Table, where each can be read.
- The reading keeps its category by `key` when a push adds or drops days; when the category itself is
  dropped, the reading stays at that end. A `key` that is an index moves it.
- Categories run from left to right on a right-to-left page too.
- Escape ends the reading first and only then closes a dialog around the chart. A click or a tap
  holds the reading until blur or Escape.
- Screen readers on touch have no arrow keys and may not move a custom slider: the table is their path.
- New values show at once, without a draw-in.
