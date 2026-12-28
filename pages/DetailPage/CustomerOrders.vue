<script setup lang="ts">
// CustomerOrders: the newest orders of this customer and, like the page of an account, what the ones before
// them come to in one line, so that the column adds up to its sum. The sum leads to all of them.
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useLive, useLiveList } from '@/api/vue'
// In a project: import { live, type Order, type OrdersFilter, type OrderStatus } from '@/api/api'
import { live, type Order, type OrdersFilter, type OrderStatus } from '@/fake/api'
import Badge from '../../ui/Badge/Badge.vue'
import Card from '../../ui/Card/Card.vue'
import EmptyState from '../../ui/EmptyState/EmptyState.vue'
import Table, { type TableColumn } from '../../ui/Table/Table.vue'
import { formatCurrency, formatDate, formatNumber } from '../../ui/format'
import { errorText } from '../../ui/submit'

const props = defineProps<{ id: string }>()
const { t, locale } = useI18n({ useScope: 'global' })
const filter = computed((): OrdersFilter => ({ where: { field: 'customerId', op: 'eq', value: props.id } }))
const shown = 5
const { items, error, loading, stale, retry, filter: asked } = useLiveList(live.orders, { filter: filter.value, sort: ['-createdAt'], limit: shown, mode: 'cursor' })
watch(filter, value => { asked.value = value })
const { data: all, error: unknown, stale: old } = useLive(live.ordersSum, () => ({ filter: filter.value }))
const counted = (key: string, n: number): string => t(`customers.detail.orders.${key}`, { n: formatNumber(n, locale.value) }, n)

/** A line of the account: an order, or all that came before the ones that are listed. */
type Line = Pick<Order, 'id' | 'number' | 'total' | 'currency'> & Partial<Order>
interface Account { lines: Line[]; sum?: { orders: number; total: number; currency: string } | undefined }
/** The orders and their sum are two reads. On the way to the next customer both stay until both are there: a sum under the orders of somebody else is wrong. */
const account = computed((was?: Account): Account => {
  if (was && was.lines.length > 0 && (stale.value || (old.value && !unknown.value))) return was
  const listed: Line[] = items.value.slice(0, shown)
  if (listed.length === 0 || (!all.value && !unknown.value)) return { lines: [] }
  if (!all.value || all.value.orders < 2) return { lines: listed }
  const { orders, total } = all.value
  const { currency } = listed[0]!
  // In cents. A push may reach one of the two a moment earlier: where nothing is left, nothing is said.
  const cents = listed.reduce((left, order) => left - Math.round(order.total * 100), Math.round(total * 100))
  const before = orders - listed.length
  return { lines: before > 0 && cents > 0 ? [...listed, { id: '', number: counted('before', before), total: cents / 100, currency }] : listed, sum: { orders, total, currency } }
})
const awaited = computed(() => !error.value && (loading.value || (items.value.length > 0 && account.value.lines.length === 0)))

const columns = computed((): TableColumn[] => [
  { key: 'number', label: t('customers.detail.orders.number') },
  { key: 'createdAt', label: t('customers.detail.orders.placed'), figures: true, phone: 'detail' },
  { key: 'status', label: t('customers.detail.orders.state'), phone: 'detail' },
  { key: 'total', label: t('customers.detail.orders.total'), align: 'end' },
])
const none = computed(() => !loading.value && !error.value && items.value.length === 0)
const statusOf = (status: OrderStatus) => t(`customers.detail.orders.status.${status}`)
</script>

<template>
  <Card class="orders" :title="t('customers.detail.orders.title')" as="section" :flush="!none">
    <EmptyState v-if="none" kind="all-clear" :title="t('customers.detail.orders.empty')" />
    <Table v-else :columns="columns" :rows="account.lines" row-key="id" :row-to="row => row.id ? { name: 'orders.detail', params: { id: row.id } } : undefined" :row-attrs="row => ({ class: { before: !row.id } })" :loading="awaited" :loading-rows="shown + 2" :phone-bar="false"
      :error="error && errorText(error, t)" :on-retry="retry" :caption="t('customers.detail.orders.title')">
      <template #cell-createdAt="{ row }">{{ row.createdAt && formatDate(row.createdAt, locale) }}</template>
      <template #cell-status="{ row }"><Badge v-if="row.late" variant="danger">{{ t('customers.detail.orders.late') }}</Badge><span v-else-if="row.status" :class="{ usual: row.status === 'shipped' }">{{ statusOf(row.status) }}</span></template>
      <template #cell-total="{ row }">{{ formatCurrency(row.total, locale, row.currency) }}</template>
      <template v-if="account.sum" #total-number><RouterLink class="all" :to="{ name: 'orders.list', query: { customerId: id } }">{{ counted('all', account.sum.orders) }}</RouterLink></template>
      <template v-if="account.sum" #total-total>{{ formatCurrency(account.sum.total, locale, account.sum.currency) }}</template>
    </Table>
  </Card>
</template>

<style scoped>
/* What nearly every row says steps back, so that the others are seen. */
.usual, .orders :deep(.before > *) { color: var(--ui-muted); }
.orders :deep(.before > *) { font-weight: var(--ui-weight-normal); }
/* Seven lines at the most: the sum ends them, and does not lie over them at the foot of the screen. */
.orders :deep(.ui-table__foot) { position: static; }
/* All of it is the link, as a row is. */
.orders :deep(.ui-table__foot > tr) { position: relative; }
.all { color: inherit; text-decoration-color: var(--ui-border-strong); outline: none; }
.all::after { content: ""; position: absolute; inset: 0 calc(-1 * var(--ui-table-bleed)); }
.all:focus-visible::after { outline: 2px solid var(--ui-focus); outline-offset: -2px; }
@media (hover: hover) { .all:hover { text-decoration-color: currentColor; } }
</style>
