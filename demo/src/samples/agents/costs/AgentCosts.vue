<script setup lang="ts">
// One agent of the month: its days, its budget, and what it was charged for: of the month the dearest, of a day that was chosen all of it.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Chart from '../../../../../ui/Chart/Chart.vue'
import Meter from '../../../../../ui/Meter/Meter.vue'
import Sheet from '../../../../../ui/Sheet/Sheet.vue'
import Table, { type TableColumn } from '../../../../../ui/Table/Table.vue'
import { dateOf, dayOf } from '../../../../../ui/dates'
import { october } from '../data/people'
import type { Id } from '../model'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { fateOf, ordinaryDay } from '../rules/costs'
import { get } from '../rules/tables'
import { addDays, startOfDay, startOfMonth } from '../rules/time'
import { useStore } from '../store'
import { useCharges } from './charges'
import type { OpenCosts } from './useCosts'

const props = defineProps<{ id: Id | undefined; shown: OpenCosts }>()
const { t } = useI18n()
const { state, late } = useStore()
const { euro, now, when, longDay, monthName } = useWords()
const { costs, open, day } = props.shown
const chargesOf = useCharges()

/** Kept while it closes. */
const last = ref(props.id)
watch(() => props.id, (next) => { if (next !== undefined) last.value = next })
const own = computed(() => costs.value.agents.find((each) => each.agent.id === last.value))
const from = computed(() => startOfMonth(now.value.getTime()))
const before = computed(() => { const spent = october.spent[last.value ?? '']; return spent === undefined ? '' : t('agents.costs.monthBefore', { month: monthName(addDays(from.value, -1)), cost: euro(spent) }) })
const categories = computed(() => costs.value.days.map((_, at) => { const moment = addDays(from.value, at); return { key: dayOf(new Date(moment)), label: longDay(moment), short: String(at + 1) } }))
/** The day that was chosen, else the dearest one, and what the others are like: without a pointer on it the chart says that. */
const highlight = computed(() => (day.value !== null ? day.value : own.value === undefined ? undefined : categories.value[own.value.days.indexOf(Math.max(...own.value.days))]?.key))
const usual = computed(() => (own.value === undefined ? 0 : ordinaryDay(own.value.days, costs.value.day)))
const charges = computed(() => {
  if (last.value === undefined) return []
  if (day.value === null) return chargesOf(last.value, from.value, Infinity).slice(0, 5)
  const start = startOfDay(dateOf(day.value).getTime())
  return chargesOf(last.value, start, addDays(start, 1))
})
const heading = computed(() => (day.value === null ? t('agents.costs.dearestRuns') : t('agents.costs.onDay', { day: longDay(dateOf(day.value).getTime()), cost: euro(charges.value.reduce((sum, { cost }) => sum + cost, 0)) })))
const columns = computed<TableColumn[]>(() => [{ key: 'title', label: t('agents.agent.runs.run'), wrap: true }, { key: 'at', label: t('agents.agent.runs.started'), phone: 'detail' }, { key: 'cost', label: t('agents.agent.runs.cost'), align: 'end' }])
const rows = computed(() => charges.value.map(({ id, title, at, cost, to }) => ({ id, title, to, at: when(at), cost: euro(cost) })))
const outlook = computed(() => {
  if (own.value === undefined) return ''
  const { spent, budget, reached, pace } = own.value
  return t(`agents.agent.limit.${fateOf(spent, budget, reached)}`, { cost: euro(pace), day: longDay(reached ?? addDays(from.value, costs.value.of - 1)) })
})
</script>

<template>
  <Sheet :model-value="id !== undefined" :title="last ? get(state, 'agents', last).name : ''" @update:model-value="open = undefined">
    <div v-if="own" class="own">
      <div class="sum">
        <Meter :label="t('agents.agent.limit.spent')" :value="own.spent" :limit="own.budget" :format="euro" :warn-at="1" :mark="{ value: own.pace, label: outlook }" />
        <p v-if="before">{{ before }}</p>
        <p v-if="late" class="late">{{ t('agents.costs.late', { day: longDay(addDays(now.getTime(), -1)) }) }}</p>
      </div>
      <Chart type="bar" size="sm" :label="t('agents.costs.perDayOf', { agent: own.agent.name })" :categories="categories" :series="[{ key: 'spent', label: t('agents.costs.spentShort'), values: own.days }]" :format="(value) => euro(Math.round(value))" :tick-format="(value) => euro(value).replace(/[.,]00/, '')" :highlight="highlight" :rest="{ label: t('agents.costs.usualDay'), value: euro(usual) }" />
      <section v-if="rows.length > 0">
        <h3>{{ heading }}</h3>
        <Table :columns="columns" :rows="rows" row-key="id" :caption="heading" frameless density="compact" :row-to="(row) => row.to" />
      </section>
    </div>
    <template #actions="{ close }">
      <!-- The chart is the first control: focus there would begin a reading, and Escape would end that instead of the sheet. -->
      <Button autofocus @click="close">{{ t('agents.costs.close') }}</Button>
      <Button v-if="last" :to="linkTo('agents.detail', { id: last }, { tab: 'limits' })!">{{ t('agents.costs.toLimits') }}</Button>
    </template>
  </Sheet>
</template>

<style scoped>
.own { display: grid; gap: var(--ui-space-6); /* The runs begin where their heading begins. */ --ui-table-inset: var(--ui-table-bleed); --ui-table-out: var(--ui-table-bleed); }
.sum { display: grid; gap: var(--ui-space-2); }
p { margin: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.late { color: var(--ui-warning-ink); }
h3 { margin: 0 0 var(--ui-space-2); font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
</style>
