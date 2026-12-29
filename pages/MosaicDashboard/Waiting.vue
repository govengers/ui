<script setup lang="ts">
// The money that is still to come in: how much, how much of it is late, and who to ask first.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import type { LiveList } from '@/api/vue'
// In a project: import type { Order, OrdersListQuery, OrdersWaiting } from '@/api/api'
import type { Order, OrdersListQuery, OrdersWaiting } from '@/fake/api'
import ItemList from '../../ui/ItemList/ItemList.vue'
import { dayOf, daysBetween } from '../../ui/dates'
import { dueIn } from '../../ui/due'
import { formatCurrency, formatNumber } from '../../ui/format'
import { useNow } from '../../ui/now'
import type { Sentence } from './Says.vue'
import Tile from './Tile.vue'

const props = defineProps<{
  /** Open orders, the one that is due first or longest late at the top. */
  orders: LiveList<OrdersListQuery, Order>
  /** What the server adds up over all of them. */
  sums: OrdersWaiting | undefined
  /** It could not be read. */
  unread?: boolean | undefined
}>()
const { t, locale } = useI18n()
const minute = useNow()

const to = { path: '/orders', query: { tab: 'open' } }
const euro = (value: number): string => formatCurrency(value, locale.value, 'EUR')
const sentence = computed<Sentence>(() => {
  const { sums } = props
  if (!sums) return { says: t('home.mosaic.waiting.list'), to, ...(props.unread && props.orders.items.value.length > 0 && { rest: t('home.mosaic.waiting.noSum') }) }
  if (sums.orders === 0) return { says: t('home.mosaic.waiting.none'), rest: t('home.mosaic.waiting.noneRest') }
  return { says: t('home.mosaic.waiting.says', { sum: euro(sums.total) }), to, ...(sums.late > 0 ? { rest: t('home.mosaic.waiting.late', { sum: euro(sums.lateTotal) }), restTo: { path: '/orders', query: { tab: 'open', dueAt: `..${sums.at}` } } } : { rest: t('home.mosaic.waiting.onTime') }) }
})
const items = computed(() => props.orders.items.value.map((order) => {
  const day = dayOf(new Date(order.dueAt ?? order.createdAt))
  const late = order.late ? Math.max(1, daysBetween(day, dayOf(minute.value))) : 0
  return {
    id: order.id, title: order.customerName, to: `/orders/${order.id}`, end: formatCurrency(order.total, locale.value, order.currency),
    text: late ? order.number : t('home.mosaic.waiting.row', { number: order.number, when: dueIn(day, locale.value, minute.value).text }),
    ...(late ? { note: t('home.mosaic.waiting.daysLate', { count: formatNumber(late, locale.value) }, late), tone: 'danger' as const } : {}),
  }
}))
const total = computed(() => props.orders.total.value ?? 0)
</script>

<template>
  <Tile :sentence="sentence" :loading="orders.loading.value" :failed="orders.error.value !== undefined && items.length === 0">
    <ItemList v-if="orders.total.value !== 0" class="rows" :label="t('home.mosaic.waiting.list')" :items="items" :follow="false" of="open" :loading="orders.loading.value" :loading-rows="5" />
    <RouterLink v-if="total > items.length" class="more" :to="to">{{ t('home.mosaic.all', { n: formatNumber(total, locale) }) }}</RouterLink>
  </Tile>
</template>

<style scoped>
/* In a box the rows go to its edge. Where a tile is none their lines end with the text, and only the ground of a row reaches past it. */
.rows { --ui-list-p: calc(var(--ui-card-p) * var(--ui-card-box)); --ui-list-out: calc(var(--ui-space-2) * (1 - var(--ui-card-box))); margin-inline: calc(-1 * var(--ui-list-p)); }
.more { display: inline-block; margin-block-start: var(--ui-space-3); color: var(--ui-ink); font-size: var(--ui-text-sm); }
@media (pointer: coarse) { .more { display: inline-flex; align-items: center; min-width: var(--ui-touch-min); min-height: var(--ui-touch-min); margin-block-start: 0; } }
</style>
