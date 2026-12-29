<script setup lang="ts">
// The production orders as a list, to search and to compare: what is made for whom, where it stands and
// whether it leaves in time.
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Badge from '../../../../../ui/Badge/Badge.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import type { TableColumn, TableKey } from '../../../../../ui/Table/Table.vue'
import FacetFilter from '../../../../../ui/blocks/FacetFilter/FacetFilter.vue'
import { toFilterDocument, type FacetClause, type FacetDefinition } from '../../../../../ui/blocks/FacetFilter/facets'
import SearchTable from '../../../../../ui/blocks/SearchTable/SearchTable.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { isMade, itemOf, products } from '../data/catalogue'
import { ops } from '../data/model'
import { makingMarks } from '../marks'
import ShipDate from '../ShipDate.vue'
import { useWords } from '../words'
import { live, type FilterOf } from '../world'
import { stages } from '../world/rows'
import type { Hall } from './useHall'
import type { Making } from './useMaking'

const props = defineProps<{ hall: Hall; making: Making }>()
const open = defineModel<TableKey | null>('open', { required: true })
const { t } = useI18n()
const words = useWords()

const clauses = ref<FacetClause[]>([])
const facets = computed<FacetDefinition[]>(() => [
  // How far it is; whether it waits, which the column says first, is asked right below.
  { key: 'stage', label: t('erp.production.columns.stage'), values: stages.map((value) => ({ value, label: t(makingMarks[value].word) })) },
  // One that runs may wait for a part of a later step: that is a question of its own.
  { key: 'parts', label: t('erp.production.columns.parts'), values: [{ value: 'waits', label: t(makingMarks.waits.word) }, { value: 'there', label: t('erp.production.columns.partsThere') }] },
  // Not `item`: that is the open order in the address.
  { key: 'product', label: t('erp.production.columns.product'), values: products.filter(isMade).map((value) => ({ value, label: itemOf(value).name })) },
  { key: 'op', label: t('erp.production.columns.step'), values: ops.map((value) => ({ value, label: t(`erp.op.${value}`) })) },
])
const filter = computed(() => toFilterDocument(clauses.value, { facets: facets.value }) as FilterOf<'production'>)
const columns = computed<TableColumn[]>(() => [
  { key: 'id', label: t('erp.production.columns.order'), width: '6.5rem', sortable: true, phone: 'title' },
  { key: 'name', label: t('erp.production.columns.makes'), sortable: true, kind: 'text', from: 34 },
  { key: 'customerName', label: t('erp.production.columns.customer'), width: '11rem', sortable: true, kind: 'text', from: 62 },
  // Before a date and how late it is break into two lines, in the longer words of German: where the work stands is on the board, too.
  { key: 'op', label: t('erp.production.columns.step'), width: '8.5rem', from: 69 },
  { key: 'state', label: t('erp.production.columns.state'), width: '12rem', sortable: true },
  { key: 'starts', label: t('erp.production.columns.starts'), width: '5.25rem', sortable: true, kind: 'date', figures: true, from: 70 },
  { key: 'ships', label: t('erp.production.columns.ships'), width: '10.25rem', sortable: true, kind: 'date', figures: true },
])
useShortcuts(() => t('erp.production.title'), () => [
  { keys: '/', label: t('erp.production.keySearch'), run: () => document.querySelector<HTMLInputElement>('[data-page="production.board"] input[type="search"]')?.focus() },
])
/** For J, K and the arrows of the order beside it. */
const list = useTemplateRef('list')
defineExpose({ walk: computed(() => list.value?.walk) })
</script>

<template>
  <SearchTable ref="list" v-model:open="open" :target="live.production" :filter="filter" :columns="columns" row-key="id" :default-sort="{ key: 'starts', direction: 'asc' }" way="production" sync-query searchable
    :search-label="t('erp.production.search')" :caption="t('erp.production.title')" :noun="(n) => t('erp.production.noun', n)" :row-actions="(order) => hall.locked.value ? [] : props.making.menu.value(order, undefined, hall.board.value?.release.includes(order.id))">
    <template #toolbar><FacetFilter v-model="clauses" :facets="facets" :distinct="live['production.distinct']" sync-query /></template>
    <template #cell-id="{ row }">{{ row.id }}<span class="narrow">, {{ t('erp.production.makes', { quantity: row.quantity, name: row.name }) }}</span></template>
    <template #cell-name="{ row }">{{ t('erp.production.makes', { quantity: row.quantity, name: row.name }) }}</template>
    <template #cell-customerName="{ row }"><template v-if="row.customerName">{{ row.customerName }}</template><span v-else class="quiet">{{ t('erp.production.columns.stock') }}</span></template>
    <template #cell-op="{ row }">{{ row.op && t(`erp.op.${row.op}`) }}</template>
    <template #cell-state="{ row }"><Badge v-if="row.state === 'waits' || row.state === 'paused'" variant="warning" :plain="false"><template #icon><Icon :name="makingMarks[row.state].icon" size="sm" /></template>{{ t(makingMarks[row.state].word) }}</Badge><template v-else-if="row.waitsFor.length > 0">{{ t('erp.production.andWaits', { state: t(makingMarks[row.state].word) }) }}</template><template v-else>{{ t(makingMarks[row.state].word) }}</template></template>
    <template #cell-starts="{ row }"><span class="narrow">{{ t('erp.production.columns.starts') }}&nbsp;</span>{{ words.day(row.starts) }}</template>
    <template #cell-ships="{ row }"><ShipDate :date="row.ships" :late="row.daysLate" :free="row.promised === null" :ready="row.state === 'finished'" /></template>
    <template v-if="clauses.length === 0" #empty="{ search }"><EmptyState v-if="search" :query="search" /><EmptyState v-else kind="first-use" icon="factory" :title="t('erp.production.listEmpty')" :description="t('erp.production.emptyText')" /></template>
  </SearchTable>
</template>

<style scoped>
.quiet { color: var(--ui-muted); }
/* In two lines there is no head over the dates, and what is made belongs to the number. */
@container (min-width: 34.01rem) { .narrow { display: none; } }
</style>
