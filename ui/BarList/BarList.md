---
name: BarList
tier: primitive
group: Figures
line: Ranked values as rows, each with a bar for its size
intent: [leaderboard, top list, breakdown by category, bar list, ranking, horizontal bars, largest customers]
uses: []
livewire: false
status: ready
laws: [von-restorff-effect]
---

# BarList

Ranked values as a list, each with a bar as long as its share of the largest. The numbers are text
and the bar repeats them.

## When to use it

- The five to seven largest of something: customers, products, reasons for returns.
- Each row can link to the record it counts.

## Use something else when

- More rows, or more than one column of figures: [Table](../Table/Table.md).
- How it developed: [Chart](../Chart/Chart.md).
- One share of a whole: [ProgressRing](../ProgressRing/ProgressRing.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `BarList.vue` | to use it: skim; to change it: read | the behaviour |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `BarList.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `items` | `{ label: string; value: number; to?: RouteLocationRaw }[]` | required | in the order shown: sort them first; labels are unique |
| `label` | `string` | required | accessible name of the list |
| `format` | `(value: number) => string` | the plain number | |

## Agent

A list; with `to` a row's name is a link. The bars are hidden.

## Gotchas

- Five to seven rows. More is a `Table`.
- A long name ends in an ellipsis; the value never does.
