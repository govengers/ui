---
name: ShareBar
tier: primitive
group: Figures
line: One whole divided into its parts to scale, every amount as text, each part a filter if you like
intent: [breakdown, share, part of a whole, pie chart, donut, stacked bar, aging, storage by type, composition, segments]
uses: [Button, Skeleton, Tooltip, format]
livewire: false
status: ready
laws: [law-of-common-region, von-restorff-effect]
---

# ShareBar

One bar, divided by share, with the amounts below it in the same order. Percentages add up to 100. With
`v-model` a part filters what stands under the bar: who owes us, and since when.

## When to use it

- What one whole is made of, up to six parts: open invoices by age, storage by kind of file, work by state.
- As the filter of a list whose sum it shows.
- `show="bar"` in a row of a [Table](../Table/Table.md) that has the numbers in columns of its own.

## Use something else when

- An amount against a limit: [Meter](../Meter/Meter.md).
- Parts that are compared with each other, or more than six: [BarList](../BarList/BarList.md).
- How the parts change over time: [Chart](../Chart/Chart.md) with bars.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `ShareBar.vue`, `ShareBar.css`, `shares.ts` | to use it: skim; to change it: read | the behaviour |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `ShareBar.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `label` | `string` | required | what is divided; the name of the list, not shown |
| `parts` | `readonly SharePart[]` | required | `{ key, label, value, detail?, tone? }` in the order they are drawn. `value: null` is "not known yet"; below zero is written and not drawn |
| `format` | `(value: number) => string` | the number in the reader's locale | |
| `ordered` | `boolean` | `false` | the parts are steps of one scale, like age: one colour, stronger with each step |
| `modelValue` | `string \| null` | none | with `v-model`: the key of the chosen part, `null` for none. Without it nothing can be pressed |
| `show` | `all \| bar` | `all` | `bar`: a thin bar alone, named with every amount |
| `loading` | `boolean` | `false` | placeholders while there are no parts; parts that are there stay |
| `error` | `string` | none | why it could not be read, with a button to try again |

`tone` is 1 to 6 for the chart colours, in order when left out, or a state (`success`, `warning`, `danger`, `info`,
`neutral`) where the part means that state.

```vue
<ShareBar v-model="age" label="Open invoices by age" :parts="ages" :format="euro" ordered />
```

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `string \| null` | a part was pressed; `null` when it was the chosen one |
| `retry` | none | the button beside `error` |

## Slots

| Slot | Props | Content |
|------|-------|---------|
| `empty` | none | the sentence for no parts, "Nobody owes you anything." |

## Keys

| Keys | What |
|------|------|
| `Tab` | through the parts, when they are filters |
| `Left`, `Right`, `Home`, `End` | from part to part |
| `Enter`, `Space` | chooses the part or lets go of it |

## Motion

When amounts change, the parts glide to their new widths in `--ui-duration-slow`; the numbers change at once.
Choosing one fades the others. Nothing moves when it comes to the page.

## Agent

A list named by `label`. As filters the parts are buttons with `aria-pressed` and everything in their name:
"1 to 14 days late: €2,024.60, 9%, 2 invoices". The bar repeats them and is hidden; a click on it is a click on
its button.

## Gotchas

- Let the filter show everything again when its part is empty: a chosen part with no rows looks like a fault.
- With an amount that is not known or below zero no part has a percentage, for the whole is not known.
- A part of almost nothing is drawn 3 px wide and says "<1%".
- Six parts at most. Add up the rest as "Other", with the tone `neutral`.
- The server adds up; the browser holds one page of the list.
