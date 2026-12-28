<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLiveList } from '@/api/vue'
import { live, type Customer, type CustomersFilter } from '@/fake/api'
import { formatCountry, formatCurrency, formatDate, formatNumber } from '../../format'
import Table, { type TableColumn } from '../../Table/Table.vue'
import { calendarRange } from '../RangePicker/range'
import FacetFilter from './FacetFilter.vue'
import FacetPanel from './FacetPanel.vue'
import { toFilterDocument, type FacetClause, type FacetDefinition } from './facets'

const { locale } = useI18n()
const euros = (amount: number): string => formatCurrency(amount, locale.value, 'EUR')
/** In a sentence nobody needs the cents of a round amount: "at least €5,000". */
const short = (amount: number): string => formatCurrency(amount, locale.value, 'EUR', { maximumFractionDigits: Number.isInteger(amount) ? 0 : 2 })

// Owners are ids in the records: the read of the users turns them into names.
const users = useLiveList(live.users, { limit: 100 })
const facets = computed<FacetDefinition[]>(() => [
  { key: 'status', label: 'Status', short: true, values: [{ value: 'active', label: 'Active' }, { value: 'onHold', label: 'On hold' }, { value: 'churned', label: 'Left' }] },
  { key: 'country', label: 'Country', short: true, labelOf: (code) => formatCountry(code, locale.value) },
  { key: 'owner', label: 'Looked after by', labelOf: (id) => ({ label: users.items.value.find((user) => user.id === id)?.name ?? id, avatar: true }) },
  { key: 'tags', label: 'Tags', array: true, none: 'No tags', values: [{ value: 'rental machine', label: 'Rental machine' }, { value: 'public sector', label: 'Public sector' }, { value: 'reseller', label: 'Reseller' }, { value: 'sample box', label: 'Sample box' }] },
  { key: 'revenue', label: 'Revenue', type: 'number', unit: 'EUR', digits: 2, format: short, ranges: [{ to: 1000 }, { from: 1000, to: 5000 }, { from: 5000, to: 20000 }, { from: 20000 }] },
  { key: 'createdAt', label: 'Customer since', type: 'date', presets: ['last30Days', 'thisQuarter', 'thisYear', 'lastYear'] },
])
const columns: TableColumn[] = [
  { key: 'name', label: 'Customer' },
  { key: 'city', label: 'City' },
  { key: 'createdAt', label: 'Since', phone: 'detail' },
  { key: 'revenue', label: 'Revenue', align: 'end' },
]

/** The first five that a filter leaves, and how many there are. */
function listOf(clauses: () => FacetClause[]) {
  const list = useLiveList(live.customers, { limit: 5, sort: ['-revenue'] })
  watchEffect(() => { list.filter.value = toFilterDocument(clauses(), { facets: facets.value }) as CustomersFilter })
  return computed(() => ({ rows: list.items.value as Customer[], total: list.total.value, old: list.stale.value, noun: list.total.value === 1 ? 'customer' : 'customers' }))
}
const how = ({ total, noun }: { total: number | undefined; noun: string }): string => (total === undefined ? '' : `${formatNumber(total, locale.value)} ${noun}`)
const firstOf = (list: { rows: Customer[]; total: number | undefined; noun: string }): string => (list.rows.length < (list.total ?? 0) ? `The first ${list.rows.length} of ${how(list)}` : how(list))
const first = ref<FacetClause[]>([{ key: 'country', values: ['DE', 'AT'] }, { key: 'revenue', values: [], numbers: { from: 5000 } }])
const firstList = listOf(() => first.value)
const linked = ref<FacetClause[]>([])
const linkedList = listOf(() => linked.value)
const narrow = ref<FacetClause[]>([{ key: 'status', values: ['active'] }, { key: 'createdAt', values: [], days: calendarRange('thisYear') }, { key: 'owner', values: ['usr-2'], negate: true }])
const narrowList = listOf(() => narrow.value)
const beside = ref<FacetClause[]>([{ key: 'status', values: ['onHold'] }])
const besideList = listOf(() => beside.value)
const single = ref<FacetClause[]>([])
</script>

<template>
  <section>
    <h2>Which customers bring the most</h2>
    <div class="list">
      <FacetFilter v-model="first" :facets="facets" :distinct="live['customers.distinct']" :total="firstList.total" :noun="firstList.noun" :old="firstList.old" />
      <Table :columns="columns" :rows="firstList.rows" row-key="id" caption="Customers">
        <template #cell-createdAt="{ row }">{{ formatDate(row.createdAt, locale) }}</template>
        <template #cell-revenue="{ row }">{{ euros(row.revenue) }}</template>
      </Table>
      <p class="count">{{ firstOf(firstList) }}</p>
    </div>
  </section>
  <section>
    <h2>In the address: a link or the way back brings the filters along</h2>
    <FacetFilter v-model="linked" :facets="facets" :distinct="live['customers.distinct']" :total="linkedList.total" :noun="linkedList.noun" :old="linkedList.old" sync-query />
    <p class="count">{{ how(linkedList) }}</p>
  </section>
  <section>
    <h2>In a narrow panel, one button and a sheet</h2>
    <div class="narrow">
      <FacetFilter v-model="narrow" :facets="facets" :distinct="live['customers.distinct']" :total="narrowList.total" :noun="narrowList.noun" :old="narrowList.old" />
      <p class="count">{{ how(narrowList) }}</p>
    </div>
  </section>
  <section>
    <h2>Two filters always open beside the list</h2>
    <div class="beside">
      <FacetPanel v-model="beside" :facets="facets" :distinct="live['customers.distinct']" />
      <div class="list">
        <Table :columns="columns" :rows="besideList.rows" row-key="id" caption="Customers">
          <template #cell-createdAt="{ row }">{{ formatDate(row.createdAt, locale) }}</template>
          <template #cell-revenue="{ row }">{{ euros(row.revenue) }}</template>
        </Table>
        <p class="count">{{ firstOf(besideList) }}</p>
      </div>
    </div>
  </section>
  <section>
    <h2>One question only</h2>
    <FacetFilter v-model="single" :facets="facets.slice(0, 1)" :distinct="live['customers.distinct']" />
  </section>
</template>

<style scoped>
.list { display: grid; gap: var(--ui-space-3); min-width: 0; }
.count { margin-block-start: var(--ui-space-3); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.list > .count { margin: 0; }
.narrow { max-width: 22rem; }
.beside { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--ui-space-8); align-items: start; }
@media (max-width: 48rem) { .beside { grid-template-columns: minmax(0, 1fr); } .beside > :first-child { width: 100%; } }
</style>
