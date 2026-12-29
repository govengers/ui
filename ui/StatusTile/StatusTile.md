---
name: StatusTile
tier: primitive
group: Figures
line: A key figure on a card, a word when something is wrong, a link to its list
intent: [kpi, stat card, metric, delta, status tile, dashboard tile, number card, trend, key figure, scorecard, target]
uses: [Badge, Button, Card, Figure, Icon, focus]
livewire: false
status: ready
laws: [selective-attention, von-restorff-effect]
---

# StatusTile

A [Figure](../Figure/Figure.md) on a card of its own: the number with its name, what it is compared with, a word for
its state when it has one, and room below for its course. With `to` the whole tile leads to the list behind the
number.

## When to use it

- A handful of numbers people check every day: open orders, answers within the hour, money that is owed.
- One of them leads (`size="lg"`, two rows high) and the others explain it.

## Use something else when

- The numbers belong together and lead nowhere: several [Figure](../Figure/Figure.md)s on one
  [Card](../Card/Card.md), divided by space and not by boxes.
- How it developed is the point: [Chart](../Chart/Chart.md).
- One number leads the whole page: [FigureDashboard](../../pages/FigureDashboard/FigureDashboard.md).
- A state without a number: [Badge](../Badge/Badge.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `StatusTile.vue` | to use it: skim; to change it: read | the behaviour |
| the card of `Sparkline` or `Meter` | when the tile shows a course or a target | what goes into the slot |
| `Figure.vue`, `Card.vue` | when changing it | the tile puts their parts on its own grid |

Do not load:

| Skip | Why |
|------|-----|
| `StatusTile.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

```vue
<StatusTile
  :label="t('orders.open')" :value="waiting.data.value?.orders ?? null" :loading="waiting.loading.value"
  :compare="{ value: lastWeek, label: t('compare.lastWeek') }" better="less" :to="{ path: '/orders', query: { tab: 'open' } }"
/>
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `label` | `string` | required | what the number is, and the name of the link |
| `value` | `number \| null` | required | `null`: not known, which is said |
| `format` | `(value: number) => string` | the number in the reader's locale | money, a percentage |
| `unit` | `string` | none | small behind the number, "pcs" |
| `size` | `sm \| md \| lg` | `md` | `lg` for the one that leads: its course takes the room that is left |
| `compare` | `{ value: number; label: string }` | none | what it was; the label goes on after "more than": "in November" |
| `relative` | `boolean` | `false` | the comparison in percent |
| `better` | `more \| less` | none | which way is good: colours the comparison. Left out it is neither |
| `formatDifference` | `(value: number) => string` | `format` | for a difference that is written another way: "2 points" between two percentages |
| `note` | `string` | none | a sentence in place of the comparison: "7 orders, the oldest from 9 December". It goes when there is no number |
| `state` | `{ tone, label }` | none | `success`, `warning`, `danger`, `info` or `neutral`, and the word for it: "3 weeks below 90%". Only when it is not the normal case; without a number, or with an old one, it is not there |
| `to` | `RouteLocationRaw` | none | the list behind the number, with the filter that counts the same rows |
| `missing` | `string` | "Not known yet" | why there is no value: "Only the management sees this" |
| `loading` | `boolean` | `false` | without a value the name stays, and the number, the line under it and the slot keep their places; a value that is there stays. Together with `error` Retry is busy |
| `error` | `string` | none | why it could not be read, with Retry. A `value` that is there stays above it. When Retry goes, the focus goes to the link of the tile, else to the tile |

## Events

| Event | Payload | When |
|-------|---------|------|
| `retry` | none | Retry was pressed |

## Slots

| Slot | Props | Purpose |
|------|-------|---------|
| `default` | none | under the number at full width: a `Sparkline`, or a `Meter` with `show="bar"` for a target. Give it `loading` too, a Sparkline its `ends`, and say in the `note` what a mark on the bar is |

## Motion

The number changes in one frame, it never counts up. After the person's own action the line under it says by how much
for a moment, as in Figure. Under the pointer the arrow takes the colour of the ink; the tile stays put.

## Agent

Text in reading order: name, number, comparison, state. With `to` one link named `label` lies over the tile; a Button
in the slot stays a Button. Retry has `data-action="retry"` and is named "Retry: <label>"; a failure is said once in a live region.

## Gotchas

- `to` without the filter leads to another number than the tile shows. The list has to count the same rows: a tile for 1 to
  18 December sends both days, not the month.
- A word on every tile is a word on none: no "On track", no green dot for the normal case.
- A long amount gets smaller, never cut, each in its own tile: where a short number and a long one stand side by side in
  little room, `size="sm"` on both gives them one size. From seven digits on leave the cents to the list behind it.
- Tiles in one row: a course in one of them and not in the others is fine, it stands at the foot.
- When everything on a page is read at once, one Banner with one Retry is calmer than five: then `missing` instead of
  `error`.
- It reads nothing itself. A count is the `total` of a list read with `limit: 1`, or a read of its own.
