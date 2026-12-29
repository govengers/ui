<script setup lang="ts">
import { computed, ref } from 'vue'
import FacetFilter from '../blocks/FacetFilter/FacetFilter.vue'
import { isSet, type FacetClause, type FacetDefinition } from '../blocks/FacetFilter/facets'
import { matchOptions } from '../listbox'
import SegmentedControl from '../SegmentedControl/SegmentedControl.vue'
import Table, { type TableColumn, type TableSort } from '../Table/Table.vue'
import FilterBar from './FilterBar.vue'

/** What stands in a bicycle workshop: today, and what else the week has. */
const today = [
  { number: 'W-4417', label: 'Cargo bike, brakes and lights', hint: 'Henrike Voss', state: 'Waiting for parts', mechanic: 'Yusuf Demir', price: 184.5 },
  { number: 'W-4421', label: 'Touring bike, yearly service', hint: 'Paul Achterberg', state: 'On the stand', mechanic: 'Lotte Brandt', price: 96 },
  { number: 'W-4423', label: 'City bike, new chain and cassette', hint: 'Miriam Kaya', state: 'On the stand', mechanic: 'Yusuf Demir', price: 118.4 },
  { number: 'W-4424', label: 'Child seat fitted', hint: 'Jan Oerding', state: 'Ready', mechanic: 'Lotte Brandt', price: 32 },
  { number: 'W-4426', label: 'E-bike, battery will not charge', hint: 'Katharina Loew', state: 'Not begun', mechanic: 'Yusuf Demir', price: 45 },
  { number: 'W-4430', label: 'Racing bike, bottom bracket', hint: 'Thore Lindqvist', state: 'Ready', mechanic: 'Yusuf Demir', price: 73.9 },
]
const week = [
  ...today,
  { number: 'W-4409', label: 'Tandem, both wheels trued', hint: 'Ulla and Sven Priess', state: 'Ready', mechanic: 'Lotte Brandt', price: 58 },
  { number: 'W-4433', label: 'Folding bike, new hinge', hint: 'Bo Li', state: 'Not begun', mechanic: 'Lotte Brandt', price: 87.6 },
]
type Job = (typeof today)[number]
const facets: FacetDefinition[] = [
  { key: 'state', label: 'State', values: ['Not begun', 'On the stand', 'Waiting for parts', 'Ready'].map((value) => ({ value, label: value })) },
  { key: 'mechanic', label: 'Mechanic', values: ['Lotte Brandt', 'Yusuf Demir'].map((value) => ({ value, label: value, avatar: true })) },
  { key: 'price', label: 'Price', type: 'number', unit: 'EUR', ranges: [{ to: 50 }, { from: 50, to: 100 }, { from: 100 }] },
]
const columns: TableColumn[] = [
  { key: 'label', label: 'Job', sortable: true, kind: 'text' },
  { key: 'hint', label: 'Customer', sortable: true, kind: 'text' },
  { key: 'state', label: 'State', sortable: true },
  { key: 'price', label: 'Price', align: 'end', sortable: 'desc' },
]
const views = [{ value: 'today', label: 'Today' }, { value: 'week', label: 'This week' }]

function listOf(set: FacetClause[], text = '') {
  const search = ref(text)
  const clauses = ref(set)
  const view = ref('today')
  const order = ref<TableSort | null>({ key: 'label', direction: 'asc' })
  const holds = (job: Job): boolean => clauses.value.filter(isSet).every(({ key, values, negate, numbers }) => {
    const value = job[key as keyof Job]
    if (numbers) return Number(value) >= (numbers.from ?? -Infinity) && Number(value) <= (numbers.to ?? Infinity)
    return values.includes(String(value)) !== Boolean(negate)
  })
  const rows = computed(() => {
    const { key, direction } = order.value!
    const turned = direction === 'asc' ? 1 : -1
    return matchOptions(view.value === 'week' ? week : today, search.value).filter(holds).sort((left, right) => turned * String(left[key as keyof Job]).localeCompare(String(right[key as keyof Job]), 'en', { numeric: true }))
  })
  return { search, clauses, order, rows, view }
}
const { search, clauses, order, rows, view } = listOf([{ key: 'state', values: ['Ready', 'On the stand'] }])
const phone = listOf([{ key: 'mechanic', values: ['Yusuf Demir'] }, { key: 'price', values: [], numbers: { from: 50 } }])
const noun = (n: number): string => (n === 1 ? 'job' : 'jobs')
const euros = new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR' })
</script>

<template>
  <section>
    <h2>Over the jobs of a workshop</h2>
    <div class="list">
      <FilterBar v-model:search="search" v-model:order="order" searchable search-label="Search jobs" :order-by="columns" :total="rows.length" :noun="noun(rows.length)">
        <FacetFilter v-model="clauses" :facets="facets" />
        <template #end><SegmentedControl v-model="view" :options="views" label="Period" /></template>
      </FilterBar>
      <Table v-model:sort="order" :columns="columns" :rows="rows" row-key="number" caption="Jobs" :phone-bar="false"><template #cell-price="{ row }">{{ euros.format(row.price) }}</template></Table>
    </div>
  </section>
  <section>
    <h2>In a narrow pane</h2>
    <div class="list narrow">
      <FilterBar v-model:search="phone.search.value" v-model:order="phone.order.value" searchable search-label="Search jobs" :order-by="columns" :total="phone.rows.value.length" :noun="noun(phone.rows.value.length)">
        <FacetFilter v-model="phone.clauses.value" :facets="facets" />
      </FilterBar>
      <Table :columns="columns" :rows="phone.rows.value" row-key="number" caption="Jobs" :phone-bar="false"><template #cell-price="{ row }">{{ euros.format(row.price) }}</template></Table>
    </div>
  </section>
  <section>
    <h2>Search alone</h2>
    <FilterBar searchable search-label="Search jobs" />
  </section>
</template>

<style scoped>
.list { display: grid; gap: var(--ui-space-3); min-width: 0; }
.narrow { max-width: 24rem; }
</style>
