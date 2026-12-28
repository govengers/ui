---
name: now
tier: primitive
group: Modules
line: The app's clock, so that relative and running times stay true, change together and rest when nobody looks
intent: [clock, current time, relative time, timer, elapsed time, running time, ticking, minutes ago, countdown, live time]
uses: []
livewire: false
status: ready
laws: [doherty-threshold]
---

# now

The clock behind "3 minutes ago" and "4m 12s". `useNow()` is the time as a ref that changes with every
full minute or second; everything on the page shares one timer per step. It stops while the page is
hidden and is right again in the moment somebody looks. A single file, `ui/now.ts`.

## When to use it

- Beside `formatAge` on a page that stays open: a list of runs, an inbox, "saved 2 minutes ago".
- The running time of a job, a visit, a call: `useNow('second', running)`.
- A sample or a test whose day is fixed: `setClock`.

## Use something else when

- The words and the notation of a time: [format](format.md).
- Whether something is running at all, in a word or a mark: [Badge](Badge/Badge.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `now.ts` | to use it: skim; to change it: read | the behaviour |

Do not load:

| Skip | Why |
|------|-----|
| `now.demo.vue`, `now.test.ts` | demo and tests are not copied and not needed to use it |

## Functions

| Function | What |
|----------|------|
| `useNow(step?, running?)` | a readonly ref of a `Date`; `step` is `'minute'` (default) or `'second'`; `running` (a value, a ref or a function) stops it, and the last time stays |
| `now()` | the moment it is, by the same clock |
| `setClock(clock?)` | runs the app on another clock, a function that answers milliseconds; without one the real clock is back |

```vue
<script setup lang="ts">
const minute = useNow()
const second = useNow('second', () => job.value.state === 'running')
</script>
<template>
  <time :datetime="at.toISOString()" :title="formatDateTime(at, locale)">{{ formatAge(at, locale, minute) }}</time>
  {{ formatSpan((second.getTime() - job.started.getTime()) / 1000) }}
</template>
```

## Gotchas

- Take `'second'` only for what a person watches run, and stop it with `running` when that ended.
- A live region around a ticking time would be read out with every tick: keep it outside.
- Read time through `now()` in the app's own code, so that a sample and a test can set the day.
