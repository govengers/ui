---
name: Sparkline
tier: primitive
group: Figures
line: The course of one number as a small line or bars, to stand beside it
intent: [mini chart, trend in a tile, sparkline, small trend line, course of a number, trend in a table cell, tiny bar chart]
uses: [Chart, Skeleton]
livewire: false
status: ready
laws: [occams-razor, law-of-pragnanz]
---

# Sparkline

The course of one number, grey, with its latest value in the look's chart colour. It stands beside a figure, in a
tile or in a table cell, and answers "up or down lately", never "how much".

## When to use it

- Beside a figure, for "up or down lately": in the slot of a `StatusTile`, or `size="sm"` in a column of a table.
- Counts or sums per day, week or month: `type="bar"`. A line between two days says there was something in between; it is
  for what is there all the time, like a balance or a rate.

## Use something else when

- Values that are read off: [Chart](../Chart/Chart.md), `size="sm"` where there is little room.
- The change as a number: the `compare` of [StatusTile](../StatusTile/StatusTile.md).
- An amount against its limit: [Meter](../Meter/Meter.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Sparkline.vue` | to use it: skim; to change it: read | the behaviour |
| `ui/Chart/chart.ts`, `ui/Chart/Chart.tones.css` | when changing it | the runs between gaps and the tones it shares with Chart |
| `ui/tokens.css` | only when changing the look | `--ui-chart-mark`, `--ui-chart-quiet`, `--ui-border-strong` |

Do not load:

| Skip | Why |
|------|-----|
| `Sparkline.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

```vue
<Sparkline type="bar" :values="days.map(day => day.revenue)" :ends="days[0] && [formatDate(days[0].day, locale), t('ui.today')]" :label="t('tiles.revenueCourse', { value: today })" />
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `values` | `(number \| null)[]` | required | oldest first; `null` is a gap |
| `label` | `string` | required | a whole sentence that says what the eye sees, the way it went and over which time: "Sales fell 41% over twelve weeks, from 12,480 to 7,340 euros". The number beside it alone is not news |
| `type` | `line \| bar` | `line` | bars stand on 0 and hang from it below; a `0` is a thin line on the ground, a small value a thicker one, a `null` is a gap |
| `size` | `sm \| md` | `md` | `md` is as wide as its container and 2rem high; `sm` is 7rem by 1.5rem, for a cell or a line of text |
| `ends` | `[string, string]` | none | the time it covers, small under its first and its last value: "1 Dec", "today". Without it only those who hear `label` know it; leave it out where the head of a column says it |
| `range` | `[number, number]` | its own values | the same scale for all rows of a column, so that their heights compare: from 0 or the lowest to the highest of all rows. What lies outside is cut at the edge; for bars 0 is always in it |
| `level` | `number` | none | an average or a target as a dashed line; say it in `label` too |
| `zero` | `boolean` | `false` | a line stands on 0, which is drawn, instead of on its lowest value |
| `tone` | `main \| 1..6 \| quiet \| success \| warning \| danger \| neutral` | grey, the latest in `--ui-chart-mark` | one tone for the whole course, when the course itself is the state |
| `loading` | `boolean` | `false` | without values it keeps the place; a course that is there stays |

## Motion

None. It is a word in a sentence: a line that draws itself on every push would be the only thing on the page that moves.

## Agent

One `role="img"` named `label`: no tab stop, nothing inside to reach.

## Gotchas

- Without `zero` or `range` a line fills its height whatever the change is: 100 to 101 looks like 0 to 100. The number
  beside it carries the size.
- Values on both sides of 0 bring the line of 0 by themselves.
- Equal values draw a line through the middle, no value nothing at all. One value is the dot at the end, and no course: leave it out until there are two.
- The number is not in the picture alone: show it as text next to it.
- Copying it copies `ui/Chart/chart.ts` and `ui/Chart/Chart.tones.css` too.
