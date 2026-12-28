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

const fields = ['Street', 'Postal code', 'City', 'Country', 'Phone', 'Payment terms', 'Price list', 'Route', 'Delivery day', 'Contact', 'E-mail', 'Tax number', 'Language', 'Notes']
const many = useColumns([{ key: 'customer', label: 'Customer', required: true }, ...fields.map((label, index) => ({ key: label, label, optional: index > 4 }))])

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
    <h2>Fifteen columns: found by typing</h2>
    <ColumnsPicker :choice="many" />
  </section>
</template>

<style scoped>
.list { display: grid; gap: var(--ui-space-3); min-width: 0; }
.bar { display: flex; justify-content: flex-end; }
.preview { min-height: 28rem; }
</style>
