<script setup lang="ts">
// The tile that leads: what is to be done today, and doing it. What was shipped leaves the list, the
// others close up, and the sentence counts along.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useLiveConnection, type LiveList } from '@/api/vue'
// In a project: import { calls, type Order, type OrdersListQuery } from '@/api/api'
import { calls, type Order, type OrdersListQuery } from '@/fake/api'
import BrandPanel from '../../ui/BrandPanel/BrandPanel.vue'
import Button from '../../ui/Button/Button.vue'
import ItemList from '../../ui/ItemList/ItemList.vue'
import { dayOf } from '../../ui/dates'
import { dueIn } from '../../ui/due'
import { formatCurrency, formatNumber } from '../../ui/format'
import { useNow } from '../../ui/now'
import { useUndo } from '../../ui/undo'
import Says, { type Sentence } from './Says.vue'

const props = defineProps<{
  /** Paid orders, the one that has waited longest first. */
  orders: LiveList<OrdersListQuery, Order>
  /** No order was ever placed. */
  blank: boolean
}>()
const { t, locale } = useI18n()
const connection = useLiveConnection()
const { change } = useUndo()
const minute = useNow()

const to = { path: '/orders', query: { tab: 'paid' } }
const total = computed(() => props.orders.total.value)
/** "today", "3 days ago", after a week the date. */
const when = (at: string | null): string => (at ? dueIn(dayOf(new Date(at)), locale.value, minute.value).text : '')
const items = computed(() => props.orders.items.value.map((order) => ({
  id: order.id, title: order.customerName, to: `/orders/${order.id}`, number: order.number,
  text: t('home.mosaic.toShip.row', { number: order.number, when: when(order.paidAt) }), end: formatCurrency(order.total, locale.value, order.currency),
})))
const sentence = computed<Sentence>(() => {
  if (total.value === undefined) return { says: t('home.mosaic.toShip.list'), to }
  if (total.value === 0) return props.blank
    ? { says: t('home.mosaic.toShip.noOrders'), rest: t('home.mosaic.toShip.noOrdersRest') }
    : { says: t('home.mosaic.toShip.none'), rest: t('home.mosaic.toShip.noneRest') }
  const first = props.orders.items.value[0]
  return { says: t('home.mosaic.toShip.says', { count: formatNumber(total.value, locale.value) }, total.value), rest: first && t('home.mosaic.toShip.since', { when: when(first.paidAt) }), to }
})
const more = computed(() => (total.value ?? 0) - items.value.length)

const shipping = ref<string[]>([])
async function ship({ id, number }: { id: string; number: string }): Promise<void> {
  if (shipping.value.includes(id)) return
  shipping.value.push(id)
  await change({
    text: t('home.mosaic.toShip.shipped', { number }),
    do: () => connection.value.call(calls.shipOrders, {}, { ids: [id] }),
    // The demo's server keeps the rows as they were. In a project: the call that takes it back.
    undo: ({ undo }) => connection.value.call(calls.undo, {}, { undo }),
  })
  shipping.value = shipping.value.filter((other) => other !== id)
}
</script>

<template>
  <section class="to-ship" :aria-label="t('home.mosaic.toShip.list')">
    <!-- With nothing to do the look has its drawing there. -->
    <BrandPanel :plain="total !== 0" :shape="total === 0 ? 'band' : 'panel'">
      <Says leads :sentence="sentence" :loading="orders.loading.value" />
      <ItemList v-if="total !== 0" class="to-ship__rows" :label="t('home.mosaic.toShip.list')" :items="items" :follow="false" of="paid" :loading="orders.loading.value" :loading-rows="3" :error="orders.error.value && t('ui.emptyFailed')">
        <template #action="{ item }"><Button size="sm" data-action="shipOrders" :aria-label="t('home.mosaic.toShip.shipOne', { number: item.number })" :loading="shipping.includes(item.id)" @click="ship(item)">{{ t('home.mosaic.toShip.ship') }}</Button></template>
      </ItemList>
      <Button v-if="blank && total === 0" class="to-ship__next" to="/customers">{{ t('home.mosaic.toShip.customers') }}</Button>
      <RouterLink v-else-if="more > 0" class="to-ship__more" :to="to">{{ t('home.mosaic.more', { n: formatNumber(more, locale) }) }}</RouterLink>
    </BrandPanel>
  </section>
</template>

<style scoped>
.to-ship { display: grid; min-width: 0; border-radius: var(--ui-radius-card); overflow: clip; & > :deep(.ui-brand-panel) { border-radius: inherit; } }
/* The text of the rows stands under the sentence, and what lies under a row reaches past it. */
.to-ship__rows { --ui-list-p: var(--ui-brand-p); margin-inline: calc(-1 * var(--ui-brand-p)); padding-block-start: var(--ui-space-4); }
/* What went wrong stands as near to its heading as in the other tiles. */
.to-ship__rows:has(> .ui-item-list__none) { padding-block-start: 0; }
.to-ship__more { align-self: start; font-size: var(--ui-text-sm); }
@media (pointer: coarse) { .to-ship__more { display: inline-flex; align-items: center; min-height: var(--ui-touch-min); } }
.to-ship__next { align-self: start; margin-block-start: var(--ui-space-4); }
</style>
