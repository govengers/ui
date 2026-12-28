<script setup lang="ts">
import { computed, ref } from 'vue'
import { live, type Customer } from '@/fake/api'
import DetailDrawer from './DetailDrawer.vue'
import SearchTable from '../SearchTable/SearchTable.vue'
import Button from '../../Button/Button.vue'
import DescriptionList from '../../DescriptionList/DescriptionList.vue'
import EmptyState from '../../EmptyState/EmptyState.vue'
import Skeleton from '../../Skeleton/Skeleton.vue'
import type { TableColumn, TableKey } from '../../Table/Table.vue'
import { formatCurrency, formatDate } from '../../format'

const columns: TableColumn[] = [
  { key: 'name', label: 'Name', sortable: true },
  { key: 'city', label: 'City', phone: 'detail' },
  { key: 'revenue', label: 'Revenue', align: 'end' },
]
const facts = (customer: Customer) => [
  { key: 'contact', label: 'Contact', value: customer.contact },
  { key: 'email', label: 'Email', value: customer.email, copy: true },
  { key: 'address', label: 'Address', value: `${customer.street}\n${customer.postalCode} ${customer.city}` },
  { key: 'since', label: 'Customer since', value: formatDate(customer.createdAt, 'en') },
]

const open = ref<TableKey | null>(null)
const rows = ref<Customer[]>([])
const ids = computed(() => rows.value.map((row) => row.id))
const shown = computed(() => rows.value.find((row) => row.id === open.value))

const over = ref<TableKey | null>(null)
const title = computed(() => rows.value.find((row) => row.id === over.value)?.name)
</script>

<template>
  <section>
    <h2>Beside the list</h2>
    <DetailDrawer v-model="open" :ids="ids" :item="shown" :title="shown?.name" :to="`/customers/${open}`">
      <template #list="{ beside }">
        <SearchTable :target="live.customers" row-key="id" :columns="columns" :page-size="8" :default-sort="{ key: 'name', direction: 'asc' }" caption="Customers"
          :current="beside ? open : undefined" :row-to="(row: Customer) => `/customers/${row.id}`" @update:current="(id) => (open = id ?? null)" @rows="(now) => (rows = now)">
          <template #cell-revenue="{ row }">{{ formatCurrency(row.revenue, 'en', 'EUR', { maximumFractionDigits: 0 }) }}</template>
        </SearchTable>
      </template>
      <template #default="{ item }">
        <DescriptionList v-if="item" stacked :columns="1" :items="facts(item)" />
      </template>
      <template #actions><Button :to="`/customers/${open}`">Open the customer</Button></template>
    </DetailDrawer>
  </section>
  <section>
    <h2>Over the page</h2>
    <Button @click="over = ids[0] ?? null">Go through the customers</Button>
    <DetailDrawer v-model="over" :ids="ids" :target="live['customers.item']" :title="title">
      <template #default="{ item, error }">
        <EmptyState v-if="error" kind="not-found" />
        <DescriptionList v-else-if="item" stacked :columns="1" :items="facts(item)" />
        <Skeleton v-else :lines="5" />
      </template>
      <template #actions><Button data-action="updateCustomer">Edit</Button></template>
    </DetailDrawer>
  </section>
</template>
