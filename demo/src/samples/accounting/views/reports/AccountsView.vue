<script setup lang="ts">
// Every account something moved on, by its class: what it began with, debit, credit, what it ended
// with. A search looks for a number or a name; the sums belong to all of them and go while it is on.
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import Banner from '../../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../../ui/Input/Input.vue'
import { useMedia } from '../../../../../../ui/media'
import Table, { type TableColumn } from '../../../../../../ui/Table/Table.vue'
import { keepWay } from '../../../../../../ui/way'
import { useAddress } from '../../parts/address'
import { csvOf, downloadText } from '../../parts/csv'
import { isBeforeBalance, lastDayIn, takenOver, useBookPeriod } from '../../parts/period'
import Side from '../../parts/Side.vue'
import { useWords } from '../../parts/words'
import { accountsIn, type TrialRow } from '../../rules/ledger'
import { accounts } from '../../seed'
import { addDays, sum } from '../../rules/money'
import { linkTo } from '../../routes'
import { entries } from '../../state/derived'
import { reading } from '../../state/start'
import { useMissing } from './missing'

const props = defineProps<{ period: string }>()
const { t } = useI18n()
const phone = useMedia('(max-width: 39.99rem)')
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
  { key: 'opening', label: t('accounting.reports.column.balance', { date: shortDate(addDays(days.value.from, -1)) }), align: 'end', width: '9.5rem', phone: 'detail', from: 54 },
  { key: 'debit', label: t('accounting.reports.column.debit'), align: 'end', width: '7.5rem', phone: 'detail' },
  { key: 'credit', label: t('accounting.reports.column.credit'), align: 'end', width: '7.5rem', phone: 'detail' },
  { key: 'closing', label: t('accounting.reports.column.balance', { date: shortDate(lastDayIn(props.period)) }), align: 'end', width: '9.5rem', phone: 'figure' },
])
const total = (of: readonly TrialRow[], key: 'opening' | 'debit' | 'credit' | 'closing'): number => sum(of.map((row) => row[key]))
/** An amount of a period; on a phone, where it stands in a line under the name, only one that is something. */
const written = (amount: number): string => (phone.value && amount === 0 ? '' : money(amount))
/** Its balance came later than this period ends: nobody knows it, which is not the same as 0.00. */
const unknown = (no: string): boolean => isBeforeBalance(no, props.period)
const missing = useMissing(() => props.period)
const sheet = ({ no }: TrialRow) => linkTo('reports.account', { no }, { period: props.period })
// The sheet of an account leads on through these rows, and back to them.
const route = useRoute()
watch(() => [route.fullPath, rows.value] as const, ([address, shown]) => { if (route.name === 'reports.accounts') keepWay('strazze.accounts', { address, ids: shown.map(({ no }) => no), before: 0, total: shown.length, size: 0, query: {} }) }, { immediate: true })

defineExpose({
  nothing: computed(() => !loading.value && rows.value.length === 0),
  save: () => downloadText(t('accounting.reports.file.accounts', { period: props.period.toLowerCase() }), csvOf([
    [t('accounting.reports.column.no'), ...columns.value.map(({ label }) => label)],
    ...rows.value.map((row) => [row.no, account(row.no).replace(/^\d+ /, ''), ...(unknown(row.no) ? [] : [row.opening, row.debit, row.credit, row.closing])]),
  ])),
})
</script>

<template>
  <Banner v-if="missing?.here" variant="warning" live="off">
    {{ missing.here }}
    <template #action><Button v-for="wait in missing.waits" :key="wait.action" size="sm" :to="wait.to">{{ wait.action }}</Button></template>
  </Banner>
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
    <template #group="{ group }"><span class="class">{{ group.label }}</span></template>
    <template #cell-no="{ row }">{{ account(row.no) }}</template>
    <template #cell-opening="{ row }"><Side v-if="!unknown(row.no) && !(phone && row.opening === 0)" :amount="row.opening" /></template>
    <template #cell-debit="{ row }"><span v-if="!unknown(row.no) && written(row.debit)" :class="{ none: row.debit === 0 }">{{ written(row.debit) }}</span></template>
    <template #cell-credit="{ row }"><span v-if="!unknown(row.no) && written(row.credit)" :class="{ none: row.credit === 0 }">{{ written(row.credit) }}</span></template>
    <template #cell-closing="{ row }"><span v-if="unknown(row.no)" class="none">{{ t('accounting.reports.unknownBalance') }}</span><Side v-else :amount="row.closing" /></template>
    <template v-if="wanted === ''" #total-no>{{ t('accounting.reports.sum') }}</template>
    <template v-if="wanted === ''" #total-opening="{ rows: summed, group }"><Side v-if="group && !(phone && total(summed, 'opening') === 0)" :amount="total(summed, 'opening')" /></template>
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
/* The name of a class is said in full, in two lines where it has to be. */
.class { white-space: normal; }
@container (max-width: 34rem) {
  .search { flex: 1 1 100%; }
  .small { display: block; margin: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
}
</style>
