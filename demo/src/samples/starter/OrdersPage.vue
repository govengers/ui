<script setup lang="ts">
// Every order, one tab per step, built like the ListPage recipe: a preview beside the list, the filters, the
// order and the page in the address, so a link from a customer (?customerId=) or from a colleague opens the
// same rows. What an order is made of lives in orders.list.ts; a new one goes on at its own page.
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch, type ComponentPublicInstance } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useLive, useLiveList } from '@/api/vue'
import { live, type Order, type OrdersFilter, type OrderStatus } from '@/fake/api'
import Badge from '../../../../ui/Badge/Badge.vue'
import Button from '../../../../ui/Button/Button.vue'
import EmptyState from '../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import Page from '../../../../ui/Page/Page.vue'
import PageHeader, { type PageAction } from '../../../../ui/PageHeader/PageHeader.vue'
import Skeleton from '../../../../ui/Skeleton/Skeleton.vue'
import type { TableKey } from '../../../../ui/Table/Table.vue'
import Tabs from '../../../../ui/Tabs/Tabs.vue'
import { toast } from '../../../../ui/Toast/toast'
import DetailDrawer from '../../../../ui/blocks/DetailDrawer/DetailDrawer.vue'
import FacetFilter from '../../../../ui/blocks/FacetFilter/FacetFilter.vue'
import { toFilterDocument, type FacetClause, type FilterDocument } from '../../../../ui/blocks/FacetFilter/facets'
import SearchTable from '../../../../ui/blocks/SearchTable/SearchTable.vue'
import type { Walk } from '../../../../ui/blocks/SearchTable/useWalk'
import { formatCountry, formatCurrency } from '../../../../ui/format'
import { useShortcuts } from '../../../../ui/shortcuts'
import { messages } from '../../../../pages/DetailPage/messages'
import NewOrder from '../../../../pages/DetailPage/NewOrder.vue'
import OrderDay from './OrderDay.vue'
import OrderNext from './OrderNext.vue'
import OrderPreview from './OrderPreview.vue'
import { daysLate, statuses, useOrderActions } from './orders'
import { columns, defaultSort, facets, rowActions, type Names } from './orders.list'

// The new order is that of the customer's page, and so are its words.
const { t, locale } = useI18n({ useScope: 'global', messages })
const route = useRoute()
const router = useRouter()
const { pay, ship, next, remind, statusName } = useOrderActions()

const tab = computed(() => statuses.find((status) => status === route.query['tab']))
const search = ref('')
const clauses = ref<FacetClause[]>([])

// ponytail: the names behind the ids come from one page of 100 customers; past that a project adds a names read.
const customers = useLiveList(live.customers, { sort: ['name'], limit: 100 })
const names: Names = {
  customer: (id) => customers.items.value.find((customer) => customer.id === id)?.name ?? id,
  country: (code) => formatCountry(code, locale.value),
  status: (status) => statusName.value(status),
  money: (value) => formatCurrency(value, locale.value, 'EUR', Number.isInteger(value) ? { maximumFractionDigits: 0 } : {}),
}
const rows = shallowRef<Order[]>([])
const facetList = computed(() => facets(t, names, tab.value))
/** A filter leaves the orders of one customer: the name in every row would say it again. Not before the rows on screen are theirs. */
const oneCustomer = computed(() => {
  const only = clauses.value.find(({ key, values, negate }) => key === 'customerId' && values.length === 1 && !negate)
  return only !== undefined && rows.value.every(({ customerId }) => customerId === only.values[0])
})

const only = (status: OrderStatus | undefined): FilterDocument => (status === undefined ? {} : { where: { and: [{ field: 'status', op: 'eq', value: status }] } })
const filter = computed(() => toFilterDocument(clauses.value, { base: only(tab.value), facets: facetList.value }) as OrdersFilter)
/** What the filters and the search leave of these. */
const searched = (base: FilterDocument) => toFilterDocument(clauses.value, { base, search: search.value, facets: facetList.value }) as OrdersFilter

const counts = useLive(live['orders.distinct'], () => ({ field: 'status' as const, filter: searched({}) }))
const countOf = (status?: OrderStatus): number | undefined => counts.data.value?.filter((entry) => status === undefined || entry.value === status).reduce((sum, entry) => sum + entry.count, 0)
// The filters go along to another step, but not one for the status, nor the order, the page and what is open.
const tabs = computed(() => [undefined, ...statuses].map((status) => ({
  value: status ?? 'all', label: status === undefined ? t('starter.orders.all') : statusName.value(status), count: countOf(status),
  to: { query: { ...route.query, tab: status, status: undefined, 'status.not': undefined, sort: undefined, page: undefined, item: undefined } },
})))
/** Before the first order there is nothing to search or to filter: known once the read has answered for no filter at all. */
const firstUse = ref(false)
watch([counts.data, counts.stale], () => {
  if (!counts.stale.value) firstUse.value = counts.data.value?.length === 0 && clauses.value.length === 0 && search.value === ''
}, { flush: 'post' })

/** The sum of a step or of what somebody filtered. Drafts, what was cancelled and what was paid long ago come to nothing together. */
const summed = computed(() => tab.value !== undefined || clauses.value.length > 0)
// The server adds up what is in the list, on its later pages too: the figure of a start page is found again here.
const sum = useLive(live.ordersSum, () => ({ filter: searched(only(tab.value)) }))
const late = useLive(live.ordersSum, () => ({ filter: searched({ where: { and: [{ field: 'late', op: 'eq', value: true }] } }) }))
const money = (value: number): string => formatCurrency(value, locale.value, 'EUR')
/** What one opens the orders for, whatever step is chosen. Beside the orders that wait the foot has the amounts, so there it counts. */
const waiting = useLive(live.ordersWaiting)
const sentence = computed(() => {
  const open = waiting.data.value
  if (!open) return undefined
  if (open.orders === 0) return t('starter.orders.allPaid')
  // Of the rows that stand below, whatever filter they are left from.
  if (tab.value === 'open' && late.data.value && sum.data.value?.orders) return t('starter.orders.late', late.data.value.orders)
  return t(open.late > 0 ? 'starter.orders.toCome' : 'starter.orders.toComeInTime', { total: money(open.total), late: money(open.lateTotal) })
})
const lateText = (order: Order): string => t('starter.orders.daysLate', { n: daysLate(order) }, daysLate(order))

// ---- the rows on screen, the one shown beside them, and the ticked ones ----
const list = useTemplateRef<ComponentPublicInstance & { walk: Walk<Order> }>('list')
const listElement = (): HTMLElement | undefined => list.value?.$el
const open = ref<TableKey | null>(null)
const selected = ref<TableKey[]>([])
watch(tab, () => {
  // The list of another step is a new one and reads the address: what that does not name is not carried over.
  selected.value = []
  clauses.value = []
  search.value = ''
})

const running = ref(false)
const bulk = computed(() => (tab.value === 'open' ? { action: 'payOrders', icon: 'check' as const, label: t('starter.orders.pay'), run: pay } : tab.value === 'paid' ? { action: 'shipOrders', icon: 'truck' as const, label: t('starter.orders.ship'), run: ship } : undefined))
async function runBulk(): Promise<void> {
  const ids = selected.value.map(String)
  const step = tab.value
  const at = Math.max(0, rows.value.findIndex(({ id }) => ids.includes(id)))
  running.value = true
  const done = await bulk.value?.run(ids, ids.length === 1 ? rows.value.find(({ id }) => id === ids[0])?.number : undefined)
  running.value = false
  // What was ticked meanwhile, here or in another step, was not part of it.
  if (!done || step !== tab.value) return
  selected.value = selected.value.filter((key) => !ids.includes(String(key)))
  // The bar has gone, and with it the button that was pressed: on to the row in their place.
  await nextTick()
  const stops = [...(listElement()?.querySelectorAll<HTMLElement>('[data-key] [data-stop]') ?? [])]
  if (document.activeElement === document.body) stops[Math.min(at, stops.length - 1)]?.focus()
}

// A new one is a draft. What it needs next is on its own page, and Back leads to this list as it was.
const ordering = ref(false)
async function ordered({ id, number }: Order): Promise<void> {
  await router.push(detail(id))
  toast({ message: t('customers.detail.order.created', { number }), variant: 'success' })
}
// Beside an open order its next step is the main one on the page.
const headerActions = computed((): PageAction[] => [{ label: t('customers.detail.order.new'), icon: 'plus', primary: open.value === null, action: 'createOrder', run: () => { ordering.value = true } }])

const detail = (id: string) => ({ name: 'orders.detail', params: { id } })
const rowMenu = rowActions(t, { next, remind })
useShortcuts(() => t('starter.orders.title'), () => [{ keys: '/', label: t('starter.orders.search'), run: () => listElement()?.querySelector<HTMLElement>('input[type="search"]')?.focus() }, { keys: 'c', label: t('customers.detail.order.new'), run: () => { ordering.value = true } }])
</script>

<template>
  <Page data-page="orders.list">
    <PageHeader :title="t('starter.orders.title')" :subtitle="firstUse ? undefined : sentence" :actions="firstUse ? [] : headerActions">
      <template v-if="waiting.loading.value" #subtitle><Skeleton width="min(26rem, 100%)" /></template>
      <template v-else-if="tab !== 'open' && waiting.data.value?.orders" #subtitle><RouterLink :to="{ query: { tab: 'open' } }">{{ sentence }}</RouterLink></template>
      <template v-if="!firstUse" #tabs><Tabs :items="tabs" :model-value="tab ?? 'all'" :label="t('starter.orders.title')" /></template>
    </PageHeader>

    <EmptyState v-if="firstUse" kind="first-use" :title="t('starter.orders.noneYet')" :description="t('starter.orders.noneYetHint')">
      <template #action>
        <Button v-if="customers.items.value.length > 0" variant="primary" data-action="createOrder" @click="ordering = true"><template #icon><Icon name="plus" /></template>{{ t('customers.detail.order.new') }}</Button>
        <Button v-else :to="{ name: 'customers.list' }">{{ t('starter.orders.toCustomers') }}</Button>
      </template>
    </EmptyState>
    <DetailDrawer v-else v-model="open" :walk="list?.walk" :item="list?.walk.row" :target="live['orders.item']" :title="order => t('starter.order.title', { number: order.number })" :to="id => detail(String(id))" sync-query>
      <template #list="{ beside }">
        <!-- Beside the list a press on a row shows it there, with all that its menu has: the names get the room of the menus.
             Where there is no room for that, a press leads to the order. -->
        <SearchTable :key="tab ?? 'all'" ref="list" v-model:selected="selected" v-model:search="search" :target="live.orders" way="orders" :filter="filter" :columns="columns(t, tab, oneCustomer)" row-key="id" :default-sort="defaultSort(tab)"
          :open="beside || open !== null ? open : undefined" :row-to="row => detail(row.id)" :row-actions="beside && open !== null ? undefined : rowMenu" :selectable="bulk !== undefined" :noun="n => t('starter.orders.noun', n)" :search-label="t('starter.orders.search')" :caption="t('starter.orders.title')" :empty-title="t(`starter.orders.empty.${tab ?? 'all'}`)"
          searchable sync-query @update:open="id => (open = id ?? null)" @rows="items => (rows = items)">
          <template #toolbar><FacetFilter v-model="clauses" :facets="facetList" :distinct="live['orders.distinct']" :base-filter="only(tab)" :search="search" sync-query /></template>
          <!-- On a phone the customer is what one looks for: the name stands in the first line and the number in the second. -->
          <template #cell-number="{ row }"><span v-if="!oneCustomer" class="narrow name">{{ row.customerName }}</span> <span :class="{ wide: !oneCustomer }">{{ row.number }}</span></template>
          <template #cell-customerName="{ row }"><span class="wide long">{{ row.customerName }}</span><span class="narrow number">{{ row.number }}</span></template>
          <template #cell-createdAt="{ row }"><OrderDay :at="row.createdAt" /></template>
          <template #cell-status="{ row }"><Badge v-if="row.late" variant="danger">{{ lateText(row) }}</Badge><span v-else :class="{ usual: row.status === 'shipped' }">{{ statusName(row.status) }}</span></template>
          <template #cell-dueAt="{ row }"><span :class="{ wide: row.late }"><span class="narrow">{{ t('starter.orders.dueAt') }}&nbsp;</span><OrderDay :at="row.dueAt" /></span><span v-if="row.late" class="late">{{ lateText(row) }}</span></template>
          <template #cell-paidAt="{ row }"><span class="narrow">{{ t('starter.orders.paidAt') }}&nbsp;</span><OrderDay :at="row.paidAt" /><span v-if="row.held && row.status === 'paid'" class="held">{{ t('starter.orders.held') }}</span></template>
          <template #cell-shippedAt="{ row }"><span class="narrow">{{ t('starter.orders.shippedAt') }}&nbsp;</span><OrderDay :at="row.shippedAt" /></template>
          <template #cell-total="{ row }">{{ formatCurrency(row.total, locale, row.currency) }}</template>
          <template v-if="tab === 'open' && late.data.value?.orders" #total-dueAt><span class="overdue">{{ t('starter.orders.ofItLate', { total: money(late.data.value.total) }) }}</span></template>
          <template v-if="summed" #total-total>{{ sum.data.value && money(sum.data.value.total) }}</template>
          <template #bulk><Button v-if="bulk" size="sm" variant="primary" :data-action="bulk.action" :loading="running" @click="runBulk"><template #icon><Icon :name="bulk.icon" /></template>{{ bulk.label }}</Button></template>
        </SearchTable>
      </template>
      <template #status="{ item }"><Badge v-if="item.late" variant="danger">{{ lateText(item) }}</Badge><Badge v-else-if="item.held && item.status === 'paid'" variant="warning">{{ t('starter.orders.held') }}</Badge><Badge v-else-if="item.status === 'draft' || item.status === 'cancelled'">{{ statusName(item.status) }}</Badge></template>
      <template #default="{ item }"><OrderPreview :order="item" /></template>
      <template #actions="{ item }"><Button v-if="item.late" @click="remind(item)"><template #icon><Icon name="mail" /></template>{{ t('starter.orders.remindShort') }}</Button><OrderNext v-if="next(item)" :order="item" :next="next" /></template>
    </DetailDrawer>

    <NewOrder v-model="ordering" @created="ordered" />
  </Page>
</template>

<style scoped>
.narrow { display: none; }
.usual { color: var(--ui-muted); }
/* It takes a second line before a column has to go, and is never cut: beside an open order one line cut more than half of the names. */
.long { display: block; min-width: 14ch; white-space: normal; overflow-wrap: anywhere; }
.late, .held { margin-inline-start: var(--ui-space-2); }
.held { font-family: var(--ui-font-sans); color: var(--ui-warning-ink); white-space: nowrap; }
.late, .overdue { font-family: var(--ui-font-sans); color: var(--ui-danger); white-space: nowrap; }
@container (max-width: 34rem) {
  .narrow { display: inline; }
  .wide.wide { display: none; }
  .late { margin: 0; }
  .name { font-family: var(--ui-font-sans); white-space: normal; }
  .number { font-family: var(--ui-font-figures); }
}
</style>
