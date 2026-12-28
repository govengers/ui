<script setup lang="ts">
// The demo application's orders: a plain live Table, so the links of the start pages lead somewhere.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLiveList } from '@/api/vue'
import { live, type OrderStatus } from '@/fake/api'
import Badge from '../../../ui/Badge/Badge.vue'
import Button from '../../../ui/Button/Button.vue'
import Page from '../../../ui/Page/Page.vue'
import PageHeader from '../../../ui/PageHeader/PageHeader.vue'
import Table, { type TableColumn } from '../../../ui/Table/Table.vue'
import { formatAge, formatCurrency } from '../../../ui/format'

const { locale } = useI18n()
const orders = useLiveList(live.orders, { limit: 25, mode: 'cursor' })
const german = computed(() => locale.value === 'de')
const columns = computed<TableColumn[]>(() => [
  { key: 'number', label: german.value ? 'Bestellung' : 'Order' }, { key: 'status', label: 'Status' },
  { key: 'total', label: german.value ? 'Summe' : 'Total', align: 'end' }, { key: 'createdAt', label: german.value ? 'Angelegt' : 'Created', hideOnPhone: true },
])
const names: Record<OrderStatus, [string, string]> = { draft: ['Draft', 'Entwurf'], open: ['Open', 'Offen'], paid: ['Paid', 'Bezahlt'], shipped: ['Shipped', 'Versandt'], cancelled: ['Cancelled', 'Storniert'] }
const variant: Record<OrderStatus, 'neutral' | 'accent' | 'success' | 'danger'> = { draft: 'neutral', open: 'accent', paid: 'success', shipped: 'success', cancelled: 'danger' }
</script>

<template>
  <Page data-page="orders.list">
    <PageHeader :title="german ? 'Bestellungen' : 'Orders'" :subtitle="`${orders.total.value ?? ''}`" />
    <Table :columns="columns" :rows="orders.items.value" row-key="id" :loading="orders.loading.value" sticky-header :caption="german ? 'Bestellungen' : 'Orders'">
      <template #cell-status="{ row }"><Badge :variant="variant[row.status]" dot>{{ names[row.status][german ? 1 : 0] }}</Badge></template>
      <template #cell-total="{ row }">{{ formatCurrency(row.total, locale, row.currency) }}</template>
      <template #cell-createdAt="{ row }">{{ formatAge(row.createdAt, locale) }}</template>
    </Table>
    <div v-if="orders.hasMore.value"><Button @click="orders.loadMore()">{{ german ? 'Weitere laden' : 'Load more' }}</Button></div>
  </Page>
</template>
