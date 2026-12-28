<script setup lang="ts">
// What was ordered, where each of it comes from, and what it costs.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Table, { type TableColumn } from '../../../../../ui/Table/Table.vue'
import RecordLink from '../RecordLink.vue'
import { useWords } from '../words'
import type { ShownChainLine } from '../world/orderReads'
import type { SalesRow } from '../world/rows'

const props = defineProps<{ order: SalesRow; chain: readonly ShownChainLine[] | undefined }>()
const { t } = useI18n()
const words = useWords()
const rows = computed(() => props.order.lines.map((line, index) => ({ ...line, key: `${index} ${line.item}`, places: props.chain?.[index]?.places ?? [] })))
const closed = computed(() => props.order.status !== 'confirmed')
const columns = computed((): TableColumn[] => [
  { key: 'name', label: t('erp.order.item'), wrap: true },
  { key: 'quantity', label: t('erp.why.quantity'), align: 'end' },
  ...(closed.value ? [] : [{ key: 'from', label: t('erp.why.from') }]),
  { key: 'price', label: t('erp.why.price'), align: 'end', hideOnPhone: true },
  { key: 'sum', label: t('erp.why.sum'), align: 'end' },
])
</script>

<template>
  <Table :columns="columns" :rows="rows" row-key="key" :caption="t('erp.why.lines')">
    <template #cell-name="{ row }">{{ row.name }}<template v-if="row.promised">, {{ words.day(row.promised) }}</template></template>
    <template #cell-quantity="{ row }">{{ words.quantity(row.quantity, 'pcs') }}</template>
    <template #cell-from="{ row }"><RecordLink v-if="row.made" :id="row.made" /><template v-else-if="row.places.length > 0"><template v-for="(place, index) in row.places" :key="place"><template v-if="index > 0">, </template><RecordLink :id="place" /></template></template><template v-else-if="chain">{{ t('erp.why.from_none') }}</template></template>
    <template #cell-price="{ row }">{{ words.money(row.price) }}</template>
    <template #cell-sum="{ row }">{{ words.money(row.sum) }}</template>
    <template #total-sum>{{ words.money(order.total) }}</template>
  </Table>
</template>
