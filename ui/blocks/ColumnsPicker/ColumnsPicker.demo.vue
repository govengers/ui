<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLiveList } from '@/api/vue'
import { live, type CustomerStatus } from '@/fake/api'
import { formatCountry, formatCurrency, formatDate } from '../../format'
import Table, { type TableColumn, type TableSort } from '../../Table/Table.vue'
import { useColumns, type ColumnOption } from './columns'
import ColumnsPicker from './ColumnsPicker.vue'

const { locale } = useI18n()
const columns: (TableColumn & ColumnOption)[] = [
  { key: 'name', label: 'Customer', sortable: true, kind: 'text', required: true },
  { key: 'contact', label: 'Contact' },
  { key: 'email', label: 'E-mail', optional: true },
  { key: 'city', label: 'City' },
  { key: 'country', label: 'Country', optional: true },
  { key: 'status', label: 'Status' },
  { key: 'createdAt', label: 'Customer since', optional: true },
  { key: 'lastOrderAt', label: 'Last order', sortable: 'desc', kind: 'date' },
  { key: 'revenue', label: 'Revenue', align: 'end', sortable: 'desc' },
]
const names: Record<CustomerStatus, string> = { active: 'Active', onHold: 'On hold', churned: 'Left' }
const choice = useColumns(columns, { storageKey: 'demo.customers.columns' })
const order = ref<TableSort | null>({ key: 'revenue', direction: 'desc' })
const customers = useLiveList(live.customers, { limit: 7, sort: ['-revenue'] })
watch(order, (sort) => { customers.sort.value = sort ? [sort.direction === 'desc' ? `-${sort.key}` : sort.key] as never : undefined })

/** Everything the records have, for whoever writes the delivery notes. */
const all = useColumns<TableColumn & ColumnOption>([
  { key: 'name', label: 'Customer', required: true },
  { key: 'contact', label: 'Contact' },
  { key: 'street', label: 'Street' },
  { key: 'postalCode', label: 'Postal code', figures: true },
  { key: 'city', label: 'City' },
  ...Object.entries({ country: 'Country', email: 'E-mail', status: 'Status', note: 'Note', changedBy: 'Changed by' }).map(([key, label]) => ({ key, label, optional: true })),
  { key: 'createdAt', label: 'Customer since', optional: true },
  { key: 'lastOrderAt', label: 'Last order', optional: true },
  { key: 'waiting', label: 'Still to pay', align: 'end', optional: true },
  { key: 'revenue', label: 'Revenue', align: 'end', optional: true },
])
const absent = ref<string[]>([])

// Opened on load, so that a picture shows what is in it.
const preview = ref<InstanceType<typeof ColumnsPicker> | null>(null)
onMounted(() => setTimeout(() => {
  if (!matchMedia('(min-width: 48rem)').matches) return
  preview.value?.open()
  // Nobody has pressed a key: no ring in the picture.
  setTimeout(() => (document.activeElement as HTMLElement | null)?.blur())
}, 300))
</script>

<template>
  <section class="preview">
    <h2>What stands in the list of customers</h2>
    <div class="list">
      <div class="bar"><ColumnsPicker ref="preview" :choice="choice" :order="order" /></div>
      <Table :columns="choice.shown.value" v-model:sort="order" :rows="customers.items.value" row-key="id" :loading="customers.loading.value" :loading-rows="7" caption="Customers">
        <template #cell-country="{ row }">{{ formatCountry(row.country, locale) }}</template>
        <template #cell-status="{ row }">{{ names[row.status] }}</template>
        <template #cell-createdAt="{ row }">{{ formatDate(row.createdAt, locale) }}</template>
        <template #cell-lastOrderAt="{ row }">{{ row.lastOrderAt ? formatDate(row.lastOrderAt, locale) : '' }}</template>
        <template #cell-revenue="{ row }">{{ formatCurrency(row.revenue, locale, 'EUR') }}</template>
      </Table>
    </div>
  </section>
  <section>
    <h2>Fourteen columns: found by typing</h2>
    <div class="list">
      <div class="bar"><ColumnsPicker :choice="all" :absent="absent" /></div>
      <Table :columns="all.shown.value" :rows="customers.items.value.slice(0, 4)" row-key="id" density="compact" caption="Addresses" @absent="absent = $event">
        <template v-for="day in ['createdAt', 'lastOrderAt'] as const" :key="day" #[`cell-${day}`]="{ row }">{{ row[day] ? formatDate(row[day], locale) : '' }}</template>
        <template v-for="sum in ['waiting', 'revenue'] as const" :key="sum" #[`cell-${sum}`]="{ row }">{{ formatCurrency(row[sum], locale, 'EUR') }}</template>
        <template #cell-country="{ row }">{{ formatCountry(row.country, locale) }}</template>
        <template #cell-status="{ row }">{{ names[row.status] }}</template>
      </Table>
    </div>
  </section>
</template>

<style scoped>
.list { display: grid; gap: var(--ui-space-3); min-width: 0; }
.bar { display: flex; justify-content: flex-end; }
.preview { min-height: 28rem; }
</style>
