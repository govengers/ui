<script setup lang="ts">
// What is on its way: what should be here already on top, then day by day. Beside it one order with
// whoever is to be called, what hangs on it and the question for an earlier date.
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { live, type FilterOf } from '../world'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Button from '../../../../../ui/Button/Button.vue'
import type { TableColumn, TableKey } from '../../../../../ui/Table/Table.vue'
import DetailDrawer from '../../../../../ui/blocks/DetailDrawer/DetailDrawer.vue'
import SearchTable from '../../../../../ui/blocks/SearchTable/SearchTable.vue'
import DueDate from '../DueDate.vue'
import { useWords } from '../words'
import PurchaseLook from './PurchaseLook.vue'
import { usePurchase } from './usePurchase'

defineProps<{ /** How many there are, as the tab over them says. */ total?: number | undefined }>()
const { t } = useI18n()
const words = useWords()
const steps = usePurchase()
const list = useTemplateRef('list')
const open = ref<TableKey | null>(null)
const search = ref('')

const filter = { where: { and: [{ field: 'status', op: 'in', value: ['ordered', 'arrived'] }] } } as FilterOf<'purchases'>
const columns = computed((): TableColumn[] => [
  { key: 'supplierName', label: t('erp.buy.supplier'), sortable: true, kind: 'text' },
  { key: 'id', label: t('erp.buy.order'), width: '5.5rem', sortable: true },
  { key: 'contents', label: t('erp.buy.contents'), width: '12.25rem', phone: 'detail', wrap: true, from: 46 },
  { key: 'due', label: t('erp.buy.due'), width: '18.25rem', sortable: true, kind: 'date' },
  { key: 'total', label: t('erp.buy.total'), width: '6rem', sortable: true, align: 'end' },
])
</script>

<template>
  <DetailDrawer v-model="open" :walk="list?.walk" :item="list?.walk.row" :target="live['purchases.item']" :title="(order) => `${order.id}, ${order.supplierName}`" :to="(id) => `/purchasing/${id}`" :gone="t('erp.buy.gone', { order: open })" sync-query>
    <template #list>
      <SearchTable ref="list" v-model:open="open" v-model:search="search" :target="live.purchases" :filter="filter" :columns="columns" row-key="id" way="purchases" :default-sort="{ key: 'due', direction: 'asc' }" :row-actions="steps" :row-name="(order) => `${order.id}, ${order.supplierName}`" searchable :search-label="t('erp.buy.search')" :caption="t('erp.buy.tab.open')" :noun="(n) => t('erp.buy.orders', n)" :known-total="search.trim() === '' ? total : undefined" sync-query>
        <template #cell-supplierName="{ row }"><span class="who">{{ row.supplierName }}</span></template>
        <template #cell-due="{ row }"><DueDate :order="row" /></template>
        <template #cell-total="{ row }">{{ words.money(row.total) }}</template>
        <template v-if="search === ''" #empty><EmptyState kind="all-clear" :title="t('erp.buy.nothingOpen')" :description="t('erp.receive.emptyText')" /></template>
      </SearchTable>
    </template>
    <template #default="{ item }"><PurchaseLook :order="item" /></template>
    <template #actions="{ item }">
      <Button v-for="(step, index) in [...steps(item)].reverse()" :key="step.label" :variant="index === steps(item).length - 1 ? 'primary' : 'secondary'" :data-action="step.action" :to="step.to" @click="step.run?.()">{{ step.label }}</Button>
    </template>
  </DetailDrawer>
</template>

<style scoped>
.who { font-weight: var(--ui-weight-medium); }
</style>
