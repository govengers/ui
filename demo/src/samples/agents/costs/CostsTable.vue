<script setup lang="ts">
// Who spent it: of the month against the budget, which is changed where it stands; of a single day by its runs.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Meter from '../../../../../ui/Meter/Meter.vue'
import MoneyInput from '../../../../../ui/MoneyInput/MoneyInput.vue'
import Table, { type TableColumn, type TableSort } from '../../../../../ui/Table/Table.vue'
import { dateOf } from '../../../../../ui/dates'
import { useAct } from '../act'
import type { Cents, Id } from '../model'
import AgentCell from '../parts/AgentCell.vue'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { strainOf } from '../rules/costs'
import type { CostRow, OpenCosts } from './useCosts'

const props = defineProps<{ shown: OpenCosts; loading: boolean }>()
const { t } = useI18n()
const { act } = useAct()
const { euro, number, longDay, date } = useWords()
const { rows, day, isNow, costs, open, budget } = props.shown

const mode = computed(() => (day.value !== null ? 'day' : isNow.value ? 'month' : 'past'))
const columns = computed<TableColumn[]>(() => [
  { key: 'agent', label: t('agents.costs.agent'), sortable: true, kind: 'text', phone: 'title', wrap: true },
  ...(mode.value === 'day' ? [
    { key: 'runs', label: t('agents.costs.runs'), align: 'end' as const, sortable: 'desc' as const }, { key: 'dearest', label: t('agents.costs.dearest'), wrap: true, phone: 'detail' as const }, { key: 'spent', label: t('agents.costs.spentShort'), align: 'end' as const, sortable: 'desc' as const, phone: 'figure' as const },
  ] : [
    { key: 'spent', label: t('agents.costs.spentShort'), align: 'end' as const, sortable: 'desc' as const, phone: 'figure' as const },
    { key: 'meter', label: t('agents.costs.used'), width: '24%', phone: 'detail' as const },
    { key: 'budget', label: t('agents.costs.budget'), align: 'end' as const, sortable: 'desc' as const, ...(mode.value === 'month' ? { edit: true, width: '8.5rem' } : {}), hideOnPhone: true },
    ...(mode.value === 'month' ? [
      { key: 'pace', label: t('agents.costs.by', { day: date(lastDay.value) }), align: 'end' as const, sortable: 'desc' as const, hideOnPhone: true }, { key: 'results', label: t('agents.costs.results'), align: 'end' as const, sortable: 'desc' as const, from: 58, hideOnPhone: true },
      { key: 'perResult', label: t('agents.costs.perResult'), align: 'end' as const, sortable: 'desc' as const, phone: 'detail' as const },
    ] : []),
  ]),
])
const lastDay = computed(() => new Date(dateOf(`${props.shown.month.value}-01`).getFullYear(), dateOf(`${props.shown.month.value}-01`).getMonth() + 1, 0).getTime())
/** The rows come in the order of what was spent, and the head says so. */
const sort = ref<TableSort | null>({ key: 'spent', direction: 'desc' })
const value = (row: CostRow, key: string): number | string => (key === 'agent' ? row.agent.name : key === 'runs' ? row.runs.length : ((row as unknown as Record<string, number | null>)[key] ?? -1))
const sorted = computed(() => {
  const by = sort.value
  if (by === null || !columns.value.some((column) => column.key === by.key)) return rows.value
  return [...rows.value].sort((left, right) => { const [a, b] = [value(left, by.key), value(right, by.key)]; return (typeof a === 'string' ? a.localeCompare(String(b)) : a - Number(b)) * (by.direction === 'asc' ? 1 : -1) })
})
const sum = (key: 'spent' | 'budget' | 'pace'): Cents => rows.value.reduce((all, row) => all + (row[key] ?? 0), 0)
/** The bars of one table end at one place: the one furthest over its budget decides how far they are drawn. */
const reach = computed(() => Math.min(1.5, Math.max(1.1, ...rows.value.map((row) => Math.max(row.spent, row.pace ?? 0) / (row.budget ?? Infinity)))))

/** What stands in the budget fields while they are typed in. */
const typed = ref<Record<Id, Cents | null>>({})
const errors = ref<Record<Id, string>>({})
const limitOf = (row: CostRow): Cents | null => typed.value[row.id] ?? row.budget
async function settle(row: CostRow, next: Cents | null): Promise<void> {
  const refused = next === row.budget ? null : await act('setBudget', { agent: row.id, budget: next ?? 0 })
  errors.value = refused === null ? {} : { [row.id]: refused.text }
  if (refused === null) { const { [row.id]: _, ...rest } = typed.value; typed.value = rest }
}
const heading = computed(() => (day.value === null ? t('agents.costs.caption') : t('agents.costs.on', { day: longDay(dateOf(day.value).getTime()) })))
</script>

<template>
  <Table v-model:sort="sort" :columns="columns" :rows="loading ? [] : sorted" row-key="id" :caption="heading" :loading="loading" :loading-rows="8" v-bind="isNow ? { onRowClick: (row: CostRow) => { open = row.id } } : {}">
    <template #toolbar><div class="bar"><h2 aria-live="polite">{{ heading }}</h2><Button v-if="day !== null" size="sm" @click="day = null">{{ t('agents.costs.wholeMonth') }}</Button></div></template>
    <template #cell-agent="{ row }"><AgentCell :agent="row.agent" /></template>
    <template #cell-spent="{ row }">{{ euro(row.spent) }}</template>
    <template #cell-meter="{ row }"><Meter class="used" show="bar" size="sm" :label="t('agents.costs.usedBy', { agent: row.agent.name })" :value="row.spent" :limit="limitOf(row)" :format="euro" :reach="reach" :warn-at="1" v-bind="row.pace === null ? {} : { mark: { value: row.pace, label: t('agents.costs.paceMark', { cost: euro(row.pace) }) } }" /></template>
    <template #cell-budget="{ row }">
      <Field v-if="mode === 'month'" class="budget" :label="t('agents.costs.budgetOf', { agent: row.agent.name })" hide-label :error="errors[row.id]"><MoneyInput :model-value="limitOf(row)" size="sm" hide-currency :min="1" :name="`budget.${row.id}`" data-action="setBudget" @update:model-value="typed[row.id] = $event" @change="settle(row, $event)" /></Field>
      <template v-else>{{ euro(row.budget!) }}</template>
    </template>
    <template #cell-pace="{ row }"><span :data-strain="strainOf(row.pace ?? 0, row.budget ?? 0)">{{ row.pace === null || row.spent === row.pace && row.results === 0 ? '' : euro(row.pace) }}</span></template>
    <template #cell-results="{ row }">{{ number(row.results ?? 0) }} <span class="unit">{{ row.agent.makes[row.results === 1 ? 0 : 1] }}</span></template>
    <template #cell-perResult="{ row }">{{ row.perResult === null ? '' : euro(row.perResult) }}</template>
    <template #cell-runs="{ row }">{{ number(row.runs.length) }}</template>
    <template #cell-dearest="{ row }"><span v-if="row.runs[0]" class="dearest"><RouterLink :to="linkTo('runs.trace', { id: row.runs[0].id }) ?? linkTo('runs.detail', { id: row.runs[0].id })!">{{ row.runs[0].title }}</RouterLink><span v-if="row.runs.length > 1" class="unit">{{ euro(row.runs[0].cost) }}</span></span></template>
    <template #total-spent>{{ euro(sum('spent')) }}</template>
    <template v-if="mode !== 'day'" #total-budget>{{ euro(budget) }}</template>
    <template v-if="mode === 'month'" #total-pace>{{ euro(costs.pace) }}</template>
  </Table>
</template>

<style scoped>
.dearest { display: inline-flex; flex-wrap: wrap; column-gap: var(--ui-space-2); }
.used { min-inline-size: 9rem; }
@media (max-width: 48rem) { .used { margin-inline-start: calc(var(--ui-icon-md) + var(--ui-space-3)); } }
/* A report with eight figures in it that can be changed, not a form with eight fields: at rest the line under them says
   so, the box comes when somebody does. */
.budget { --ui-field-ground: transparent; --ui-field-box: 0; --ui-radius-control: 0; }
.budget:focus-within { --ui-field-box: 1; --ui-radius-control: var(--ui-radius-sm); }
@media (hover: hover) { .budget:hover { --ui-field-box: 1; --ui-radius-control: var(--ui-radius-sm); } }
.unit { color: var(--ui-muted); font-family: var(--ui-font-sans); }
[data-strain] { color: var(--ui-warning-ink); }
[data-strain="over"] { color: var(--ui-danger); }
.bar { display: flex; align-items: center; gap: var(--ui-space-3); min-block-size: var(--ui-control-h-sm); }
h2 { margin: 0; font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
</style>
