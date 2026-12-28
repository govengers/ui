---
name: failure
tier: primitive
group: Modules
line: Why the rows on the screen are not up to date: it stays while "Try again" is on its way, until new rows came
intent: [failed read, stale rows, retry, try again, not up to date, list error, refresh failed]
uses: []
livewire: true
status: ready
laws: [doherty-threshold]
---

# failure

A list that is there already and could not be read again says so in a [Banner](Banner/Banner.md) above its rows.
`retry()` of the list clears its `error` at once, before anything came: a notice that hangs on `error` goes with the press, for up to
half a minute, over rows that are as old as before. `useFailure(list)` keeps it until new rows are there. A single file, `ui/failure.ts`.

## When to use it

- A list, board or inbox of your own whose rows stay on the screen when a read failed, or a page of several reads with one notice.

## Use something else when

- There are no rows yet: [EmptyState](EmptyState/EmptyState.md) with `kind="failed"` and the `error` of the list.
- The rows stand in a [SearchTable](blocks/SearchTable/SearchTable.md): it says it itself.
- Something was sent and refused: [submit](submit.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `failure.ts` | to use it: skim; to change it: read | the behaviour |

Do not load:

| Skip | Why |
|------|-----|
| `failure.test.ts` | tests are not copied and not needed to use it |

## Functions

| Function | What |
|----------|------|
| `useFailure(...reads)` | a read is what `useLiveList` or `useLive` answers, or an object with the refs `error`, `stale` and `items` or `data`. Answers `failure`, the last failure or `undefined`, and `trying`, true while it is read again. With several, for a page with one notice, `failure` is there until the last one came |

```vue
<script setup lang="ts">
const orders = useLiveList(live.orders)
const { failure, trying } = useFailure(orders)
</script>
<template>
  <Banner :open="failure !== undefined && orders.items.value.length > 0" variant="danger" title="The list is not up to date">
    {{ errorText(failure, t) }}
    <template #action><Button size="sm" :loading="trying" @click="orders.retry()">Try again</Button></template>
  </Banner>
</template>
```

## Gotchas

- `items` has to be another array with every answer, as it is with `useLiveList`. A list that is changed in place never
  says that something new came.
