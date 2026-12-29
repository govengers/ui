<script setup lang="ts">
// What was ordered, where each of it comes from, and what it costs.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Table, { type TableColumn } from '../../../../../ui/Table/Table.vue'
import RecordLink from '../RecordLink.vue'
import RecordLinks from '../RecordLinks.vue'
import { useWords } from '../words'
import type { ShownChainLine } from '../world/orderReads'
import type { SalesRow, ShownLine } from '../world/rows'

const props = defineProps<{ order: SalesRow; chain: readonly ShownChainLine[] | undefined }>()
const { t } = useI18n()
const words = useWords()
const placesOf = ({ item, promised }: ShownLine): string[] => (props.chain ?? []).filter((line) => line.item === item && line.promised === promised).flatMap((line) => line.places)
const rows = computed(() => props.order.lines.map((line, index) => ({ ...line, key: `${index} ${line.item}`, from: line.made.length > 0 ? line.made : placesOf(line) })))
const closed = computed(() => props.order.status !== 'confirmed')
const columns = computed((): TableColumn[] => [
  { key: 'name', label: t('erp.order.item'), wrap: true },
  { key: 'quantity', label: t('erp.why.quantity'), align: 'end' },
  ...(closed.value ? [] : [{ key: 'from', label: t('erp.why.from'), wrap: true }]),
  { key: 'price', label: t('erp.why.price'), align: 'end', hideOnPhone: true },
  { key: 'sum', label: t('erp.why.sum'), align: 'end' },
])
</script>

<template>
  <Table :columns="columns" :rows="rows" row-key="key" :caption="t('erp.why.lines')">
    <template #cell-name="{ row }">{{ row.name }}<template v-if="row.promised">, {{ words.day(row.promised) }}</template> <small><RecordLink :id="row.item" /></small></template>
    <template #cell-quantity="{ row }">{{ words.quantity(row.quantity, 'pcs') }}</template>
    <template #cell-from="{ row }"><template v-if="row.gone">{{ t('erp.sales.shipped') }}</template><RecordLinks v-else-if="row.from.length > 0" :ids="row.from" /><template v-else-if="chain">{{ t('erp.why.from_none') }}</template></template>
    <template #cell-price="{ row }">{{ words.money(row.price) }}</template>
    <template #cell-sum="{ row }">{{ words.money(row.sum) }}</template>
    <template #total-sum>{{ words.money(order.total) }}</template>
  </Table>
</template>

<style scoped>
small { color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
</style>
