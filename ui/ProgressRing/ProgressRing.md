---
name: ProgressRing
tier: primitive
intent: [progress ring, donut, percentage, share, quota, completion rate, gauge]
uses: [format]
livewire: false
status: ready
laws: [goal-gradient-effect]
---

# ProgressRing

A share of a whole as a ring with the percentage in it, for one share beside other figures.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `ProgressRing.vue` | to use it: skim; to change it: read | the behaviour |
| the cards of `format` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `ProgressRing.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `value` | `number` | required | 0 to 1; anything outside is drawn as the nearest end |
| `label` | `string` | required | what the share is of; read as "Active customers: 72%" |

## Agent

One image named by `label` and the percentage.

## Gotchas

- `value` is a fraction, not percent, unlike `StatusTile`'s `delta`.
- Say the absolute numbers next to it: a ring alone hides how many.
- A task that runs is a `JobProgress`; several shares of one whole are a `BarList`.
