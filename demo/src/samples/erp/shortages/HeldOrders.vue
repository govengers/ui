<script setup lang="ts">
// The customer orders that wait for this part: what was promised, when they ship as things stand, and
// when with the ticked fixes.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Table, { type TableColumn } from '../../../../../ui/Table/Table.vue'
import RecordLink from '../RecordLink.vue'
import ShipDate from '../ShipDate.vue'
import { useWords } from '../words'
import type { HeldUp } from '../world/reads'

defineProps<{ orders: HeldUp[] }>()
const { t } = useI18n()
const words = useWords()
const columns = computed<TableColumn[]>(() => [
  { key: 'customer', label: t('erp.shortages.customer') },
  { key: 'id', label: t('erp.shortages.order'), hideOnPhone: true },
  { key: 'promised', label: t('erp.shortages.promised'), hideOnPhone: true },
  { key: 'ships', label: t('erp.shortages.ships') },
  { key: 'total', label: t('erp.shortages.total'), align: 'end' },
])
</script>

<template>
  <Table :columns="columns" :rows="orders" row-key="id" :caption="t('erp.shortages.held')" frameless>
    <template #cell-customer="{ row }"><span class="who"><strong>{{ row.customer }}</strong><span class="short"><RecordLink :id="row.id" /></span></span></template>
    <template #cell-id="{ row }"><RecordLink :id="row.id" /></template>
    <template #cell-promised="{ row }">{{ words.day(row.promised) }}</template>
    <template #cell-ships="{ row }"><ShipDate :date="row.then.ships" :before="row.ships" :late="row.then.late" /></template>
    <template #cell-total="{ row }">{{ words.money(row.total) }}</template>
  </Table>
</template>

<style scoped>
strong { font-weight: var(--ui-weight-medium); }
.who { display: inline-flex; flex-wrap: wrap; column-gap: var(--ui-space-2); }
/* As cards the order stands beside its customer; its promise is in "7 days late". */
.short { display: none; }
@container (max-width: 34rem) { .short { display: inline; color: var(--ui-muted); } }
</style>
