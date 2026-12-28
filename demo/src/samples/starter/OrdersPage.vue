<script setup lang="ts">
// Every order, one tab per step. The address holds tab, search, filters, period and sort, so a
// link from a customer (?customerId=) or from a colleague opens the same rows.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useLive, useLiveList } from '@/api/vue'
import { live, type Order, type OrdersFilter, type OrderStatus } from '@/fake/api'
import Badge from '../../../../ui/Badge/Badge.vue'
import Button from '../../../../ui/Button/Button.vue'
import EmptyState from '../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import type { MenuItem } from '../../../../ui/Menu/Menu.vue'
import Page from '../../../../ui/Page/Page.vue'
import PageHeader from '../../../../ui/PageHeader/PageHeader.vue'
import Skeleton from '../../../../ui/Skeleton/Skeleton.vue'
import type { TableColumn, TableKey, TableSort } from '../../../../ui/Table/Table.vue'
import Tabs from '../../../../ui/Tabs/Tabs.vue'
import FacetFilter from '../../../../ui/blocks/FacetFilter/FacetFilter.vue'
import { toFilterDocument, type FacetClause, type FacetDefinition } from '../../../../ui/blocks/FacetFilter/facets'
import RangePicker from '../../../../ui/blocks/RangePicker/RangePicker.vue'
import { anyTime, isAnyTime, rangeToConditions, type TimeRange } from '../../../../ui/blocks/RangePicker/range'
import SearchTable from '../../../../ui/blocks/SearchTable/SearchTable.vue'
import { formatCountry, formatCurrency, formatDate, formatNumber } from '../../../../ui/format'
import { daysLate, rememberList, statuses, useOrderActions } from './orders'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const { pay, ship, statusName } = useOrderActions()

const tab = computed(() => statuses.find((status) => status === route.query['tab']))
const search = ref('')
const clauses = ref<FacetClause[]>([])
const range = ref<TimeRange>({ ...anyTime })
const base = computed(() => ({ where: { and: rangeToConditions('createdAt', range.value) } }))
const filterWith = (status: OrderStatus | undefined, text?: string): OrdersFilter => toFilterDocument(clauses.value, {
  base: status === undefined ? base.value : { where: { and: [...base.value.where.and, { field: 'status', op: 'eq', value: status }] } },
  search: text, facets: facets.value,
}) as OrdersFilter

// ponytail: the names behind the ids come from one page of 100 customers; past that a project adds a names read.
const customers = useLiveList(live.customers, { sort: ['name'], limit: 100 })
const facets = computed<FacetDefinition[]>(() => [
  { key: 'customerId', label: t('starter.orders.customer'), labelOf: (id) => customers.items.value.find((customer) => customer.id === id)?.name ?? id },
  { key: 'status', label: t('starter.orders.status'), values: statuses.map((status) => ({ value: status, label: statusName.value(status) })) },
  { key: 'country', label: t('starter.orders.country'), labelOf: (code) => formatCountry(code, locale.value) },
])
const filter = computed(() => filterWith(tab.value))
const narrowed = computed(() => search.value.trim() !== '' || clauses.value.length > 0 || !isAnyTime(range.value))

const counts = useLive(live['orders.distinct'], () => ({ field: 'status' as const, filter: filterWith(undefined, search.value) }))
const countOf = (status?: OrderStatus): number | undefined => counts.data.value?.filter((entry) => status === undefined || entry.value === status).reduce((sum, entry) => sum + entry.count, 0)
const tabs = computed(() => [undefined, ...statuses].map((status) => {
  const { sort: _sort, page: _page, ...query } = route.query
  const count = countOf(status)
  return { value: status ?? 'all', label: status === undefined ? t('starter.orders.all') : statusName.value(status), to: { query: { ...query, tab: status } }, ...(count === undefined ? {} : { count }) }
}))

// The server adds up what is in the list, on its later pages too: the figure of a start page is found again here.
const sum = useLive(live.ordersSum, () => ({ filter: filterWith(tab.value, search.value) }))

const waiting = useLive(live.ordersWaiting)
const loading = computed(() => (waiting.data.value === undefined && !waiting.error.value) || (counts.data.value === undefined && !counts.error.value))
// It speaks of all orders and stays while the list is narrowed: a line that came and went would move the search field under the hand.
const subtitle = computed(() => {
  const sums = waiting.data.value
  if (sums === undefined || waiting.error.value || (countOf() === 0 && !narrowed.value)) return undefined
  if (sums.orders === 0) return t('starter.orders.nothingWaits')
  const total = formatCurrency(sums.total, locale.value, 'EUR')
  return sums.late === 0 ? t('starter.orders.waits', { total }) : t('starter.orders.waitsLate', { total, late: formatCurrency(sums.lateTotal, locale.value, 'EUR') })
})

// Each step shows the date that matters in it; only the mixed list names the step.
const columns = computed<TableColumn[]>(() => {
  const all: Record<string, TableColumn> = {
    number: { key: 'number', label: t('starter.orders.number'), figures: true, sortable: true },
    customerName: { key: 'customerName', label: t('starter.orders.customer'), sortable: true },
    createdAt: { key: 'createdAt', label: t('starter.orders.createdAt'), figures: true, sortable: true, hideOnPhone: true },
    dueAt: { key: 'dueAt', label: t('starter.orders.dueAt'), figures: true, sortable: true },
    paidAt: { key: 'paidAt', label: t('starter.orders.paidAt'), figures: true, sortable: true },
    shippedAt: { key: 'shippedAt', label: t('starter.orders.shippedAt'), figures: true, sortable: true },
    status: { key: 'status', label: t('starter.orders.status') },
    reason: { key: 'reason', label: t('starter.orders.reason') },
    total: { key: 'total', label: t('starter.orders.total'), sortable: true, align: 'end' },
  }
  const own: Record<OrderStatus, string[]> = { draft: [], open: ['dueAt'], paid: ['paidAt'], shipped: ['shippedAt'], cancelled: ['reason'] }
  return ['number', 'customerName', 'createdAt', ...(tab.value === undefined ? ['status'] : own[tab.value]), 'total'].map((key) => all[key]!)
})
// What has waited longest comes first where something has to be done.
const defaultSort = computed<TableSort>(() => (tab.value === 'open' ? { key: 'dueAt', direction: 'asc' } : tab.value === 'paid' ? { key: 'paidAt', direction: 'asc' } : { key: 'createdAt', direction: 'desc' }))

const selected = ref<TableKey[]>([])
watch(tab, () => {
  selected.value = []
  // The list of another step is a new one and reads the address: what that does not name is not carried over.
  clauses.value = []
  range.value = { ...anyTime }
  search.value = ''
})
const running = ref(false)
async function run(action: (ids: readonly string[]) => Promise<boolean>, ids: readonly TableKey[]): Promise<void> {
  if (running.value) return
  running.value = true
  if (await action(ids.map(String))) selected.value = []
  running.value = false
}
const bulk = computed(() => (tab.value === 'open' ? { action: 'payOrders', label: t('starter.orders.pay'), run: pay } : tab.value === 'paid' ? { action: 'shipOrders', label: t('starter.orders.ship'), run: ship } : undefined))

const open = (order: Order): void => void router.push({ name: 'orders.detail', params: { id: order.id } })
const rowActions = (order: Order): MenuItem[] => [
  { label: t('starter.orders.open'), icon: 'eye', to: { name: 'orders.detail', params: { id: order.id } } },
  { label: t('starter.orders.openCustomer'), icon: 'user', to: { name: 'customers.detail', params: { id: order.customerId } } },
  ...(order.status === 'open' ? [{ label: '-' }, { label: t('starter.orders.pay'), icon: 'check' as const, action: 'payOrders', run: () => void run(pay, [order.id]) }] : []),
  ...(order.status === 'paid' ? [{ label: '-' }, { label: t('starter.orders.ship'), icon: 'truck' as const, action: 'shipOrders', run: () => void run(ship, [order.id]) }] : []),
]

// Back from a record leads to the rows it was opened from.
watch(() => route.fullPath, (address) => { if (route.name === 'orders.list') rememberList(address) }, { immediate: true })
</script>

<template>
  <Page data-page="orders.list">
    <PageHeader :title="t('starter.orders.title')" :subtitle="subtitle">
      <template v-if="loading && !subtitle" #subtitle><Skeleton width="min(26rem, 100%)" /></template>
      <template #tabs><Tabs :items="tabs" :model-value="tab ?? 'all'" :label="t('starter.orders.title')" /></template>
    </PageHeader>

    <SearchTable :key="tab ?? 'all'" v-model:selected="selected" v-model:search="search" :target="live.orders" mode="cursor" :filter="filter" :columns="columns" row-key="id"
      :default-sort="defaultSort" :selectable="bulk !== undefined" :row-actions="rowActions" searchable :search-label="t('starter.orders.search')" :caption="t('starter.orders.title')" sync-query @row-click="open">
      <template #toolbar>
        <FacetFilter v-model="clauses" :facets="facets" :distinct="live['orders.distinct']" :base-filter="{ where: { and: [...base.where.and, ...(tab ? [{ field: 'status', op: 'eq', value: tab }] : [])] } }" :search="search" sync-query />
        <RangePicker v-model="range" sync-query />
      </template>
      <template #cell-customerName="{ row }"><RouterLink class="customer" :to="{ name: 'customers.detail', params: { id: row.customerId } }" @click.stop>{{ row.customerName }}</RouterLink></template>
      <template #cell-status="{ row }">
        <Badge v-if="row.late" variant="danger">{{ t('starter.orders.daysLate', { n: daysLate(row) }, daysLate(row)) }}</Badge>
        <span v-else :class="{ quiet: row.status === 'shipped' || row.status === 'cancelled' }">{{ statusName(row.status) }}</span>
      </template>
      <template #cell-dueAt="{ row }">
        <span v-if="row.dueAt">{{ formatDate(row.dueAt, locale) }}<span v-if="row.late" class="late">{{ t('starter.orders.daysLate', { n: daysLate(row) }, daysLate(row)) }}</span></span>
      </template>
      <template #cell-createdAt="{ row }">{{ formatDate(row.createdAt, locale) }}</template>
      <template #cell-paidAt="{ row }">{{ row.paidAt && formatDate(row.paidAt, locale) }}</template>
      <template #cell-shippedAt="{ row }">{{ row.shippedAt && formatDate(row.shippedAt, locale) }}</template>
      <template #cell-total="{ row }">{{ formatCurrency(row.total, locale, row.currency) }}</template>
      <template #total-customerName>{{ sum.data.value && t('starter.orders.counted', { n: formatNumber(sum.data.value.orders, locale) }, sum.data.value.orders) }}</template>
      <template #total-total>{{ sum.data.value && formatCurrency(sum.data.value.total, locale, 'EUR') }}</template>
      <template #bulk="{ selected: ids }">
        <Button v-if="bulk" size="sm" variant="primary" :data-action="bulk.action" :loading="running" @click="run(bulk.run, ids)"><template #icon><Icon name="check" /></template>{{ bulk.label }}</Button>
      </template>
      <template #empty>
        <EmptyState v-if="narrowed" :title="t('starter.orders.none')" :description="t('starter.orders.noneHint')">
          <template #action><Button :to="{ query: tab ? { tab } : {} }" @click="search = ''">{{ t('ui.clearFilters') }}</Button></template>
        </EmptyState>
        <EmptyState v-else icon="package" :title="t('starter.orders.noneYet')" :description="t('starter.orders.noneYetHint')" />
      </template>
    </SearchTable>
  </Page>
</template>

<style scoped>
.quiet { color: var(--ui-muted); }
.late { margin-inline-start: var(--ui-space-2); color: var(--ui-danger); white-space: nowrap; }
/* A link in every row, in the ink of the row: a line under it says that it leads on. A column of such lines is a grid, so
   with a mouse it waits for the pointer, as the one of the row does. */
.customer { color: inherit; text-decoration-color: var(--ui-border-strong); }
@media (hover: hover) { .customer:not(:hover) { text-decoration-line: none; } }
</style>
