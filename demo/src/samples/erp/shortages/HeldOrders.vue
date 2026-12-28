<script setup lang="ts">
// The customer orders that wait for this part: what was promised, when they ship as things stand, and
// when with the ticked fixes.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Table, { type TableColumn } from '../../../../../ui/Table/Table.vue'
import RecordLink from '../RecordLink.vue'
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
    <template #cell-ships="{ row }">
      <span class="ships">
        <s v-if="row.then.ships !== row.ships">{{ words.day(row.ships) }}</s>
        <span :key="row.then.ships" :class="{ moved: row.then.ships !== row.ships }">{{ words.day(row.then.ships) }}</span>
        <span v-if="row.then.late > 0" class="late">{{ t('erp.daysLate', { n: row.then.late }, row.then.late) }}</span>
        <span v-else class="kept">{{ t('erp.shortages.asPromised') }}</span>
      </span>
    </template>
    <template #cell-total="{ row }">{{ words.money(row.total) }}</template>
  </Table>
</template>

<style scoped>
strong { font-weight: var(--ui-weight-medium); }
/* As cards the order stands beside its customer; its promise is in "7 days late". */
.short { display: none; }
@container (max-width: 48rem) { .short { display: inline; color: var(--ui-muted); } }
.who, .ships { display: inline-flex; flex-wrap: wrap; column-gap: var(--ui-space-2); }
s { color: var(--ui-muted); }
.late { color: var(--ui-danger); }
.kept { color: var(--ui-success-ink); }
.moved { animation: ui-arrive var(--ui-duration) var(--ui-ease-out) backwards; }
</style>
