<script setup lang="ts">
// The money that is still to come in: who owes it, the one that is late for longest first. What is not
// listed stands in one line, so that the column adds up to its sum.
import { computed, nextTick, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useLive, useLiveList } from '@/api/vue'
// In a project: import { live } from '@/api/api'
import { live, type Order } from '@/fake/api'
import Button from '../../ui/Button/Button.vue'
import Card from '../../ui/Card/Card.vue'
import EmptyState from '../../ui/EmptyState/EmptyState.vue'
import Skeleton from '../../ui/Skeleton/Skeleton.vue'
import { dayOf, daysBetween } from '../../ui/dates'
import { dueIn } from '../../ui/due'
import { formatCurrency, formatNumber } from '../../ui/format'
import { useFailure } from '../../ui/failure'
import { rememberFocus } from '../../ui/focus'
import { useNow } from '../../ui/now'
import { vWithin } from '../../ui/rows'

const { t, locale } = useI18n()
const now = useNow()

const orders = useLiveList(live.orders, { filter: { where: { field: 'status', op: 'eq', value: 'open' } }, sort: ['dueAt'], limit: 6, mode: 'cursor' })
const sums = useLive(live.ordersWaiting)
/** The rows stay when they could not be read again, and then somebody who has paid may still stand there: that is said until they came. */
const { failure: outdated, trying: asking } = useFailure(orders)
/** The rows are there and what they come to is not: said under them, or six orders would look like all of them. */
const { failure: unsummed, trying } = useFailure(sums)
/** A sum from before the failure is none: the rows have gone on without it. */
const sum = computed(() => (unsummed.value ? undefined : sums.data.value))

/** All that waits; the ones that are due first stand first there, too. */
const behind = { path: '/orders', query: { tab: 'open' } }
const euro = (value: number): string => formatCurrency(value, locale.value, 'EUR')
const counted = (key: string, n: number, more: Record<string, string> = {}): string => t(`home.figure.${key}`, { n: formatNumber(n, locale.value), ...more }, n)
const daysLate = (order: Order): number => (order.late && order.dueAt ? Math.max(1, daysBetween(dayOf(new Date(order.dueAt)), dayOf(now.value))) : 0)
const when = (order: Order): string => (order.late ? counted('daysLate', daysLate(order)) : t('home.figure.due', { when: dueIn(dayOf(new Date(order.dueAt ?? order.createdAt)), locale.value, now.value).text }))
/** What is late has more rows than the six: it leads to all of them. `dueAt` is a filter of the list, and as many were due when they were counted. */
const note = computed(() => {
  const waiting = sum.value
  // A blank line until it is known: nothing moves when it comes.
  if (!waiting) return unsummed.value ? undefined : { text: '\u00a0' }
  if (waiting.orders === 0) return undefined
  return waiting.late === 0 ? { text: t('home.figure.onTime') } : { text: counted('late', waiting.late, { value: euro(waiting.lateTotal) }), to: { path: '/orders', query: { tab: 'open', dueAt: `..${waiting.at}` } } }
})
/** What is not listed, what is late of it for itself: whoever calls the late ones reads here that there are more. */
const rest = computed(() => {
  const [waiting, listed] = [sum.value, orders.items.value]
  if (!waiting || outdated.value) return []
  const left = (of: Order[], n: number, total: number): { orders: number; total: number } => ({ orders: n - of.length, total: of.reduce((cents, order) => cents - Math.round(order.total * 100), Math.round(total * 100)) / 100 })
  const [all, late] = [left(listed, waiting.orders, waiting.total), left(listed.filter((order) => order.late), waiting.late, waiting.lateTotal)]
  const others = { orders: all.orders - late.orders, total: Math.round((all.total - late.total) * 100) / 100 }
  return [{ key: ' late', late: true, ...late }, { key: ' rest', late: false, ...others }].filter(({ orders: n, total }) => n > 0 && total > 0)
})
function retry(): void {
  orders.retry()
  if (sums.error.value) sums.retry()
}
// Somebody else marks as paid what one stands on: the next one takes the focus.
watch(() => orders.items.value.map(({ id }) => id).join() + (unsummed.value ? '' : ' summed'), () => { if (document.activeElement?.closest('.entries')) void nextTick(rememberFocus()) })
defineExpose({
  /** Somebody owes something, or nobody knows. */
  some: computed(() => orders.items.value.length > 0 || orders.error.value !== undefined || (sums.data.value?.orders ?? 0) > 0),
  stale: computed(() => [orders, sums].some((read) => read.stale.value && !read.loading.value && read.error.value === undefined)),
  failed: computed(() => outdated.value !== undefined && orders.items.value.length === 0 && !sum.value),
  retry,
})
</script>

<template>
  <Card as="section" :title="t('home.figure.waiting')">
    <template v-if="note" #description><RouterLink v-if="note.to" class="late" :to="note.to">{{ note.text }}</RouterLink><template v-else>{{ note.text }}</template></template>
    <div v-if="orders.loading.value && orders.items.value.length === 0 && !orders.error.value" class="entries" aria-hidden="true">
      <p v-for="row in 6" :key="row" class="entry"><Skeleton class="entry__name" :width="`${[9, 12, 8, 11, 10, 7][row - 1]}rem`" /><span class="entry__facts"><Skeleton width="4rem" /><Skeleton width="5rem" /></span><Skeleton class="entry__amount" width="4rem" /></p>
    </div>
    <EmptyState v-else-if="orders.error.value && orders.items.value.length === 0" kind="failed"><template #action><Button size="sm" data-action="retry" :loading="orders.loading.value" @click="retry">{{ t('ui.retry') }}</Button></template></EmptyState>
    <EmptyState v-else-if="orders.items.value.length === 0" kind="all-clear" :title="t('home.figure.noneWaiting')" />
    <template v-else>
      <!-- `role` because Safari drops a list without bullets. -->
      <TransitionGroup v-within tag="ul" class="entries" role="list" :aria-label="t('home.figure.waiting')" name="ui-list" @leave="(_row, done) => done()">
        <li v-for="order in orders.items.value" :key="order.id" class="entry">
          <span class="entry__name"><RouterLink :to="`/orders/${order.id}`">{{ order.customerName }}<span class="ui-visually-hidden">, {{ order.number }}</span></RouterLink></span>
          <span class="entry__facts"><span>{{ order.number }}</span><span :data-late="order.late || undefined">{{ when(order) }}</span></span>
          <span class="entry__amount">{{ euro(order.total) }}</span>
        </li>
        <li v-for="part in rest" :key="part.key" class="entry" data-rest>
          <span class="entry__name">{{ counted(part.late ? 'moreLate' : 'moreOrders', part.orders) }}</span>
          <span class="entry__amount">{{ euro(part.total) }}</span>
        </li>
        <li v-if="outdated || unsummed" key=" unread" class="entry" data-rest>
          <span class="entry__name" role="status">{{ t(outdated ? 'home.figure.outdated' : 'home.figure.noSum') }}</span><Button class="entry__amount" size="sm" data-action="retry" :loading="asking || trying" @click="retry">{{ t('ui.retry') }}</Button>
        </li>
        <li v-if="sum && sum.orders > 1" key=" all" class="entry" data-all>
          <span class="entry__name"><RouterLink :to="behind">{{ counted('allOrders', sum.orders) }}</RouterLink></span>
          <span class="entry__amount">{{ euro(sum.total) }}</span>
        </li>
      </TransitionGroup>
    </template>
  </Card>
</template>

<style scoped>
/* One grid for all rows: amounts and dates stand under each other. */
.entries { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) auto; margin: 0; padding: 0; font-size: var(--ui-text-sm); list-style: none; }
.entry { position: relative; display: grid; grid-column: 1 / -1; grid-template-columns: subgrid; align-content: center; align-items: baseline; column-gap: var(--ui-space-4); min-height: var(--ui-control-h); padding-block: var(--ui-space-2); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.entry__name { grid-area: 1 / 1; min-width: 0; overflow-wrap: anywhere; }
.entry__facts { grid-row: 2; display: flex; flex-wrap: wrap; column-gap: var(--ui-space-3); color: var(--ui-muted); font-size: var(--ui-text-xs); }
.entry__facts [data-late] { color: var(--ui-danger); }
.entry__amount { grid-area: 1 / 2; text-align: end; font-family: var(--ui-font-figures); font-size: var(--ui-table-figure-size); font-weight: var(--ui-weight-medium); white-space: nowrap; }
.entry:has(+ [data-all]) { border-block-end: 0; }
.entry[data-rest] { color: var(--ui-muted); }
.entry[data-rest] .entry__amount { font-weight: var(--ui-weight-normal); }
/* Ruled off the way the look rules off its tables. */
.entry[data-all] { box-sizing: content-box; padding-block: 0; border-block-start: var(--ui-table-total); border-block-end: var(--ui-table-total-end); font-weight: var(--ui-weight-semibold); }
.entry[data-all] .entry__amount { font-weight: inherit; }

@container (min-width: 28rem) {
  .entries { grid-template-columns: minmax(0, 1fr) auto auto auto; }
  .entry { padding-block: var(--ui-space-1); }
  .entry__facts { display: contents; font-size: inherit; }
  .entry__facts > * { grid-area: 1 / 2; color: var(--ui-muted); }
  .entry__facts > :last-child { grid-column: 3; }
  .entry__amount { grid-area: 1 / 4; padding-inline-start: var(--ui-space-2); }
  /* The amounts stand behind the line the look has in its tables, from the first to the sum. */
  .entry__amount::before { content: ""; display: block; position: absolute; inset-block: 0; margin-inline-start: calc(-1 * var(--ui-space-3)); border-inline-start: var(--ui-table-figure-rule); }
  .entry[data-rest] { min-height: var(--ui-control-h-sm); }
}
.late { color: inherit; text-decoration-color: var(--ui-border-strong); }
@media (hover: hover) { .late:hover { text-decoration-color: currentColor; } }
@media (pointer: coarse) { .late { display: inline-flex; align-items: center; min-height: var(--ui-touch-min); margin-block: calc((1lh - var(--ui-touch-min)) / 2); } }
/* No sum alone on the next sheet. */
@media print { .entry { break-inside: avoid; } .entry:is([data-rest], [data-all]) { break-before: avoid; } }
@media (pointer: coarse) { .entry:not([data-rest]) { min-height: var(--ui-touch-min); } }

/* The whole row is the link. */
.entry a { color: var(--ui-link-name); text-decoration-color: var(--ui-border-strong); outline: none; }
.entry a::after { content: ""; position: absolute; inset: 0 calc(-1 * var(--ui-space-2)); border-radius: var(--ui-radius-sm); }
.entry a:focus-visible::after { outline: 2px solid var(--ui-focus); outline-offset: -2px; }
@media (hover: hover) {
  .entries { isolation: isolate; }
  .entry:has(a):hover::before { content: ""; position: absolute; inset: 0 calc(-1 * var(--ui-space-2)); z-index: -1; border-radius: var(--ui-radius-sm); background: var(--ui-surface-2); }
  .entry a:hover { text-decoration-color: currentColor; }
}
</style>
