<script setup lang="ts">
// Who spent it: of the month against the budget, which is changed where it stands; of a single day by its runs.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Meter from '../../../../../ui/Meter/Meter.vue'
import MoneyInput from '../../../../../ui/MoneyInput/MoneyInput.vue'
import Table, { type TableColumn, type TableSort } from '../../../../../ui/Table/Table.vue'
import { dateOf } from '../../../../../ui/dates'
import { scrollerOf } from '../../../../../ui/rows'
import { useAct } from '../act'
import type { Cents, Id } from '../model'
import AgentCell from '../parts/AgentCell.vue'
import { useWords } from '../parts/words'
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
    { key: 'budget', label: t('agents.costs.budget'), align: 'end' as const, sortable: 'desc' as const, ...(mode.value === 'month' ? { edit: true, width: '8.5rem', hideOnPhone: true } : { phone: 'detail' as const }) },
    ...(mode.value === 'month' ? [
      { key: 'pace', label: t('agents.costs.by', { day: date(lastDay.value) }), align: 'end' as const, sortable: 'desc' as const, hideOnPhone: true }, { key: 'results', label: t('agents.costs.results'), align: 'end' as const, sortable: 'desc' as const, from: 58, hideOnPhone: true },
      { key: 'perResult', label: t('agents.costs.perResult'), align: 'end' as const, sortable: 'desc' as const, hideOnPhone: true },
    ] : []),
  ]),
])
const testsOf = (row: CostRow): number => row.charges.filter(({ isTest }) => isTest).length
const lastDay = computed(() => new Date(dateOf(`${props.shown.month.value}-01`).getFullYear(), dateOf(`${props.shown.month.value}-01`).getMonth() + 1, 0).getTime())
/** The rows come in the order of what was spent, and the head says so. */
const sort = ref<TableSort | null>({ key: 'spent', direction: 'desc' })
const value = (row: CostRow, key: string): number | string => (key === 'agent' ? row.agent.name : key === 'runs' ? row.charges.length : ((row as unknown as Record<string, number | null>)[key] ?? -1))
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
/** Nothing that can be read stands there now: the field keeps the words and says so, and does not fall back to the old amount. */
const shownIn = (row: CostRow): Cents | null => (row.id in typed.value ? typed.value[row.id]! : row.budget)
/** With a budget a line comes or goes above the table. The rows somebody types in stay where they are. */
const table = useTemplateRef<{ $el: HTMLElement }>('table')
watch(props.shown.out, async () => {
  const box = table.value?.$el
  if (!box?.contains(document.activeElement)) return
  const { top } = box.getBoundingClientRect()
  await nextTick()
  scrollerOf(box).scrollTop += box.getBoundingClientRect().top - top
})
/** The last amount that was asked for, by agent, as long as the answer is out: going back to the old one is a change, too. */
const asked = new Map<Id, Cents | null>()
async function settle(row: CostRow, next: Cents | null): Promise<void> {
  if (asked.has(row.id) && asked.get(row.id) === next) return
  const isNews = asked.has(row.id) || next !== row.budget
  asked.set(row.id, next)
  const refused = isNews ? await act('setBudget', { agent: row.id, budget: next ?? 0 }) : null
  // Somebody has typed on: that amount has an answer of its own.
  if (asked.get(row.id) !== next) return
  asked.delete(row.id)
  const { [row.id]: _, ...others } = errors.value
  errors.value = refused === null ? others : { ...others, [row.id]: refused.text }
  // What is typed by now is newer than what was saved.
  if (refused === null && typed.value[row.id] === next) { const { [row.id]: __, ...rest } = typed.value; typed.value = rest }
}
/** Of a month that is over there is nothing to set any more: what counts is how far off it was. */
const against = (spent: Cents, of: Cents): string => t(spent > of ? 'agents.costs.overBy' : 'agents.costs.underBy', { rest: euro(Math.abs(of - spent)), of: euro(of) })
const heading = computed(() => (day.value === null ? t('agents.costs.caption') : t('agents.costs.on', { day: longDay(dateOf(day.value).getTime()) })))
</script>

<template>
  <Table ref="table" v-model:sort="sort" :columns="columns" :rows="loading ? [] : sorted" row-key="id" :caption="heading" :loading="loading" :loading-rows="8" v-bind="isNow ? { onRowClick: (row: CostRow) => { open = row.id } } : {}">
    <template #toolbar><div class="bar"><h2 aria-live="polite">{{ heading }}</h2><Button v-if="day !== null" size="sm" @click="day = null">{{ t('agents.costs.wholeMonth') }}</Button><span v-else-if="mode === 'month' && !loading" class="key" aria-hidden="true">{{ t('agents.costs.key', { day: longDay(lastDay) }) }}</span><p v-for="row in rows.filter(({ id }) => errors[id])" :key="row.id" class="refused" role="alert">{{ row.agent.name }}: {{ errors[row.id] }}</p></div></template>
    <template #cell-agent="{ row }"><AgentCell :agent="row.agent" /></template>
    <template #cell-spent="{ row }">{{ euro(row.spent) }}</template>
    <template #cell-meter="{ row }"><Meter class="used" show="bar" size="sm" :label="t('agents.costs.usedBy', { agent: row.agent.name })" :value="row.spent" :limit="limitOf(row)" :format="euro" :reach="reach" :warn-at="1" v-bind="row.pace === null ? {} : { mark: { value: row.pace, label: t('agents.costs.paceMark', { cost: euro(row.pace) }) } }" /><span v-if="mode === 'month'" class="small">{{ t('agents.costs.small', { of: euro(row.budget ?? 0), cost: euro(row.pace ?? 0), day: date(lastDay) }) }}</span></template>
    <template #cell-budget="{ row }">
      <Field v-if="mode === 'month'" class="budget" :label="t('agents.costs.budgetOf', { agent: row.agent.name })" hide-label :error="errors[row.id] && t('agents.costs.notSaved')"><MoneyInput :model-value="shownIn(row)" size="sm" hide-currency :min="1" :name="`budget.${row.id}`" data-action="setBudget" @update:model-value="typed[row.id] = $event" @change="settle(row, $event)" /></Field>
      <Button v-if="mode === 'month' && errors[row.id]" size="sm" variant="ghost" @click="settle(row, limitOf(row))">{{ t('ui.retry') }}</Button>
      <template v-if="mode === 'past'">{{ against(row.spent, row.budget!) }}</template>
    </template>
    <template #cell-pace="{ row }"><span :data-strain="strainOf(row.pace ?? 0, row.budget ?? 0)">{{ row.pace === null || row.spent === row.pace && row.results === 0 ? '' : euro(row.pace) }}</span></template>
    <template #cell-results="{ row }">{{ number(row.results ?? 0) }} <span class="unit">{{ row.agent.makes[row.results === 1 ? 0 : 1] }}</span></template>
    <template #cell-perResult="{ row }">{{ row.perResult === null ? '' : euro(row.perResult) }}</template>
    <template #cell-runs="{ row }">{{ number(row.charges.filter(({ isTest }) => !isTest).length) }}<span v-if="testsOf(row) > 0" class="unit">&nbsp;{{ t('agents.costs.tests', { n: testsOf(row) }, testsOf(row)) }}</span></template>
    <template #cell-dearest="{ row }"><span v-if="row.charges[0]" class="dearest"><RouterLink :to="row.charges[0].to">{{ row.charges[0].title }}</RouterLink><span v-if="row.charges.length > 1" class="unit">{{ euro(row.charges[0].cost) }}</span></span></template>
    <template #total-spent>{{ euro(sum('spent')) }}</template>
    <template v-if="mode !== 'day'" #total-budget>{{ mode === 'past' ? against(sum('spent'), budget) : euro(budget) }}</template>
    <template v-if="mode === 'month'" #total-pace>{{ euro(costs.pace) }}</template>
  </Table>
</template>

<style scoped>
.dearest { display: inline-flex; flex-wrap: wrap; column-gap: var(--ui-space-2); }
.used { min-inline-size: 9rem; }
/* On a phone the two columns the bar is held against have no room: it says them itself. */
.small { display: none; }
@media (max-width: 48rem) {
  .used, .small { margin-inline-start: calc(var(--ui-icon-md) + var(--ui-space-3)); }
  .small { display: block; color: var(--ui-muted); font-size: var(--ui-text-sm); }
}
/* A report with eight figures in it that can be changed, not a form with eight fields: at rest the line under them says
   so, the box comes when somebody does. */
.budget { --ui-field-ground: transparent; --ui-field-box: 0; --ui-radius-control: 0; }
.budget:focus-within { --ui-field-box: 1; --ui-radius-control: var(--ui-radius-sm); }
@media (hover: hover) { .budget:hover { --ui-field-box: 1; --ui-radius-control: var(--ui-radius-sm); } }
.unit { color: var(--ui-muted); font-family: var(--ui-font-sans); }
[data-strain] { color: var(--ui-warning-ink); }
[data-strain="over"] { color: var(--ui-danger); }
.bar { display: flex; flex-wrap: wrap; align-items: center; column-gap: var(--ui-space-3); min-block-size: var(--ui-control-h-sm); }
.refused { flex-basis: 100%; margin: 0; color: var(--ui-danger); font-size: var(--ui-text-sm); }
/* What the tick under a bar stands for, once for all of them. */
.key { display: inline-flex; align-items: center; gap: var(--ui-space-2); margin-inline-start: auto; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.key::before { content: ''; inline-size: max(2px, calc(2 * var(--ui-border-width))); block-size: calc(var(--ui-space-2) * 0.75); background: var(--ui-ink); }
h2 { margin: 0; font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
</style>
