<script setup lang="ts">
// Every account something moved on, by its class: what it began with, debit, credit, what it ended
// with. A search looks for a number or a name; the sums belong to all of them and go while it is on.
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import Button from '../../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../../ui/Input/Input.vue'
import Table, { type TableColumn } from '../../../../../../ui/Table/Table.vue'
import { keepWay } from '../../../../../../ui/way'
import { useAddress } from '../../parts/address'
import { csvOf, downloadText } from '../../parts/csv'
import { lastDayIn, takenOver, useBookPeriod } from '../../parts/period'
import Side from '../../parts/Side.vue'
import { useWords } from '../../parts/words'
import { accountsIn, type TrialRow } from '../../rules/ledger'
import { accounts } from '../../seed'
import { addDays, sum } from '../../rules/money'
import { linkTo } from '../../routes'
import { entries } from '../../state/derived'
import { reading } from '../../state/start'

const props = defineProps<{ period: string }>()
const { t } = useI18n()
const { money, shortDate, date, account } = useWords()
const { days, detailed } = useBookPeriod(() => ['month', 'quarter', 'year'])
const at = useAddress('reports.accounts', { q: '' })
const loading = computed(() => reading.value === 'loading')

const all = computed(() => (loading.value ? [] : accountsIn(entries.value, props.period)))
const wanted = computed(() => at.q.trim().toLowerCase())
/** A search goes through the whole chart: an account with nothing on it is there, and at 0.00. */
const rows = computed((): TrialRow[] => {
  if (wanted.value === '' || loading.value) return all.value
  const used = new Map(all.value.map((row) => [row.no, row]))
  return accounts.map(({ no }) => used.get(no) ?? { no, opening: 0, debit: 0, credit: 0, closing: 0 }).filter(({ no }) => no.startsWith(wanted.value) || account(no).toLowerCase().includes(wanted.value)).sort((a, b) => a.no.localeCompare(b.no))
})
/** The first digit of the number is the class. What was found stands in one list: a class somebody closed would hide it. */
const groups = computed(() => wanted.value !== '' ? undefined : [...new Set(rows.value.map(({ no }) => no[0]!))].sort().map((key) => ({ key, label: t(`accounting.reports.class.${key}`, { key }) })))
const columns = computed((): TableColumn[] => [
  { key: 'no', label: t('accounting.reports.column.name'), wrap: true },
  { key: 'opening', label: t('accounting.reports.column.balance', { date: shortDate(addDays(days.value.from, -1)) }), align: 'end', width: '9.5rem', hideOnPhone: true, from: 54 },
  { key: 'debit', label: t('accounting.reports.column.debit'), align: 'end', width: '7.5rem', hideOnPhone: true },
  { key: 'credit', label: t('accounting.reports.column.credit'), align: 'end', width: '7.5rem', hideOnPhone: true },
  { key: 'closing', label: t('accounting.reports.column.balance', { date: shortDate(lastDayIn(props.period)) }), align: 'end', width: '9.5rem', phone: 'figure' },
])
const total = (of: readonly TrialRow[], key: 'opening' | 'debit' | 'credit' | 'closing'): number => sum(of.map((row) => row[key]))
/** What moved, for the line under the name on a phone: the sides that have something. */
const moved = ({ debit, credit }: TrialRow): string => (debit === 0 && credit === 0 ? '' : t(`accounting.reports.sheet.${credit === 0 ? 'debit' : debit === 0 ? 'credit' : 'sums'}`, { debit: money(debit), credit: money(credit) }))
const sheet = ({ no }: TrialRow) => linkTo('reports.account', { no }, { period: props.period })
// The sheet of an account leads on through these rows, and back to them.
const route = useRoute()
watch(() => [route.fullPath, rows.value] as const, ([address, shown]) => { if (route.name === 'reports.accounts') keepWay('strazze.accounts', { address, ids: shown.map(({ no }) => no), before: 0, total: shown.length, size: 0, query: {} }) }, { immediate: true })

defineExpose({
  nothing: computed(() => !loading.value && rows.value.length === 0),
  save: () => downloadText(t('accounting.reports.file.accounts', { period: props.period.toLowerCase() }), csvOf([
    [t('accounting.reports.column.no'), ...columns.value.map(({ label }) => label)],
    ...rows.value.map((row) => [row.no, account(row.no).replace(/^\d+ /, ''), row.opening, row.debit, row.credit, row.closing]),
  ])),
})
</script>

<template>
  <Table
    class="trial" :columns="columns" :rows="rows" row-key="no" one-stop :group-by="wanted === '' ? ({ no }) => no[0]! : undefined" :groups="groups" :row-to="sheet" :loading="loading" :loading-rows="12" :caption="t('accounting.reports.trial', { from: date(days.from), to: date(lastDayIn(period)) })"
  >
    <template #toolbar>
      <div class="tools">
        <Input v-model="at.q" class="search" type="search" name="q" :aria-label="t('accounting.reports.search')" :placeholder="t('accounting.reports.search')"><template #prefix><Icon name="search" /></template></Input>
        <p v-if="all.length > 0" class="small" aria-hidden="true">{{ t('accounting.reports.legendBalance', { date: date(lastDayIn(period)) }) }}</p>
        <p v-if="!detailed" class="note">{{ t('accounting.reports.totalsOnly', { date: date(takenOver()) }) }}</p>
      </div>
    </template>
    <template #cell-no="{ row }">{{ account(row.no) }} <span v-if="moved(row)" class="small">{{ moved(row) }}</span></template>
    <template #cell-opening="{ row }"><Side :amount="row.opening" /></template>
    <template #cell-debit="{ row }"><span :class="{ none: row.debit === 0 }">{{ money(row.debit) }}</span></template>
    <template #cell-credit="{ row }"><span :class="{ none: row.credit === 0 }">{{ money(row.credit) }}</span></template>
    <template #cell-closing="{ row }"><Side :amount="row.closing" /></template>
    <template v-if="wanted === ''" #total-no>{{ t('accounting.reports.sum') }} <span class="small">{{ t('accounting.reports.sheet.sums', { debit: money(total(rows, 'debit')), credit: money(total(rows, 'credit')) }) }}</span></template>
    <template v-if="wanted === ''" #total-opening="{ rows: summed, group }"><Side v-if="group" :amount="total(summed, 'opening')" /></template>
    <template v-if="wanted === ''" #total-debit="{ rows: summed }">{{ money(total(summed, 'debit')) }}</template>
    <template v-if="wanted === ''" #total-credit="{ rows: summed }">{{ money(total(summed, 'credit')) }}</template>
    <template v-if="wanted === ''" #total-closing="{ rows: summed, group }"><Side v-if="group" :amount="total(summed, 'closing')" /></template>
    <template #empty>
      <EmptyState v-if="wanted" :query="at.q"><template #action><Button @click="at.q = ''">{{ t('ui.clearSearch') }}</Button></template></EmptyState>
      <EmptyState v-else kind="first-use" :title="t('accounting.reports.noAccounts.title')" :description="t('accounting.reports.noAccounts.text')" />
    </template>
  </Table>
</template>

<style scoped>
.tools { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-4); }
.search { flex: 0 1 18rem; }
.note { flex: 1 1 18rem; margin: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); text-wrap: pretty; }
/* On a phone the sums stand under their name. */
.small { display: none; }
.none { color: var(--ui-muted); }
@container (max-width: 34rem) {
  .search { flex: 1 1 100%; }
  .small { display: block; margin: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
}
</style>
