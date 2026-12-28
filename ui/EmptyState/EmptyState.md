---
name: EmptyState
tier: primitive
group: Messages
line: What stands where content would stand, says why there is none and offers the one next step
intent: [empty state, no results, zero state, nothing here yet, empty list, first run, no access, not found, 404, failed to load]
uses: [Icon, focus]
livewire: false
status: ready
laws: [cognitive-load, paradox-of-the-active-user]
---

# EmptyState

Six things look alike and are not: nothing was made yet, everything is done, nothing matches, this person may not see it, it did not
load, it is gone. `kind` says which one it is and sets the words, the sign and the weight; the page adds the one
Button that helps. It stands at the edge where the content would begin, as content, not as a poster in the middle.

## When to use it

- A list, a table or a panel has nothing to show: say which of the six it is.
- With `page`, instead of a page that is not there or not for this person.

## Use something else when

- Still loading: [Skeleton](../Skeleton/Skeleton.md).
- A read failed while the last data is still on the screen: [Banner](../Banner/Banner.md) above it, the data stays.
- An empty live list: [SearchTable](../blocks/SearchTable/SearchTable.md) shows one itself; its `empty` slot replaces it.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `EmptyState.vue` | to use it: skim; to change it: read | the behaviour |
| the cards of `Icon`, `focus` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `EmptyState.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

```vue
<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { errorText } from '@/ui/submit'

// What the rows, or their absence, belong to. While the next answer is on its way the words stay those of the last one:
// "No orders yet" after a search was cleared would offer the first order to somebody who has a thousand.
const asked = shallowRef({ search: '', filters: [] as string[] })
watch([search, filters, orders.stale], () => {
  if (!orders.stale.value) asked.value = { search: search.value.trim(), filters: filters.value.map((filter) => filter.label) }
}, { flush: 'post', immediate: true })
const narrowed = computed(() => asked.value.search !== '' || asked.value.filters.length > 0)
</script>
<template>
<!-- "None yet" may only be said once the answer is there: until then the Skeleton stands in its place. -->
<Skeleton :loading="orders.loading.value && !rows.length" shape="row" :count="6">
  <EmptyState v-if="orders.error.value && !rows.length" kind="failed" title="The orders did not load" :description="errorText(orders.error.value, t)">
    <template #action><Button @click="orders.retry()">Try again</Button></template>
  </EmptyState>
  <EmptyState v-else-if="!rows.length && narrowed" :query="asked.search" :filters="asked.filters">
    <template #action><Button @click="clear">Show all orders</Button></template>
  </EmptyState>
  <EmptyState v-else-if="!rows.length" kind="first-use" title="No orders yet" description="An order appears here as soon as a customer places one.">
    <template #action><Button variant="primary" data-action="createOrder" @click="creating = true">New order</Button></template>
  </EmptyState>
  <OrderList v-else :orders="rows" />
</Skeleton>
<!-- Empty until the answer to this search is there: "0 orders" would be said too early. -->
<p class="ui-visually-hidden" role="status">{{ narrowed && !orders.stale.value && !orders.error.value ? `${rows.length} orders match` : '' }}</p>
</template>
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `kind` | `first-use \| all-clear \| filtered \| no-access \| failed \| not-found` | `filtered` | why there is nothing. The table below says what each brings |
| `title` | `string` | by kind | in the words of the application: "No recurring invoices yet", "Only payroll sees salaries" |
| `description` | `string` | by kind | one or two sentences: why, and what to do. With a `title` of your own there is no general one |
| `query` | `string` | none | `filtered`: what was searched for. The title names it; a very long one is cut in the middle |
| `filters` | `readonly string[]` | none | `filtered`: the filters that are set, in words. The description lists them |
| `icon` | `IconName` | by kind | only where it says something the title does not |
| `page` | `boolean` | `false` | it stands for the whole page: the title is an `h1` in the size of a page title |

| Kind | Sign and weight | The one step |
|------|-----------------|--------------|
| `first-use` | the title large, no sign; an example beside it with `preview` | the primary Button that makes the first one |
| `all-clear` | small, no sign: a queue is worked off, nothing is late. That is good news, say what it means | none |
| `filtered` | small, no sign: the person is in the middle of something | one that brings rows back in one press: "Show all orders". "Clear search" alone only where rows are left without it |
| `no-access` | a lock | ask whoever can give it, by name if known; no step if nobody can |
| `failed` | the sign for a failure in `--ui-danger`, read out at once | Try again |
| `not-found` | no sign | back to the list it would be in |

## Slots

| Slot | Content |
|------|---------|
| default | in place of `description`, for a sentence with a link |
| `action` | the one Button |
| `preview` | `first-use`: an example of what will stand here, three rows, in muted ink. It is hidden from assistive technology and cannot be pressed. Say "An example" in it |

## Motion

`filtered` fades in, because it takes the place of rows the person just narrowed away. The other kinds come with the
page and stand still. While it stays, new words change in place.

## Texts

`ui.noResults`, `ui.emptyFirst`, `ui.emptyClear`, `ui.emptyQuery`, `ui.emptyFilters`, `ui.emptySpelling`, `ui.emptySet`,
`ui.emptyAlsoSet`, `ui.forbidden`, `ui.emptyForbiddenHint`, `ui.emptyFailed`, `ui.emptyFailedHint`, `ui.notFound`,
`ui.emptyNotFoundHint`.

## Agent

Title and description are plain text. The Button carries `data-action` when it changes something; "Clear filters" does not.

## Keys

When its Button took it away ("Clear search", "Try again"), the first control of what stands there now has the focus, or
the rows themselves where they have none. So the first control must not be one that deletes: a second Enter is quick.
When another Button took its place ("Clear filters" after "Clear search"), that one has it.

## Gotchas

- It has no padding: a card, a table cell or the page around it gives the room. In a place without any, wrap it.
- Only `failed` is an alert. A list that got empty by a search has to say so itself, in a `role="status"` that was there
  before, as in the example: a region that appears together with its text is often not read.
- After "Try again" say something new when it failed again ("Still no answer at 18:12"), or the press looks lost.
- Decide between `first-use` and `filtered` only when the answer belongs to the current query, or a "create the first one"
  flashes up while records exist (the `stale` of [SearchTable](../blocks/SearchTable/SearchTable.md)).
- The title is a `p`, because it stands in a region that has its heading; with `page` it is the heading.
