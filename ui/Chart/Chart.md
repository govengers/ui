---
name: Chart
tier: primitive
group: Figures
line: Lines, areas, steps or bars over time, above and below zero, with a reading and a table
intent: [graph, time series, counts per day, diagram, line chart, bar chart, stacked bars, area chart, step chart, trend over time, forecast, burndown, cash flow, balance]
uses: [Button, Disclosure, focus, Skeleton, tempo]
livewire: false
status: ready
laws: [law-of-similarity, chunking, jakobs-law]
---

# Chart

Lines, areas, steps or bars over ordered categories, usually days or months. What is read stands above the plot
and never over the marks: the latest category at rest, any other under the pointer, a finger or the arrow keys. The
same numbers stand below in a table. 0 is on the scale, but for lines with `fit`, and values below it hang from its line.

## When to use it

- How something developed, or how many there were per day, week or month; up to six series.
- Something is held against something else: the year before, a plan, a limit, what stands without a draft.
- One wide chart leads a page with its total: `size="figure"`.

## Use something else when

- The course beside one number, to see and not to read: [Sparkline](../Sparkline/Sparkline.md).
- Which ones are the largest, or categories without an order: [BarList](../BarList/BarList.md), or
  [Table](../Table/Table.md) for many.
- One share of a whole: [ProgressRing](../ProgressRing/ProgressRing.md).
- Unsure which figure fits: [Showing figures](../../patterns/showing-figures.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `chart.ts` | to use it: skim | the types of a series, a category and a mark |
| `Chart.vue`, `ChartReading.vue`, `ChartMarks.vue`, `ChartTable.vue` | to change it: read | the scale and the layout, what is read above the plot, what is drawn, the table |
| `reading.ts`, `glide.ts` | to change how it is read or how it moves: read | pointer and keys; from old numbers to new ones |
| `Chart.css`, `ChartMarks.css`, `Chart.key.css`, `Chart.tones.css` | only when changing the look | the layout, the marks, a mark in small beside its name, the tones |
| `ui/tokens.md` | only when changing the look | `--ui-chart`, `--ui-chart-mark`, `--ui-chart-quiet`, `--ui-chart-1` to `-6`, `--ui-chart-grid` |

Do not load:

| Skip | Why |
|------|-----|
| `Chart.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

```vue
<Card :title="t('orders.perDay')">
  <Chart
    :label="t('orders.perDay')" type="bar" whole :loading="days.loading.value"
    :categories="rows.map(row => ({ key: row.day, label: formatDate(row.day, locale), short: formatDateTime(row.day, locale, { day: 'numeric', month: 'short' }) }))"
    :series="[{ key: 'orders', label: t('orders.title'), values: rows.map(row => row.orders) }]"
    :format="value => formatNumber(value, locale)"
  />
</Card>
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `label` | `string` | required | measure and period, "Orders per day, last 30 days": names the plot and the table; not shown, so the Card's title says it too |
| `type` | `line \| area \| step \| bar` | required | `line` for a course, `area` for one that leads, `step` for what holds until it changes (a balance, a limit), `bar` for counts per period |
| `categories` | `{ key, label, short? }[]` | required | in order; `key` is stable across pushes, `short` is the axis label |
| `series` | `ChartSeries[]` | required | below |
| `format` | `(value: number) => string` | required | the reading, the table and what a screen reader hears; use `format.ts` with the app locale |
| `tickFormat` | `(value: number, top: boolean) => string` | `format` | the axis, or what stands over the bars with `values`, when `format` is long: the table and the ear still get the whole number; `top` is true for the highest line of the axis, so a unit can stand once |
| `size` | `sm \| md \| figure` | `md` | the plot is 6.5rem, 12rem, or 12 to 20rem by its width with the reading in the size of a headline |
| `height` | `string` | by `size` | the plot's height, a CSS length; reading, axis and table come on top |
| `rest` | `{ label, value }` | none | what stands above the plot while nobody reads, the answer of the chart: the total of the period, or "-€4,117, on 31 December" |
| `marks` | `({ at, label } \| { value, label })[]` | none | "Today" at the key of a category, whose name then stands on the axis before all others (of two that would touch, the first in `marks`); "Minimum" at a value, which the scale then includes |
| `gap` | `{ at, from, to, label }` | none | what is missing between two series at a category, "16 days stay open": `from` and `to` are their keys. It glides with them and goes when both are the same |
| `highlight` | `string` | none | the key of the one category that counts: it has `--ui-chart-mark` and its name on the axis at every width, the other bars turn grey |
| `picked` | `string \| null` | none | `v-model:picked`: a press or Enter chooses a category, `null` for none yet; the reading rests on it, the other bars turn grey, and among lines its place stays marked |
| `grouped` | `boolean` | `false` | bars of several series side by side; without it they stack and the reading adds a total, "Incomplete" where one of them is missing (before its first number a series has not begun and is not); the stack is open at the top there, with a dashed edge. No total where a series is drawn as a line and is not the `compare` one: leave `values` off then |
| `values` | `boolean` | `false` | bars: each says its value and the axis goes; up to about twelve. Where one of them does not fit, only the highest, the lowest below zero and the last do |
| `whole` | `boolean` | `false` | counts: no axis step below 1 |
| `fit` | `boolean` | `false` | lines: the scale runs from the lowest to the highest value instead of from 0, for a price or a temperature |
| `by` | `string` | `ui.chartCategory` | the kind of category, "Day": the head of the table's first column |
| `ground` | `surface \| chrome` | `surface` | `chrome` on a `BrandPanel`: one series, in that ground's ink |
| `loading` | `boolean` | `false` | without data a placeholder of the same height; with data the marks lose their colour, not their strength, after `--ui-loading-delay`; together with `error` Retry is busy |
| `error` | `string` | none | a sentence for a person, with Retry; numbers that are there stay. When Retry goes, the focus goes to the plot |

A `ChartSeries`:

| Field | Type | Notes |
|-------|------|-------|
| `key`, `label` | `string` | the key is stable: its marks glide to their new value |
| `values` | `(number \| null)[]` | one per category, below zero too; `null` between two values is missing and said, before the first and after the last there is nothing to say. A `dashed` one that begins with the last value of another, or on a line of its own `tone`, goes on from it and is silent there |
| `tone` | `1..6`, `main`, `quiet`, `success`, `warning`, `danger`, `neutral` | left out: `main` for the only series, else 1 to 6 in order |
| `draw` | `line \| area \| step \| bar` | when it differs from `type`: a line over bars, the plan as steps |
| `dashed` | `boolean` | lines: a forecast, a plan |
| `compare` | `line \| outline` | what the others are held against, in grey: the year before as a thin line, and one series then says how far it is from it, "May 2026, +€11,370 against 2025"; as it stands without the draft, as the outline of the bars that would change. Give it from the start, with `values: []` while there is no draft: nothing is said of it then, and its name has its room, so the plot stays where it is when it comes |
| `below` | a tone | for what lies under zero, when that is a state: `danger` for a shortage; its name has it too while the value is below |

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:picked` | `string` | a category was chosen by a press, Enter, Space or its button in the table; only with `picked` |
| `retry` | none | Retry beside `error` was pressed |

## Slots

| Slot | Content |
|------|---------|
| `empty` | instead of `ui.chartEmpty` when no series has a value |
| `reading` | `{ category }`, the one that is read, after its value: a link to the rows behind it. A click on the plot then holds its category, so the way to the link reads no other one, and the focus may go to it. While `rest` stands there it is not seen, and keeps its room |
| `under` | `{ across }`, under the axis and exactly as wide as the plot: what lasts from one category to another, a bar for each order from its promised day to the day it ships. `across(index)` is where a category stands, in percent |

## Keys

| Keys | Do |
|------|----|
| Left, Right, Up, Down | one category back or on |
| Page Up, Page Down | a tenth of them, two at least |
| Home, End | the first, the last |
| Enter, Space | choose the category, with `picked` |
| Escape | ends the reading and goes back to where it rests; only then closes a dialog around the chart |
| Shift Tab | from the plot to the link in `reading`, which stays with the category that is read |

## Five and six lines

They are too many to tell apart at a glance, so their names above the plot are buttons: the one that is pressed is
followed in its colour over the thin grey of the others, and a second press ends it. The pointer near a name shows the same for as long as it is
there. Nothing has to be set for it. Up to four lines have their name at their end and need none of it.

## Colour (D115)

- One series needs no `tone`: it takes the look's own `--ui-chart`. Several take 1, 2, 3 in order, never cycled. Give
  the tone where a filter can hide a series, so that the others keep theirs.
- A seventh series: sum the smallest into "Other", or draw two charts.
- Lines of tones 4 to 6 are dashed on their own, because 1 to 3 and 4 to 6 are each told apart by colour vision of
  every kind and pairs across the halves are not.
- Status data takes the status tones and never shares a chart with 1 to 6.

## Motion

Nothing on the first paint. New numbers glide from the old ones in `--ui-duration-slow`, bars, lines, dots and names in
step; a window of days that goes on slides by a day; other categories (another month) fade in. The reading, the cursor and
the axis change at once. With reduced motion all of it does.

## Agent

Over the plot lies one `<input type="range">` named `label`; `aria-valuetext` reads "<category>: <series> <value>, ...,
<mark>", and its description the lines it is held against, "Reserve €5,000". It belongs to no form. The exact numbers are in the table: open the `summary` "Values as a table: <label>". Five or more names are buttons with
`aria-pressed`: the series that is followed. With `picked` each category there is a button
with `aria-pressed`. Retry is `data-action="retry"`, named "Retry: <label>".

## Gotchas

- It sits on a Card: `success` and `warning` marks reach 3:1 only on `--ui-surface`, and the ring around a dot has that
  colour. On a `BrandPanel` set `ground="chrome"`.
- At most six series and about 90 categories (a bar is then about 2 px wide on a 360 px phone); the server aggregates to
  weeks beyond that. No second axis and no pie: two measures are two charts.
- A missing value is a gap, not 0: send `null` for a day without data, `0` for a day without orders.
- At rest it reads the last category the first series knows, so put what is measured first and the plan after it.
- Up to four lines carry their name at their end from 30rem on. The values are all in one place, above the plot: beside the
  end of a line the value of another day would be read as its last one.
- With `picked` a tap chooses, and a finger that slides over the plot only reads.
- Categories run from left to right on a right-to-left page too. Unordered names belong in a BarList.
- Copying it copies `chart.ts`, `glide.ts`, `reading.ts`, `ui/focus.ts`, three more components and four stylesheets.
