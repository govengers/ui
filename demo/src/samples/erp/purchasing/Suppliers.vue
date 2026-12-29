<script setup lang="ts">
// Who keeps their dates: every supplier with a year of deliveries, how late the last twelve came, and
// what is on its way from them. Whom one buys from next is decided here.
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import { formatPercent } from '../../../../../ui/format'
import Sparkline from '../../../../../ui/Sparkline/Sparkline.vue'
import type { TableColumn, TableKey } from '../../../../../ui/Table/Table.vue'
import DetailDrawer from '../../../../../ui/blocks/DetailDrawer/DetailDrawer.vue'
import SearchTable from '../../../../../ui/blocks/SearchTable/SearchTable.vue'
import { useWords } from '../words'
import { live } from '../world'
import type { SupplierRow } from '../world/rows'
import SupplierLook from './SupplierLook.vue'

defineProps<{ /** How many there are, as the tab over them says. */ total?: number | undefined }>()
const { t, locale } = useI18n()
const words = useWords()
const list = useTemplateRef('list')
const open = ref<TableKey | null>(null)

const columns = computed((): TableColumn[] => [
  { key: 'name', label: t('erp.buy.supplier'), sortable: true, kind: 'text' },
  { key: 'onTime', label: t('erp.buy.onTime'), width: '5.75rem', sortable: true, align: 'end' },
  { key: 'late', label: t('erp.buy.lastTwelve'), width: '9.25rem', hideOnPhone: true, from: 40 },
  { key: 'open', label: t('erp.buy.onTheWay'), width: '10rem', sortable: 'desc', align: 'end', phone: 'detail' },
  { key: 'freeFreight', label: t('erp.buy.freeFrom'), width: '10rem', sortable: true, align: 'end', hideOnPhone: true, from: 50 },
])
/** Every row on the scale of the latest delivery of all, or a day would look like a week. */
const scale: [number, number] = [0, 8]
const sentence = ({ name, late }: SupplierRow): string => {
  const slow = late.filter((days) => days > 0)
  return slow.length === 0 ? t('erp.buy.neverLate', { name }) : t('erp.buy.lateOf', { name, n: slow.length, days: t('erp.buy.days', Math.max(...slow)) }, slow.length)
}
</script>

<template>
  <DetailDrawer v-model="open" :walk="list?.walk" :item="list?.walk.row" :target="live['suppliers.item']" :title="(supplier) => supplier.name" sync-query>
    <template #list>
      <SearchTable ref="list" v-model:open="open" :target="live.suppliers" :columns="columns" row-key="id" :default-sort="{ key: 'onTime', direction: 'asc' }" :caption="t('erp.buy.tab.suppliers')" :noun="(n) => t('erp.buy.suppliers', n)" :known-total="total" sync-query>
        <template #cell-name="{ row }"><span class="name">{{ row.name }}</span> <span class="city">{{ row.city }}</span></template>
        <template #cell-onTime="{ row }"><span :data-weak="row.onTime < 80 || undefined">{{ formatPercent(row.onTime / 100, locale) }}</span></template>
        <template #cell-late="{ row }"><Sparkline type="bar" size="sm" :values="row.late" :range="scale" :label="sentence(row)" /></template>
        <template #cell-open="{ row }"><span :class="{ none: row.open === 0 }">{{ t('erp.buy.openOf', { n: row.open, total: words.money(row.openTotal) }, row.open) }}</span></template>
        <template #cell-freeFreight="{ row }">{{ words.money(row.freeFreight) }}</template>
      </SearchTable>
    </template>
    <template #default="{ item }"><SupplierLook :supplier="item" :sentence="sentence(item)" /></template>
    <template #actions="{ item }"><Button v-if="item.open > 0" variant="primary" :to="{ path: '/purchasing', query: { tab: 'open', search: item.name } }">{{ t('erp.buy.showOpen', item.open) }}</Button></template>
  </DetailDrawer>
</template>

<style scoped>
.name { font-weight: var(--ui-weight-medium); }
.none { color: var(--ui-muted); }
.city { color: var(--ui-muted); font-size: var(--ui-text-sm); }
[data-weak] { color: var(--ui-warning-ink); font-weight: var(--ui-weight-medium); }
</style>
