---
name: ProgressRing
tier: primitive
group: Figures
line: One share of a whole as a ring, with the amounts behind it
intent: [donut, gauge, quota, completion rate, progress ring, percentage, share, tasks done, checklist progress, circular progress]
uses: [ShareBar, Skeleton, format]
livewire: false
status: ready
laws: [goal-gradient-effect]
---

# ProgressRing

A share as a ring that fills clockwise, the percentage in it and the amounts beside it. In its small size it is as
high as a line of text.

## When to use it

- How much of something is done or true, where the whole is everything there is: 73 of 90 people, 7 of 12 tasks.
- One leading share on a dashboard (`lg`), one beside its steps (`md`), one per row of a table or a list (`sm`).
- What a leading share is made of stands beside it as a list with `sm`, where most is missing first, with what is still to
  do as a number: five rings of one size are five questions.

## Use something else when

- The whole is a limit that can be passed, or the exact amount matters: [Meter](../Meter/Meter.md). A bar is read
  more exactly than a ring, and several of them compare.
- A task that is running: [JobProgress](../blocks/JobProgress/JobProgress.md).
- What a whole is made of: [ShareBar](../ShareBar/ShareBar.md).
- A percentage that is no part of anything, like growth: [Figure](../Figure/Figure.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `ProgressRing.vue` | to use it: skim; to change it: read | the behaviour |
| `ui/ShareBar/shares.ts` | when changing it | how a percentage is written near 0 and 100 |
| `ui/tokens.css` | only when changing the look | `--ui-chart`, `--ui-border-strong` |

Do not load:

| Skip | Why |
|------|-----|
| `ProgressRing.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

```vue
<ProgressRing size="lg" :label="t('training.done')" :value="done / people" :detail="t('ui.amountOf', { value: done, limit: people })" />
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `label` | `string` | required | what the share is of; shown beside the ring, read out only with `size="sm"` or `show="ring"` |
| `value` | `number \| null` | required | a fraction: 0.72 is 72%. Above 1 the number says it and the ring is full. `null`, 0 / 0 or less than nothing: not known, which is said |
| `detail` | `string` | none | the amounts: "73 of 90 people". A percentage alone hides how many |
| `size` | `sm \| md \| lg` | `md` | 1rem beside a line of text, which is `detail` or else the percentage; 3.5rem; 7rem |
| `show` | `all \| ring` | `all` | `ring`: without its words, where the heading beside it already says them. The percentage stays in the ring, and why there is none beside it; with `sm` there is no room in it and nothing is shown but the ring: the number has to stand next to it |
| `missing` | `string` | "Not known yet" | why there is no value: "Only the management sees this" |
| `loading` | `boolean` | `false` | without a value it keeps the place; a share that is there stays |

## Motion

A new value is reached from the old one in `--ui-duration-slow`; the number changes at once. Nothing moves when it
comes to the page, and nothing travels under reduced motion.

## Agent

Text in reading order: percentage, name, amounts. With `sm` or `show="ring"` one `role="img"` that says all three:
"Tasks done: 58%, 7 of 12".

## Gotchas

- `value` is a fraction, never 72.
- It rounds away from a lie: 4 of 1,000 is "<1%", 996 of 1,000 is ">99%". 1,004 of 1,000 is ">100%". 100% is everything and no more.
- It has no warning colour. Where a share can be too high or too low, there is a limit: Meter.
- Its words wrap under the ring where there is no room beside it.
- Copying it copies `ui/ShareBar/shares.ts` too.
