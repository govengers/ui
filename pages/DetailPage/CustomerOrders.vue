<script setup lang="ts">
// CustomerOrders: the newest orders of this customer, and the way to all of them in the orders list.
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive, useLiveList } from '@/api/vue'
// In a project: import { live, type OrdersFilter, type OrderStatus } from '@/api/api'
import { live, type OrdersFilter, type OrderStatus } from '@/fake/api'
import Badge from '../../ui/Badge/Badge.vue'
import Button from '../../ui/Button/Button.vue'
import Card from '../../ui/Card/Card.vue'
import EmptyState from '../../ui/EmptyState/EmptyState.vue'
import Table, { type TableColumn } from '../../ui/Table/Table.vue'
import { formatCurrency, formatDate, formatNumber } from '../../ui/format'
import { errorText } from '../../ui/submit'

const props = defineProps<{ id: string }>()
const { t, locale } = useI18n({ useScope: 'global' })
const filter = computed((): OrdersFilter => ({ where: { field: 'customerId', op: 'eq', value: props.id } }))
const shown = 5
const { items, error, loading, retry, filter: asked } = useLiveList(live.orders, { filter: filter.value, sort: ['-createdAt'], limit: shown, mode: 'cursor' })
watch(filter, value => { asked.value = value })
const { data: all } = useLive(live.ordersSum, () => ({ filter: filter.value }))

const columns = computed((): TableColumn[] => [
  { key: 'number', label: t('customers.detail.orders.number') },
  { key: 'createdAt', label: t('customers.detail.orders.placed'), figures: true, phone: 'detail' },
  { key: 'status', label: t('customers.detail.orders.state'), phone: 'detail' },
  { key: 'total', label: t('customers.detail.orders.total'), align: 'end' },
])
const none = computed(() => !loading.value && !error.value && items.value.length === 0)
const statusOf = (status: OrderStatus) => t(`customers.detail.orders.status.${status}`)
</script>

<template>
  <Card :title="t('customers.detail.orders.title')" as="section" :flush="!none">
    <template v-if="all && all.orders > 0" #actions>
      <Button size="sm" variant="ghost" :to="{ name: 'orders.list', query: { customerId: id } }">{{ t('customers.detail.orders.all', { n: formatNumber(all.orders, locale) }, all.orders) }}</Button>
    </template>
    <EmptyState v-if="none" kind="all-clear" :title="t('customers.detail.orders.empty')" />
    <Table v-else :columns="columns" :rows="items.slice(0, shown)" row-key="id" :row-to="row => ({ name: 'orders.detail', params: { id: row.id } })" :loading="loading" :loading-rows="shown" :phone-bar="false"
      :error="error && errorText(error, t)" :on-retry="retry" :caption="t('customers.detail.orders.title')">
      <template #cell-createdAt="{ row }">{{ formatDate(row.createdAt, locale) }}</template>
      <template #cell-status="{ row }"><Badge v-if="row.late" variant="danger">{{ t('customers.detail.orders.late') }}</Badge><span v-else :class="{ usual: row.status === 'shipped' }">{{ statusOf(row.status) }}</span></template>
      <template #cell-total="{ row }">{{ formatCurrency(row.total, locale, row.currency) }}</template>
    </Table>
  </Card>
</template>

<style scoped>
/* What nearly every row says steps back, so that the others are seen. */
.usual { color: var(--ui-muted); }
</style>
