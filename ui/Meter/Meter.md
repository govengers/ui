---
name: Meter
tier: primitive
group: Figures
line: An amount against its limit as a bar, with what is too much and what a change would do
intent: [meter, budget, quota, capacity, usage, storage used, limit, utilisation, burn, target, progress towards a goal]
uses: [Icon, Tooltip, format]
livewire: false
status: ready
laws: [goal-gradient-effect, von-restorff-effect]
---

# Meter

How much of a limit is used: hours of a week, a budget, storage, tokens. The numbers are text and the bar
repeats them. What goes beyond the limit stands behind a line, and what the person is about to change is
hatched before it is done.

## When to use it

- One amount and its limit: "96 of 120 h". The limit may be passed, and then by how much is said.
- While somebody chooses what to add or take away: `preview` shows where it leads.
- One per row of a [Table](../Table/Table.md), with `show="bar"` and the numbers in columns of their own.

## Use something else when

- A share without a limit, beside other figures: [ProgressRing](../ProgressRing/ProgressRing.md).
- What a whole is made of: [ShareBar](../ShareBar/ShareBar.md).
- A task that is running: [JobProgress](../blocks/JobProgress/JobProgress.md).
- Which are the largest: [BarList](../BarList/BarList.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Meter.vue`, `Meter.css`, `meter.ts` | to use it: skim; to change it: read | the behaviour |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Meter.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `label` | `string` | required | what is measured; shown with `show="all"`, always read out |
| `value` | `number \| null` | required | `null`: not known, which is said and never drawn as zero |
| `limit` | `number \| null` | required | `null`: there is none; the value stands alone. `NaN` is "limit not known" and not the same |
| `format` | `(value: number) => string` | the number in the reader's locale | money, one decimal |
| `unit` | `string \| (amount: number, of: boolean) => string` | none | written once behind the numbers, "2.8 of 4.8 h"; a function where the word follows its number, "1 day over"; `of` is true behind "of", where German says "8 Tagen". Not with a `format` that has one, like money |
| `preview` | `number` | none | the value after what the person is about to do; more or less than now |
| `mark` | `{ value: number; label: string }` | none | a value to compare with, a tick under the bar; the label says it in full: "Even pace today: 49" |
| `warnAt` | `number` | none | from this share of the limit on (0 to 1) the bar takes the warning colour |
| `target` | `boolean` | `false` | the limit is something to reach: passing it is "32 more" and no fault |
| `reach` | `number` | none | where the drawing ends, in limits. The same for all meters of a column (1.1 to 1.25), so that their limits stand under each other; a bar with more than that ends in a point. The room beyond the limit is 12px at least, also in a narrow column. Left out, the drawing grows with its value |
| `remaining` | `boolean` | `false` | says what is left, "11.5 h left", in the place that says else only what is over. For "does it still fit?" |
| `show` | `all \| numbers \| bar` | `all` | label and numbers over the bar; the numbers beside it, in a column of 12rem, or over it where the Meter is narrower than 22rem; the bar alone |
| `size` | `sm \| md` | `md` | a bar of 4 or 8 px |
| `note` | `string` | none | a sentence under the bar: what follows from it |
| `missing` | `string` | "Not known yet" | why there is no value: "Only the owner sees this" |
| `loading` | `boolean` | `false` | keeps the place. For the first answer: while a known amount is read again leave it out, and it stays |

```vue
<Meter label="Assembly, week 3" :value="96" :limit="120" :preview="96 + chosen" unit="h" />
```

## Motion

A new value goes from the old one to the new one in `--ui-duration-slow`; the numbers change at once. Nothing
moves when it comes to the page, and nothing travels under reduced motion.

## Agent

One `role="meter"` with the label as its name and everything in its `aria-valuetext`: "96 of 120 h, 122.9 h with
this change, 2.9 h over". Without a value or a limit it is plain text.

## Gotchas

- Over the limit the whole bar is longer, not cut: the line inside it is the limit. In a column give all the
  same `reach`, or each limit stands somewhere else. A bar that is longer than that scale ends in a point: how much it is stands in its number.
- Two amounts are one when `format` writes both alike and their difference as nothing, so a sum of hours with a rounding error is not
  "0.0 h over". Else they are not, 1.1 of 1.0: the bar is over, and the verdict is left out while `format` has no number for it. Hand over
  money in whole cents. `NaN` is not known.
- Where the person changes the preview with a control that stands away from the Meter, say the new verdict in a
  `role="status"` of the page, as the first example does: nobody hears a meter change.
- Meters that stand under or beside each other have bars of one length, whatever their numbers say; that holds only while
  they are equally wide themselves.
- Without a limit `show="bar"` writes "No limit set" and not the amount, which stands in its own column.
- With `show="bar"` a mouse shows the numbers in a tooltip, a finger does not: write them beside it.
- `warnAt` is a colour alone. What it means belongs into `note`: "Full in about five weeks." In a table leave it out and
  write what is left in a column.
- A read that failed: `missing="The hours could not be read."`. Retry stands once, with the list or the card, not in every bar.
- The server says when a budget will be used up; do not work it out from two values in the page.
- A value below zero is written as it is and draws an empty bar.
