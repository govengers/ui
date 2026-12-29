---
name: Distribution
tier: primitive
group: Figures
line: How long things took, one bar per length, with the lines most stay under and what is still open
intent: [histogram, distribution, percentile, median, cycle time, how long does it take, lead time, response time, days to payment]
uses: [Button, Skeleton, focus, format]
livewire: false
status: ready
laws: [von-restorff-effect, law-of-common-region]
---

# Distribution

A histogram that answers "how long does it take, and which open one is the example?". A bar per length with its
count, lines for what most stay under ("85 of 100 within 5 days"), and below the axis what is still open, at its
age of today. What is past the last line has a full dot and heavy letters. On a phone the bars lie: a row each, with what
is open at its end.

## When to use it

- How long finished things took: issues, deliveries, payments, runs. An average hides the few that took forever.
- To find the open ones that already take longer than nearly all others did.
- As a filter of the list below it, with `v-model`.

## Use something else when

- How a number developed over time: [Chart](../Chart/Chart.md).
- Which are the largest: [BarList](../BarList/BarList.md).
- What one whole is made of: [ShareBar](../ShareBar/ShareBar.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Distribution.vue`, `Distribution.css`, `distribution.ts` | to use it: skim; to change it: read | the behaviour |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Distribution.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `label` | `string` | required | what is counted; the name of the list, not shown |
| `bins` | `readonly Bin[]` | required | `{ key, to, label, short?, count }`, `count: null` for not known, as `NaN` and what is below zero are. `label` stands before a lying bar, `short` below a standing one. A bin holds what is more than the `to` before it, up to and including its own; `to: null` for a last one without an end |
| `axis` | `string` | required | "Working days" |
| `counted` | `string` | required | "Finished" |
| `from` | `number` | `0` | where the first bin begins |
| `marks` | `readonly DistributionMark[]` | none | `{ value, label }`: the line stands at the value, so "within 3 days" is the end of the bar of 3. Smallest first, three at most |
| `open` | `readonly OpenItem[]` | none | `{ key, label, value, to? }`: what is not finished, at its value of today, `null` when nobody knows it; short labels, a link with `to` |
| `openLabel` | `string` | none | "Open now"; needed with `open` |
| `openAs` | `'names' \| 'count'` | `names` | `count`: at each bar only how many are open there. For a phone, where a press on the bar (`v-model`) shows them and the names would make three rows of one |
| `modelValue` | `string \| null` | none | with `v-model`: the key of the chosen bar, `null` for none. Without it nothing can be pressed |
| `height` | `string` | `9rem` | of the highest standing bar, a CSS length |
| `note` | `string` | none | a sentence below: "Too few finished issues for a statement (4 of 10)." |
| `loading` | `boolean` | `false` | placeholders while there are no bins; bars that are there pale |
| `error` | `string` | none | why it could not be read, with a button to try again. Bars that are there stay: "Not updated since 08:52." |

```vue
<Distribution
  v-model="days" label="Working days until an issue is done" axis="Working days" counted="Finished" :bins="bins"
  :marks="[{ value: 5, label: '85 of 100 within 5 days' }]" :open="issues" open-label="Open now"
/>
```

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `string \| null` | a bar was pressed; `null` when it was the chosen one |
| `retry` | none | the button beside `error` |

## Slots

| Slot | Props | Content |
|------|-------|---------|
| `empty` | none | the sentence for no bins, "No invoice has been paid yet." |

## Keys

As a filter the bars are one tab stop.

| Keys | What |
|------|------|
| `Left`, `Right`, `Up`, `Down`, `Home`, `End` | from bar to bar |
| `Enter`, `Space` | chooses the bar or lets go of it |

## Motion

A bar goes from the old height to the new one in `--ui-duration-slow`, its count changes at once. An open item that
is done leaves upwards, into its bar. Nothing moves when it comes to the page.

## Agent

A list named by `label`; each entry says "2 days: Finished 17, Open now 3" and holds the links to what is open there.
As a filter the bars are buttons with `aria-pressed`.

## Gotchas

- The server counts and finds the lines; the browser holds one page of the list. Under ten results leave `marks`
  out and say why in `note`.
- What is open and older than an axis that ends is named below it with its value, a link and late like the others, not put
  into the last bar; so is one without a value. Give the last bin `to: null` when that is normal. A line beyond the axis is said there, too.
- "Late" is what is past the last line. Is there a day by which it has to be done, let that be the only line, and say in the
  sentence above what most of them take.
- Under 44rem of its own width the bars lie when there is something to press or to read at them (`v-model`, `openLabel`),
  when counts have no room beside each other (twelve of four digits, or of two where a line runs through a bar), or when the label of a
  line is longer than 36 signs; another plain histogram stands also in a small card. A line that falls into a bar then stands at its nearer end: let its label say the value.
- More than four open ones in a bar are three names and "2 more", which shows them.
- Twelve bars are as many as fit on a screen: above that let the last bin take the rest. It has no scale: a line that falls into it
  stands in its middle, two of them in their order.
- Bins are drawn equally wide. Where they are not equally long (7, 14, 30 days) the axis has to say so.
- As a filter it changes what stands below: say there what it holds now, "Open for 2 days".
- A number that a line would run through steps aside, inside its own column.
- Say the answer in a sentence above it. The bars are the proof.
