<script setup lang="ts">
// Every sales order, for the question "where is my order?": the row within two seconds and the honest
// date in the same glance. Tab, search, filters, sort and the open order stand in the address.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useLive, useLivePair } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import type { TableColumn, TableKey } from '../../../../../ui/Table/Table.vue'
import Tabs from '../../../../../ui/Tabs/Tabs.vue'
import { toast } from '../../../../../ui/Toast/toast'
import DetailDrawer from '../../../../../ui/blocks/DetailDrawer/DetailDrawer.vue'
import FacetFilter from '../../../../../ui/blocks/FacetFilter/FacetFilter.vue'
import { chipText, toFilterDocument, type FacetClause, type FacetDefinition } from '../../../../../ui/blocks/FacetFilter/facets'
import SearchTable from '../../../../../ui/blocks/SearchTable/SearchTable.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { itemOf, products } from '../data/catalogue'
import ShipDate from '../ShipDate.vue'
import { useWords } from '../words'
import { downloads, live, type FilterOf } from '../world'
import type { SalesRow } from '../world/rows'
import OrderLook from './OrderLook.vue'
import PromiseDates from './PromiseDates.vue'
import { useOrders } from './useOrders'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const words = useWords()
const pair = useLivePair()

// ---- which orders ----
const tabs = {
  open: { field: 'status', value: 'confirmed' }, late: { field: 'state', value: 'late' }, ready: { field: 'state', value: 'ready' },
  drafts: { field: 'state', value: 'draft' }, shipped: { field: 'state', value: 'shipped' }, cancelled: { field: 'state', value: 'cancelled' },
} as const
type Tab = keyof typeof tabs
const tab = computed<Tab>(() => (Object.keys(tabs) as Tab[]).find((key) => key === route.query['tab']) ?? 'open')
const search = ref('')
const clauses = ref<FacetClause[]>([])
const facets = computed<FacetDefinition[]>(() => [
  { key: 'customerName', label: t('erp.order.customer') },
  { key: 'items', label: t('erp.order.item'), array: true, values: products.map((value) => ({ value, label: itemOf(value).name })) },
])
const base = computed(() => ({ where: { and: [{ field: tabs[tab.value].field, op: 'eq' as const, value: tabs[tab.value].value }] } }))
const filterWith = (text?: string): FilterOf<'sales'> => toFilterDocument(clauses.value, { base: base.value, search: text, facets: facets.value }) as FilterOf<'sales'>
const filter = computed(() => filterWith())
const narrowed = computed(() => search.value.trim() !== '' || clauses.value.length > 0)

const states = useLive(live['sales.distinct'], () => ({ field: 'state' as const, filter: toFilterDocument(clauses.value, { search: search.value, facets: facets.value }) as FilterOf<'sales'> }))
const countOf = (key: Tab): number | undefined => states.data.value?.filter(({ value }) => (key === 'open' ? !['draft', 'shipped', 'cancelled'].includes(String(value)) : value === tabs[key].value)).reduce((sum, { count }) => sum + count, 0)
const items = computed(() => (Object.keys(tabs) as Tab[]).filter((key) => key !== 'cancelled' || tab.value === key || (countOf(key) ?? 0) > 0).map((key) => {
  const { page: _page, item: _item, ...query } = route.query
  const count = countOf(key)
  return { value: key, label: t(`erp.order.tab.${key}`), to: { query: { ...query, tab: key === 'open' ? undefined : key } }, ...(count === undefined ? {} : { count }) }
}))

const overview = useLive(live.overview)
const line = computed(() => {
  if (overview.data.value === undefined) return undefined
  const { open, late } = overview.data.value
  return `${words.value.say('erp.order.open', { total: open.total }, open.orders)} ${open.orders === 0 ? '' : late.orders === 0 ? t('erp.order.onTime') : t('erp.order.lateOfThem', { n: late.orders }, late.orders)}`
})

const columns = computed<TableColumn[]>(() => [
  { key: 'id', label: t('erp.order.number'), sortable: true, hideOnPhone: true },
  { key: 'customerName', label: t('erp.order.customer'), sortable: true },
  { key: 'contents', label: t('erp.order.contents'), hideOnPhone: true },
  ...(tab.value === 'drafts' ? [{ key: 'wanted', label: t('erp.order.wanted'), sortable: true }] : [{ key: 'promised', label: t('erp.order.promised'), sortable: true, hideOnPhone: tab.value !== 'shipped' && tab.value !== 'cancelled' }]),
  ...(tab.value === 'open' || tab.value === 'late' ? [{ key: 'ships', label: t('erp.order.ships'), sortable: true }] : []),
  { key: 'total', label: t('erp.order.total'), sortable: true, align: 'end' },
])

// ---- what to do with them ----
const shown = ref<SalesRow[]>([])
const selected = ref<TableKey[]>([])
watch(tab, () => { selected.value = [] })
const promised = ref<SalesRow[]>([])
const promising = ref(false)
function promise(orders: SalesRow[]): void {
  promised.value = orders
  promising.value = true
}
const { ship, menu } = useOrders(promise)
/** The rows as they are filtered now, for a spreadsheet. */
async function exportRows(): Promise<void> {
  try {
    const { blob } = await pair.value.client.download(downloads.sales, { filter: filterWith(search.value), format: 'csv' })
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `${t('erp.order.file')}.csv` })
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href))
  } catch {
    toast({ message: t('erp.order.exportFailed'), variant: 'danger' })
  }
}

/** The open order stands in the address: a link and the search open it, Back closes it. */
const open = computed<TableKey | null>({
  get: () => (typeof route.query['item'] === 'string' ? route.query['item'] : null),
  set: (id) => void router[open.value === null ? 'push' : 'replace']({ query: { ...route.query, item: id === null ? undefined : String(id) } }),
})
const looked = computed(() => shown.value.find((order) => order.id === open.value))
/** An order that has just been shipped leaves the list, not the screen: it keeps its name there. */
const title = computed<string>((before) => (looked.value !== undefined ? `${looked.value.id}, ${looked.value.customerName}` : before?.startsWith(String(open.value)) ? before : String(open.value ?? '')))
/** At its foot the same steps as in the menu of its row, the main one at the end. */
const steps = computed(() => (looked.value === undefined ? [] : [...menu.value(looked.value)].reverse()))

useShortcuts(() => t('erp.order.title'), () => [
  { keys: '/', label: t('erp.order.keySearch'), run: () => document.querySelector<HTMLInputElement>('[data-page="sales.list"] input[type="search"]')?.focus() },
])
</script>

<template>
  <Page data-page="sales.list">
    <PageHeader :title="t('erp.order.title')" :actions="[{ label: t('erp.order.export'), icon: 'download', folded: true, run: () => void exportRows() }]">
      <template v-if="line || !overview.error.value" #subtitle>{{ line }}<Skeleton v-if="!line" width="min(100%, 26rem)" /></template>
      <template #tabs><Tabs :items="items" :model-value="tab" :label="t('erp.order.title')" /></template>
    </PageHeader>

    <SearchTable :key="tab" v-model:selected="selected" v-model:search="search" :target="live.sales" :filter="filter" :columns="columns" row-key="id" :default-sort="{ key: tab === 'drafts' ? 'wanted' : 'promised', direction: tab === 'shipped' ? 'desc' : 'asc' }"
      :selectable="tab === 'late'" :row-actions="menu" searchable :search-label="t('erp.order.search')" :caption="t('erp.order.title')" sync-query @rows="shown = $event" @row-click="open = $event.id">
      <template #toolbar><FacetFilter v-model="clauses" :facets="facets" :distinct="live['sales.distinct']" :base-filter="base" :search="search" sync-query /></template>
      <template #cell-customerName="{ row }"><span class="who">{{ row.customerName }}<span class="short">{{ row.id }}</span></span></template>
      <template #cell-contents="{ row }"><span class="contents">{{ row.contents }}</span></template>
      <template #cell-promised="{ row }">{{ row.promised && words.day(row.promised) }}</template>
      <template #cell-wanted="{ row }">{{ row.wanted && words.day(row.wanted) }}</template>
      <template #cell-ships="{ row }"><ShipDate :date="row.ships" :late="row.daysLate" :ready="row.state === 'ready'" /></template>
      <template #cell-total="{ row }">{{ words.money(row.total) }}</template>
      <template #bulk="{ selected: ids }"><Button size="sm" variant="primary" @click="promise(shown.filter((order) => ids.includes(order.id)))"><template #icon><Icon name="calendar" /></template>{{ t('erp.shortages.promise') }}</Button></template>
      <template #empty>
        <EmptyState v-if="narrowed" :query="search" :filters="clauses.map((clause) => chipText(facets.find((facet) => facet.key === clause.key)!, clause, t, locale))">
          <template #action><Button :to="{ query: tab === 'open' ? {} : { tab } }" @click="search = ''">{{ t('ui.clearFilters') }}</Button></template>
        </EmptyState>
        <EmptyState v-else kind="first-use" :icon="tab === 'late' ? 'circle-check' : undefined" :title="t(`erp.order.empty.${tab}`)" />
      </template>
    </SearchTable>

    <DetailDrawer v-model="open" :ids="shown.map((order) => order.id)" :target="live['sales.item']" :title="title">
      <template #default="{ item, error }">
        <EmptyState v-if="error" kind="not-found" :title="t('erp.order.gone', { order: open })" :description="t('erp.order.goneText')" />
        <OrderLook v-else-if="item" :order="item" />
        <Skeleton v-else :lines="6" />
      </template>
      <template v-if="steps.length > 0" #actions>
        <Button v-for="step in steps" :key="step.label" :variant="step.danger ? 'secondary' : 'primary'" :data-action="step.action" @click="step.run?.()">{{ step.label }}</Button>
      </template>
    </DetailDrawer>
    <PromiseDates v-model="promising" :orders="promised.map((order) => ({ id: order.id, customer: order.customerName, promised: order.promised!, ships: order.ships! }))" @done="selected = []" />
  </Page>
</template>

<style scoped>
.who { display: inline-flex; flex-wrap: wrap; column-gap: var(--ui-space-2); font-weight: var(--ui-weight-medium); }
/* As a card the number stands beside its customer. */
.short { display: none; white-space: nowrap; color: var(--ui-muted); font-weight: var(--ui-weight-normal); }
@container (max-width: 48rem) { .short { display: inline; } }
.contents { color: var(--ui-ink-2); }
</style>
