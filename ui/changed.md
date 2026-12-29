---
name: changed
tier: primitive
group: Modules
line: Shows people for a moment which values their own action changed, and stays quiet for everybody else's
intent: [highlight change, value changed, changed total, difference, flash, live figure, tint, own change, running total]
uses: []
livewire: false
status: ready
laws: [doherty-threshold, selective-attention]
---

# changed

The quantity is typed here, the total changes there: `useChanged(value)` is true for a moment after the
person's own change, and knows what the value was before. A push by somebody else, a first load or a
refetch changes the number and nothing more. A single file, `ui/changed.ts`.

## When to use it

- A total, a balance, a count that answers to what the person does elsewhere on the page.
- The difference beside it: "+€140.42".

## Use something else when

- Rows that move, come or go: the `ui-list` classes of [tokens](tokens.md).
- Something finished that is not on the screen: [Toast](Toast/Toast.md).
- News that came from others: [NotificationInbox](blocks/NotificationInbox/NotificationInbox.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `changed.ts` | to use it: skim; to change it: read | the behaviour |
| `ui/motion.css`, `.ui-changed` | for the look | a tint that fades |

Do not load:

| Skip | Why |
|------|-----|
| `changed.demo.vue`, `changed.test.ts` | demo and tests are not copied and not needed to use it |

## Functions

| Function | What |
|----------|------|
| `own(act)` | runs `act` and marks what it changes as the person's; for an act that answers with a promise until that was answered and 500 ms longer, 10 s at most. Returns what `act` returns |
| `useChanged(value)` | `value` is a ref or a function that gives text, a number or a boolean |
| `isOwn()` | whether something the person did is under way: a list lets its own new row in at once and holds everybody else's |
| `disown()` | forgets what is still under way; for tests, after each one that calls the server |

`useSubmit` and `useUndo` run their calls in `own` already. A handler that changes something itself does it
by hand.

| Field | What |
|-------|------|
| `changed` | true for 1.5 s after the last change: the class |
| `before` | what it was before the person began; undefined when nothing is shown, or when it is the same again |

```vue
<script setup lang="ts">
const { changed, before } = useChanged(gross)
const more = (line: Line) => own(() => { line.quantity += 1 })
</script>
<template>
  <span v-if="before !== undefined">{{ money(gross - before) }}</span>
  <span :class="{ 'ui-changed': changed }">{{ money(gross) }}</span>
</template>
```

## Gotchas

- What somebody else changes in the moment a call of the person runs counts as theirs, too: a number does not say
  who moved it. A figure that many people move all day is better left without it.
- One call per value. In a list the row, or the figure in it, is a component of its own.
- Several presses in a row count as one change, from the value before the first; the tint plays again with
  each.
- A component that is reused for another record sees that as a change: give it a `:key`.
- Tint the one or two figures the action is about, not every number that follows from it.
- The tint says nothing to a screen reader. Where the result matters, say it in the page's live region.
