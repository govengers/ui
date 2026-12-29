<script setup lang="ts">
// Every sales order, for the question "where is my order?": the row within two seconds and the honest
// date in the same glance. Tab, search, filters, sort and the open order stand in the address.
import { computed, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useLive, useLiveList, useLivePair } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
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
  const { page: _page, item: _item, sort, ...rest } = route.query
  // Only what every tab has a column for: another order would be one that nobody can see.
  const query = typeof sort === 'string' && /^-?(id|customerName|total)$/.test(sort) ? { ...rest, sort } : rest
  const count = countOf(key)
  return { value: key, label: t(`erp.order.tab.${key}`), to: { query: { ...query, tab: key === 'open' ? undefined : key } }, ...(count === undefined ? {} : { count }) }
}))

const overview = useLive(live.overview)
const line = computed(() => {
  if (overview.data.value === undefined) return undefined
  const { open, late } = overview.data.value
  // How many there are stands on the tabs, and that there is none under them.
  return open.orders === 0 ? '' : [words.value.say('erp.order.worth', { total: open.total }), late.orders === 0 ? t('erp.order.onTime') : words.value.say('erp.order.lateOfIt', { total: late.total })].join(' ')
})
/** About as long as the sentence on its way: the lines it will take are held, and nothing moves when it comes. */
const expected = computed(() => [words.value.say('erp.order.worth', { total: 100000 }), words.value.say('erp.order.lateOfIt', { total: 10000 })].join(' '))

/** Of an order that leaves in parts the one the row is about, late or packed; else the day of each that is still to leave. */
const inParts = ({ trucks, daysLate, state }: SalesRow): boolean => trucks.length > 1 && (daysLate > 0 || state === 'ready')
const daysOf = (row: SalesRow, which: 'promised' | 'ships'): string => (inParts(row) || row.trucks.length < 2 ? words.value.day(row[which]!) : words.value.list(row.trucks.filter(({ gone }) => !gone).map((truck) => words.value.day(truck[which]))))
/** Found by the number of the customer, whose column has no room everywhere: the row says why it is here. */
const foundBy = ({ reference }: SalesRow): boolean => search.value.trim() !== '' && reference?.toLowerCase().includes(search.value.trim().toLowerCase()) === true
/** Where it does stand, when what was searched for is not here: a customer asks for what left yesterday, and that is no spelling mistake. */
const elsewhere = computed(() => items.value.find(({ value, count = 0 }) => value !== tab.value && count > 0))
/** What has left or was called off has its day: the promise is history. */
const over = computed(() => tab.value === 'shipped' || tab.value === 'cancelled')
const columns = computed<TableColumn[]>(() => [
  { key: 'id', label: t('erp.order.number'), width: '6.25rem', sortable: true, hideOnPhone: true },
  { key: 'customerName', label: t('erp.order.customer'), sortable: true, kind: 'text', wrap: true },
  ...(tab.value === 'drafts' ? [{ key: 'wanted', label: t('erp.order.wanted'), width: '6.75rem', sortable: true, kind: 'date' as const, hideOnPhone: true }, { key: 'earliest', label: t('erp.why.earliestHead'), width: '13.25rem', sortable: true, kind: 'date' as const }] : over.value ? [{ key: 'closedAt', label: t(`erp.sales.${tab.value}`), width: '10.5rem', sortable: true, kind: 'date' as const }] : [{ key: 'promised', label: t('erp.order.promised'), width: '6.25rem', sortable: true, kind: 'date' as const }]),
  ...(tab.value === 'open' || tab.value === 'late' ? [{ key: 'ships', label: t('erp.order.ships'), width: '10rem', sortable: true, kind: 'date' as const, phone: 'figure' as const }] : []),
  // What the caller asks for stands beside his name; what else is known of it comes after.
  { key: 'reference', label: t('erp.order.reference'), width: '8rem', hideOnPhone: true, from: 60 },
  { key: 'contents', label: t('erp.order.contents'), width: '11rem', hideOnPhone: true, wrap: true, from: 56 },
  { key: 'total', label: t('erp.order.total'), width: '6.5rem', sortable: true, align: 'end', ...(tab.value === 'open' || tab.value === 'late' ? { phone: 'detail' as const } : {}) },
])

// ---- what to do with them ----
const list = useTemplateRef('list')
const selected = ref<TableKey[]>([])
watch(tab, () => { selected.value = [] })
/** A ticked order stays ticked when a search or another page takes its row away, and its new date is asked for with the others. */
const seen = shallowRef(new Map<TableKey, SalesRow>())
const see = (rows: SalesRow[]): void => { seen.value = new Map([...seen.value, ...rows.map((row) => [row.id, row] as const)]) }
const asked = ref<string[]>([])
const those = (): FilterOf<'sales'> => ({ where: { and: [{ field: 'id', op: 'in', value: [...new Set([...selected.value.map(String), ...asked.value])] }] } })
/** As they are now: what has happened since somebody ticked them may have made one of them on time again. */
const now = useLiveList(live.sales, { filter: those(), limit: 100 })
watch([selected, asked], () => { now.filter.value = those() })
const promised = computed(() => asked.value.flatMap((id) => now.items.value.find((order) => order.id === id) ?? seen.value.get(id) ?? []))
const promising = ref(false)
function promise(orders: readonly string[]): void {
  asked.value = [...orders]
  promising.value = true
}
const { menu } = useOrders((orders) => promise(orders.map(({ id }) => id)))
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

const open = ref<TableKey | null>(null)
/** At its foot the one thing to do with it, beside the way to all of it. What takes an order away is in the menu of its row and of its page. */
const steps = (order: SalesRow) => menu.value(order).filter((step) => step.primary)
const pageOf = (id: TableKey) => ({ name: 'sales.detail', params: { id: String(id) } })
const fresh = pageOf('new')

useShortcuts(() => t('erp.order.title'), () => [
  { keys: '/', label: t('erp.order.keySearch'), run: () => document.querySelector<HTMLInputElement>('[data-page="sales.list"] input[type="search"]')?.focus() },
  { keys: 'n', label: t('erp.draft.title'), run: () => void router.push(fresh) },
])
</script>

<template>
  <Page data-page="sales.list">
    <PageHeader :title="t('erp.order.title')" :subtitle="line" :loading="line === undefined && !overview.error.value && 'subtitle'" :expected="expected" :actions="[{ label: t('erp.order.export'), icon: 'download', folded: true, run: () => void exportRows() }]">
      <!-- With an order open its own next step is the main one. -->
      <template #actions><Button :variant="open === null ? 'primary' : 'secondary'" :to="fresh"><template #icon><Icon name="plus" /></template>{{ t('erp.draft.title') }}</Button></template>
      <template #tabs><Tabs :items="items" :model-value="tab" :label="t('erp.order.title')" /></template>
    </PageHeader>

    <DetailDrawer v-model="open" :walk="list?.walk" :item="list?.walk.row" :target="live['sales.item']" :title="(order) => `${order.id}, ${order.customerName}`" :gone="t('erp.order.gone', { order: open })" :to="pageOf" sync-query>
      <template #list>
        <SearchTable :key="tab" ref="list" :open="tab === 'drafts' ? undefined : open" v-model:selected="selected" v-model:search="search" :target="live.sales" :filter="filter" :columns="columns" row-key="id" :default-sort="{ key: tab === 'drafts' ? 'wanted' : over ? 'closedAt' : 'promised', direction: over ? 'desc' : 'asc' }"
          way="sales" :row-name="(order) => `${order.id}, ${order.customerName}`" :row-to="(order) => pageOf(order.id)" :selectable="tab === 'late'" :row-actions="menu" searchable :search-label="t('erp.order.search')" :known-total="narrowed ? undefined : countOf(tab)" :caption="t('erp.order.title')" sync-query @update:open="open = $event ?? null" @rows="see">
          <template #toolbar><FacetFilter v-model="clauses" :facets="facets" :distinct="live['sales.distinct']" :base-filter="base" :search="search" sync-query /></template>
          <template #cell-customerName="{ row }"><span class="who">{{ row.customerName }}<span class="short">{{ row.id }}</span><span v-if="foundBy(row)" class="theirs">{{ row.reference }}</span></span></template>
          <template #cell-contents="{ row }"><span class="contents"><span v-for="(line, index) in row.contents.split(', ')" :key="index">{{ index > 0 ? ', ' : '' }}<span>{{ line }}</span></span></span></template>
          <template #cell-promised="{ row }"><template v-if="row.promised"><span class="named">{{ t('erp.order.promised') }}</span> {{ daysOf(row, 'promised') }}</template></template>
          <template #cell-wanted="{ row }"><template v-if="row.wanted"><span class="named">{{ t('erp.order.wanted') }}</span> {{ words.day(row.wanted) }}</template></template>
          <template #cell-closedAt="{ row }"><template v-if="row.closedAt"><span class="named">{{ t(`erp.sales.${row.state}`) }}&nbsp;</span><ShipDate v-if="row.state === 'shipped'" :date="row.closedAt" :late="row.daysLate" /><template v-else>{{ words.day(row.closedAt) }}</template></template></template>
          <template #cell-earliest="{ row }"><template v-if="row.earliest">{{ words.day(row.earliest) }} <span v-if="row.daysAfter > 0" class="after">{{ words.say('erp.why.after', {}, row.daysAfter) }}</span></template></template>
          <template #cell-ships="{ row }"><span v-if="row.ships && row.daysLate === 0 && row.state !== 'ready'" class="keeps"><span class="named">{{ t('erp.order.ships') }}</span> {{ daysOf(row, 'ships') }} <span class="wide">{{ t('erp.asPromised') }}</span></span><template v-else><ShipDate class="ship" :date="row.ships" :late="row.daysLate" :ready="row.state === 'ready'" /> <span v-if="inParts(row)" class="after">{{ t('erp.oneOf', { n: row.trucks.length }) }}</span></template></template>
          <template #cell-total="{ row }">{{ words.money(row.total) }}</template>
          <template #bulk="{ selected: ids }"><Button size="sm" @click="promise(ids.map(String))"><template #icon><Icon name="calendar" /></template>{{ t('erp.shortages.promise') }}</Button></template>
          <template #empty>
            <EmptyState v-if="narrowed && elsewhere" :title="t('erp.order.notHere', { tab: t(`erp.order.tab.${tab}`) })" :description="t('erp.order.elsewhere', { n: elsewhere.count, tab: elsewhere.label }, elsewhere.count ?? 0)">
              <template #action><Button :to="elsewhere.to">{{ t('erp.order.showTab', { tab: elsewhere.label }) }}</Button></template>
            </EmptyState>
            <EmptyState v-else-if="narrowed" :query="search" :filters="clauses.map((clause) => chipText(facets.find((facet) => facet.key === clause.key)!, clause, t, locale))">
              <template #action><Button :to="{ query: tab === 'open' ? {} : { tab } }" @click="search = ''">{{ t('ui.clearFilters') }}</Button></template>
            </EmptyState>
            <EmptyState v-else kind="first-use" :icon="tab === 'late' ? 'circle-check' : undefined" :title="t(`erp.order.empty.${tab}`)"><template v-if="tab === 'drafts'" #action><Button :to="fresh">{{ t('erp.draft.title') }}</Button></template></EmptyState>
          </template>
        </SearchTable>
      </template>
      <template #default="{ item }"><OrderLook :order="item" /></template>
      <template #actions="{ item }">
        <Button :to="pageOf(item.id)">{{ t('erp.receive.openOrder', { order: item.id }) }}</Button>
        <Button v-for="step in steps(item)" :key="step.label" variant="primary" :data-action="step.action" @click="step.run?.()">{{ step.label }}</Button>
      </template>
    </DetailDrawer>
    <PromiseDates v-model="promising" :orders="promised.map((order) => ({ id: order.id, customer: order.customerName, trucks: order.trucks }))" @done="selected = []" />
  </Page>
</template>

<style scoped>
.who { display: inline-flex; flex-wrap: wrap; column-gap: var(--ui-space-2); font-weight: var(--ui-weight-medium); }
/* A promise that holds is one quiet word beside its date, so that the late ones are what one sees. In two lines the
   number stands beside its customer, a date says what it is, and one that holds is not said twice. */
.keeps { color: var(--ui-muted); }
.short, .named { white-space: nowrap; color: var(--ui-muted); font-weight: var(--ui-weight-normal); }
.named { display: none; }
/* The number has a column of its own; the name of the link says it too, for two orders of one customer are two links. */
@container (min-width: 34.01rem) { .short { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); } }
@container (max-width: 34rem) { .named { display: inline; } .wide { display: none; } .keeps { color: inherit; font-weight: var(--ui-weight-normal); } }
.theirs { min-inline-size: 0; overflow-wrap: anywhere; color: var(--ui-muted); font-weight: var(--ui-weight-normal); }
@container (min-width: 60rem) { .theirs { display: none; } }
/* Beside an open order the contents give way, so that every line stays one. */
@container (min-width: 34rem) { span.ship { flex-wrap: nowrap; white-space: nowrap; } }
.contents { color: var(--ui-ink-2); }
.contents span > span { white-space: nowrap; }
.after { color: var(--ui-muted); }
</style>
