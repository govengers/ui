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
import Button from '../../ui/Button/Button.vue'
import Card from '../../ui/Card/Card.vue'
import EmptyState from '../../ui/EmptyState/EmptyState.vue'
import Table, { type TableColumn } from '../../ui/Table/Table.vue'
import { formatCurrency, formatDate, formatNumber } from '../../ui/format'
import { errorText } from '../../ui/submit'
import { useBeside, useOwn } from './own'

/** `seen`: whose page stands on the screen; on the way to the next one it is the one before. */
const props = defineProps<{ id: string; seen: string }>()
const { t, locale } = useI18n({ useScope: 'global' })
const filter = computed((): OrdersFilter => ({ where: { field: 'customerId', op: 'eq', value: props.id } }))
const shown = 5
const { items, error: refused, loading: reading, stale, retry, filter: asked } = useLiveList(live.orders, { filter: filter.value, sort: ['-createdAt'], limit: shown, mode: 'cursor' })
watch(filter, value => { asked.value = value })
const sum = useLive(live.ordersSum, () => ({ filter: filter.value }))
const all = useOwn(sum, () => props.id)
const { error: unknown, stale: old } = sum
const counted = (key: string, n: number): string => t(`customers.detail.orders.${key}`, { n: formatNumber(n, locale.value) }, n)

/** A line of the account: an order, or all that came before the ones that are listed. */
type Line = Pick<Order, 'id' | 'number' | 'total' | 'currency'> & Partial<Order>
interface Account { of: string; lines: Line[]; /** What they come to was refused. */ uncounted?: boolean; sum?: { orders: number; total: number; currency: string } | undefined }
/** The orders and their sum are two reads: until both are there, there is none, or the one that stands there already. */
const complete = computed<Account | undefined>((was) => {
  const of = props.id
  const before = was?.of === of ? was : undefined
  if (!refused.value && (reading.value || stale.value || (old.value && !unknown.value))) return before
  const listed: Line[] = items.value.slice(0, shown)
  // Refused, what is left are the orders of the one before.
  if (listed.some(({ customerId }) => customerId !== of)) return undefined
  if (listed.length === 0) return refused.value ? undefined : { of, lines: [] }
  if (!all.value) return unknown.value ? { of, lines: listed, uncounted: true } : before
  if (all.value.orders < 2) return { of, lines: listed }
  const { orders, total } = all.value
  const { currency } = listed[0]!
  // In cents. A push may reach one of the two a moment earlier: where nothing is left, nothing is said.
  const cents = listed.reduce((left, order) => left - Math.round(order.total * 100), Math.round(total * 100))
  const earlier = orders - listed.length
  return { of, lines: earlier > 0 && cents > 0 ? [...listed, { id: '', number: counted('before', earlier), total: cents / 100, currency }] : listed, sum: { orders, total, currency } }
})
const { data: account, error, loading } = useBeside({ data: complete, error: refused }, () => props.id, () => props.seen)

const columns = computed((): TableColumn[] => [
  { key: 'number', label: t('customers.detail.orders.number') },
  { key: 'createdAt', label: t('customers.detail.orders.placed'), figures: true, phone: 'detail' },
  { key: 'status', label: t('customers.detail.orders.state'), phone: 'detail' },
  { key: 'total', label: t('customers.detail.orders.total'), align: 'end' },
])
const none = computed(() => !error.value && account.value?.lines.length === 0)
const statusOf = (status: OrderStatus) => t(`customers.detail.orders.status.${status}`)
</script>

<template>
  <Card class="orders" :title="t('customers.detail.orders.title')" as="section" :flush="!none">
    <EmptyState v-if="none" kind="all-clear" :title="t('customers.detail.orders.empty')" />
    <Table v-else :columns="columns" :rows="account?.lines ?? []" row-key="id" :row-to="row => row.id ? { name: 'orders.detail', params: { id: row.id } } : undefined" :row-attrs="row => ({ class: { before: !row.id } })" :loading="loading" :loading-rows="shown + 2" :phone-bar="false"
      :error="error && errorText(error, t)" :on-retry="retry" :caption="t('customers.detail.orders.title')">
      <template #cell-createdAt="{ row }">{{ row.createdAt && formatDate(row.createdAt, locale) }}</template>
      <template #cell-status="{ row }"><Badge v-if="row.late" variant="danger">{{ t('customers.detail.orders.late') }}</Badge><span v-else-if="row.status" :class="{ usual: row.status === 'shipped' }">{{ statusOf(row.status) }}</span></template>
      <template #cell-total="{ row }">{{ formatCurrency(row.total, locale, row.currency) }}</template>
      <template v-if="account?.sum" #total-number><RouterLink class="all" :to="{ name: 'orders.list', query: { customerId: seen } }">{{ counted('all', account.sum.orders) }}</RouterLink></template>
      <template v-if="account?.sum" #total-total>{{ formatCurrency(account.sum.total, locale, account.sum.currency) }}</template>
    </Table>
    <!-- These are not all of them, also when nobody can say how many there are. -->
    <p v-if="account?.uncounted" class="uncounted" role="status">{{ t('customers.detail.orders.uncounted') }} <Button size="sm" @click="sum.retry">{{ t('ui.retry') }}</Button> <Button size="sm" variant="ghost" :to="{ name: 'orders.list', query: { customerId: seen } }">{{ t('customers.detail.orders.every') }}</Button></p>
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
.uncounted { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2); padding: var(--ui-space-3) calc(var(--ui-table-inset) - var(--ui-table-out)); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.all { color: var(--ui-link-name); text-decoration-color: var(--ui-border-strong); }
.all::after { content: ""; position: absolute; inset: 0 calc(-1 * var(--ui-table-bleed)); }
@media (hover: hover) { .all:hover { text-decoration-color: currentColor; } }
</style>
