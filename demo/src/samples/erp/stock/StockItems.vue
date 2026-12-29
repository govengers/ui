<script setup lang="ts">
// Every item: where it lies, how much of it is free, and how the next four weeks look for it. What runs
// out first stands first: nobody opens the stock to read it from A to Z, a name is typed into the search.
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import CellGrid from '../../../../../ui/CellGrid/CellGrid.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import type { TableColumn, TableKey } from '../../../../../ui/Table/Table.vue'
import { formatNumber } from '../../../../../ui/format'
import DetailDrawer from '../../../../../ui/blocks/DetailDrawer/DetailDrawer.vue'
import SearchTable from '../../../../../ui/blocks/SearchTable/SearchTable.vue'
import RecordLink from '../RecordLink.vue'
import { useWords } from '../words'
import { live } from '../world'
import type { ItemRow } from '../world/rows'
import ItemCard from './ItemCard.vue'
import { isMadeToOrder, outlookStates } from './outlook'

const props = defineProps<{ /** The last day the plan looks ahead to. */ until: string | undefined }>()
const { t, locale } = useI18n()
const words = useWords()
const list = useTemplateRef('list')
const open = ref<TableKey | null>(null)
const states = computed(() => outlookStates(t))
/** The days of the strip: today and the working days the plan knows. */
const next = computed(() => (props.until === undefined ? '' : words.value.say('erp.stock.next', { day: props.until })))
const columns = computed((): TableColumn[] => [
  { key: 'name', label: t('erp.stock.item'), sortable: true, kind: 'text', wrap: true },
  { key: 'places', label: t('erp.stock.places'), width: '12rem', hideOnPhone: true, from: 64 },
  { key: 'inStock', label: t('erp.stock.inStock'), width: '6rem', align: 'end' },
  { key: 'reserved', label: t('erp.stock.reserved'), width: '5rem', align: 'end', hideOnPhone: true, from: 46 },
  { key: 'free', label: t('erp.stock.free'), width: '3.25rem', align: 'end', phone: 'figure' },
  { key: 'onOrder', label: t('erp.stock.onOrder'), width: '5.25rem', align: 'end', hideOnPhone: true, from: 58 },
  { key: 'outlook', label: next.value, width: '10rem', hideOnPhone: true, from: 52 },
  { key: 'lastsUntil', label: t('erp.stock.lasts'), width: '9rem', kind: 'date', sortable: true },
  { key: 'value', label: t('erp.stock.value'), width: '6.75rem', sortable: true, align: 'end', hideOnPhone: true, from: 74 },
])
const number = (value: number): string => formatNumber(value, locale.value)
const strip = (item: ItemRow) => [{ key: item.id, cells: item.outlook.map((state, day) => ({ key: String(day), label: t(`erp.stock.outlook.${state}`), state })) }]
</script>

<template>
  <DetailDrawer v-model="open" :walk="list?.walk" :item="list?.walk.row" :target="live['items.item']" :title="(item) => `${item.id}, ${item.name}`" :gone="t('erp.stock.noItem', { item: open })" sync-query>
    <template #list>
      <SearchTable ref="list" v-model:open="open" :target="live.items" :columns="columns" row-key="id" :default-sort="{ key: 'lastsUntil', direction: 'asc' }" :page-size="50" searchable :search-label="t('erp.stock.searchItems')" :caption="t('erp.stock.title')" sync-query>
        <template #cell-name="{ row }"><span class="item">{{ row.name }}<span class="number">{{ row.id }}</span></span></template>
        <template #cell-places="{ row }"><span class="places"><RecordLink v-for="place in row.places" :id="place" :key="place" /></span></template>
        <template #cell-inStock="{ row }"><span :class="{ none: row.inStock === 0 }">{{ number(row.inStock) }} <span class="unit">{{ words.unit(row.unit) }}</span></span></template>
        <template #cell-reserved="{ row }"><span :class="{ none: row.reserved === 0 }">{{ number(row.reserved) }}</span></template>
        <template #cell-free="{ row }"><span :class="{ none: row.free === 0 }">{{ number(row.free) }}<span class="named">&nbsp;{{ words.unit(row.unit) }} {{ t('erp.stock.isFree') }}</span></span></template>
        <template #cell-onOrder="{ row }"><span :class="{ none: row.onOrder === 0 }">{{ number(row.onOrder) }}</span></template>
        <template #cell-outlook="{ row }"><CellGrid v-if="!isMadeToOrder(row)" show="cells" :label="next" :groups="strip(row)" :states="states" /><span v-else /></template>
        <template #cell-lastsUntil="{ row }"><span v-if="row.lastsUntil" class="ends"><span class="named">{{ t('erp.stock.lasts') }}</span> {{ words.day(row.lastsUntil) }}</span><template v-else-if="row.lowFrom">{{ row.outlook[0] === 'low' ? t('erp.stock.lastsLowNow') : words.say('erp.stock.lastsLow', { day: row.lowFrom }) }}</template><span v-else class="none">{{ t(isMadeToOrder(row) ? 'erp.stock.lastsMade' : 'erp.stock.lastsAll') }}</span></template>
        <template #cell-value="{ row }"><span :class="{ none: row.value === 0 }">{{ words.money(row.value) }}</span></template>
        <template #empty><EmptyState kind="first-use" :title="t('erp.stock.noItems')" /></template>
      </SearchTable>
    </template>
    <template #default="{ item }"><ItemCard :item="item" /></template>
  </DetailDrawer>
</template>

<style scoped>
.item { display: inline-flex; flex-wrap: wrap; column-gap: var(--ui-space-2); font-weight: var(--ui-weight-medium); }
.number { color: var(--ui-muted); font-weight: var(--ui-weight-normal); }
.places { display: inline-flex; flex-wrap: wrap; column-gap: var(--ui-space-2); }
/* Said once in a row, and the figures in front of it keep their edge. */
.unit { display: inline-block; min-inline-size: 2.5em; color: var(--ui-muted); text-align: start; }
.none { color: var(--ui-muted); }
.ends { color: var(--ui-danger); }
/* In two lines a date says what it is. */
.named { display: none; }
@container (max-width: 34rem) { .named { display: inline; } .unit { min-inline-size: 0; } }
</style>
