<script setup lang="ts">
// Every bill there is, to find one again: whose, which number, what became of it. A row opens it beside
// the list. The search, the order and the open one stand in the address: ?q=lorenz&sort=gross&id=b07.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../ui/Input/Input.vue'
import Page from '../../../../../ui/Page/Page.vue'
import Table, { type TableColumn, type TableSort } from '../../../../../ui/Table/Table.vue'
import { offerBillListActs } from '../acts/agent'
import { billMarks } from '../marks'
import { useAddress } from '../parts/address'
import ReadFailed from '../parts/ReadFailed.vue'
import { useWords } from '../parts/words'
import { holds, waitsFor } from '../search'
import { billRows, moved, supplierOf, type BillState } from '../state/derived'
import { reading } from '../state/start'
import BillDrawer from './bills/BillDrawer.vue'
import BillsHead from './bills/BillsHead.vue'
import NoBills from './bills/NoBills.vue'

interface Row { id: string; supplier: string; about: string; number: string; date: string; due: string; state: BillState; late: boolean; gross: number; debit: boolean }

const { t } = useI18n()
const { money, date, due, locale } = useWords()
offerBillListActs()
const at = useAddress('bills.all', { q: '', sort: '-date', id: '' }, { key: 'id' })

const loading = computed(() => reading.value === 'loading')
const sort = computed({
  get: (): TableSort => ({ key: at.sort.replace(/^-/, ''), direction: at.sort.startsWith('-') ? 'desc' : 'asc' }),
  set: ({ key, direction }: TableSort) => { at.sort = `${direction === 'desc' ? '-' : ''}${key}` },
})
const all = computed((): Row[] => billRows.value.map(({ row, state, gross, late }) => ({
  id: row.id, supplier: supplierOf(row.supplier)?.name ?? row.supplier, about: row.text, number: row.no, date: row.date, due: row.due, state, gross, debit: state === 'approved' && row.via === 'debit',
  late: state === 'approved' && row.via === undefined && late > 0 && !moved.value.has(row.id),
})))
/** What the state says, on the page and to the search: whoever looks for "to pay" finds those. */
const stateOf = (row: Row): string => (row.late ? due(row.due) : row.state === 'approved' && moved.value.has(row.id) ? t('accounting.state.bill.moved') : t(row.debit ? 'accounting.bills.all.debit' : billMarks[row.state].word))
/** What still needs somebody comes before what is done. */
const rank: Record<BillState, number> = { check: 0, returned: 1, approved: 2, ordered: 3, paid: 4, reversed: 5 }
const rows = computed(() => {
  const { key, direction } = sort.value
  const way = direction === 'desc' ? -1 : 1
  const value = (row: Row): string | number => (key === 'state' ? rank[row.state] : row[key as keyof Row] as string | number)
  return all.value.filter((row) => at.q.trim() === '' || holds(at.q, row.supplier, row.number, row.about, money(row.gross), date(row.date), stateOf(row), waitsFor(row.id, row.state, { t, locale })))
    .sort((a, b) => way * (typeof value(a) === 'number' ? Number(value(a)) - Number(value(b)) : String(value(a)).localeCompare(String(value(b)), 'de', { numeric: true })) || b.date.localeCompare(a.date) || a.id.localeCompare(b.id))
})
const columns = computed((): TableColumn[] => [
  { key: 'supplier', label: t('accounting.bills.all.column.supplier'), sortable: true, kind: 'text' },
  { key: 'about', label: t('accounting.bills.all.column.about'), from: 60 },
  { key: 'number', label: t('accounting.bills.all.column.number'), sortable: true, figures: true },
  { key: 'date', label: t('accounting.bills.all.column.date'), sortable: 'desc', kind: 'date', figures: true },
  { key: 'state', label: t('accounting.bills.all.column.state'), sortable: true },
  { key: 'gross', label: t('accounting.bills.all.column.gross'), sortable: 'desc', align: 'end' },
])
</script>

<template>
  <Page data-page="bills.all">
    <BillsHead view="bills.all" />
    <ReadFailed />
    <NoBills v-if="!loading && all.length === 0" />
    <template v-else>
      <Input v-model="at.q" class="search" type="search" name="q" :aria-label="t('accounting.bills.all.search')" :placeholder="t('accounting.bills.all.search')"><template #prefix><Icon name="search" /></template></Input>
      <Table v-model:sort="sort" :columns="columns" :rows="loading ? [] : rows" row-key="id" :loading="loading" :loading-rows="12" :caption="t('accounting.bills.all.caption')" @row-click="at.id = $event.id">
        <template #cell-date="{ row }">{{ date(row.date) }}</template>
        <template #cell-state="{ row }"><span :data-state="row.late ? 'late' : row.state">{{ stateOf(row) }}</span></template>
        <template #cell-gross="{ row }">{{ money(row.gross) }}</template>
        <template #empty><EmptyState :query="at.q"><template #action><Button @click="at.q = ''">{{ t('ui.clearSearch') }}</Button></template></EmptyState></template>
      </Table>
    </template>
    <BillDrawer v-model="at.id" :ids="rows.map(({ id }) => id)" />
  </Page>
</template>

<style scoped>
.search { max-width: 24rem; }
[data-state="late"] { color: var(--ui-danger); }
[data-state="check"] { color: var(--ui-warning-ink); }
:is([data-state="paid"], [data-state="reversed"]) { color: var(--ui-muted); }
</style>
