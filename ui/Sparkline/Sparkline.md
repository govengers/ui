---
name: Sparkline
tier: primitive
group: Figures
line: Small line without axes that shows the course of one number
intent: [mini chart, trend in a tile, sparkline, small trend line, course of a number]
uses: [Chart]
livewire: false
status: ready
laws: [occams-razor, law-of-pragnanz]
---

# Sparkline

The course of one number as a small line without axes, with a dot on the latest value. It stands
beside a figure, usually in the slot of a `StatusTile`, and answers "up or down lately", never "how
much": a figure to read off is a `Chart`.

## When to use it

- Beside a figure, for "up or down lately", usually in a `StatusTile`.

## Use something else when

- Values that are read off: [Chart](../Chart/Chart.md).
- The change as a percentage: the `delta` of [StatusTile](../blocks/StatusTile/StatusTile.md).
- A share of a whole: [ProgressRing](../ProgressRing/ProgressRing.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Sparkline.vue` | to use it: skim; to change it: read | the behaviour |
| `ui/Chart/chart.ts`, `ui/Chart/Chart.tones.css` | when changing it | the runs between gaps and the tones it shares with Chart |
| `ui/tokens.css` | only when changing the look | `--ui-chart-1` to `-6` |

Do not load:

| Skip | Why |
|------|-----|
| `Sparkline.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


```vue
<Sparkline :values="days.map(day => day.revenue)" :label="t('tiles.revenueCourse', { value: today })" />
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `values` | `(number \| null)[]` | required | oldest first; `null` is a gap |
| `label` | `string` | required | a whole sentence with the period and the latest value, "Revenue per day over the last 30 days, €420.00 today" |
| `tone` | `1..6 \| success \| warning \| danger \| neutral` | `1` | the colour of the same thing in a Chart (D115); status tones on a Card only |
| `zero` | `boolean` | `false` | the ground is 0 instead of the lowest value |

## Agent

One `role="img"` named `label`: no tab stop, nothing inside to reach.

## Gotchas

- Without `zero` the line fills its height whatever the change is: 100 to 101 looks like 0 to 100.
  The number beside it carries the size.
- It fills its container's width, `--ui-space-8` high. Equal values draw a line through the middle,
  one value only the dot, no value renders nothing.
- The number is not in the picture alone: show it as text next to it.
- Copying it copies `ui/Chart/chart.ts` and `ui/Chart/Chart.tones.css` too.
