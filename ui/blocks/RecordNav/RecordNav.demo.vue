<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { live } from '@/fake/api'
import { useLive } from '@/api/vue'
import { engine } from '@/fake/live'
import RecordNav from './RecordNav.vue'
import DescriptionList from '../../DescriptionList/DescriptionList.vue'
import PageHeader from '../../PageHeader/PageHeader.vue'
import SearchTable from '../SearchTable/SearchTable.vue'
import { formatCurrency } from '../../format'

const route = useRoute()
const third = [...engine.store.tables.customers].sort((one, other) => one.name.localeCompare(other.name))[2]?.id
const id = computed(() => String(route.query['record'] ?? third))
const to = (record: string) => ({ query: { ...route.query, record } })
const { data: customer, loading } = useLive(live['customers.item'], () => ({ id: id.value }))
const facts = computed(() => [
  { key: 'contact', label: 'Contact', value: customer.value?.contact },
  { key: 'city', label: 'City', value: customer.value?.city },
  { key: 'revenue', label: 'Revenue', value: customer.value && formatCurrency(customer.value.revenue, 'en', 'EUR') },
])
</script>

<template>
  <section>
    <h2>In the header of a record</h2>
    <PageHeader :title="customer?.name ?? 'Customer'" :loading="loading" :back="to(id)" back-label="Customers">
      <template #nav><RecordNav of="demo.customers" :id="id" :target="live.customers" :to="to" /></template>
    </PageHeader>
    <DescriptionList :items="facts" />
  </section>
  <section>
    <h2>The list it goes through</h2>
    <SearchTable :target="live.customers" way="demo.customers" row-key="id" :columns="[{ key: 'name', label: 'Name', sortable: true, kind: 'text' }, { key: 'city', label: 'City', width: '40%', sortable: true, kind: 'text', phone: 'detail' }]"
      :page-size="5" :default-sort="{ key: 'name', direction: 'asc' }" searchable search-label="Search customers" caption="Customers" :row-to="(row) => to(row.id)" />
  </section>
</template>
