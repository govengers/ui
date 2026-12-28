<script setup lang="ts">
// How the cycle runs: what is planned, what is done, and where the pace leads. The room between the two
// on the last day is what stays open. `report` is how it is, `after` how it would be without the
// issues that are ticked: the plan comes down before anybody has moved something.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Card from '../../../../../ui/Card/Card.vue'
import Chart from '../../../../../ui/Chart/Chart.vue'
import type { ChartGap, ChartSeries } from '../../../../../ui/Chart/chart'
import { formatNumber } from '../../../../../ui/format'
import type { Day } from '../days'
import type { CycleReport } from '../rules/cycle'
import { useWords } from '../words'

const props = defineProps<{ report?: CycleReport | undefined; after?: CycleReport | undefined }>()
/** The day that is looked at; what happened on it stands below. */
const day = defineModel<Day | null>('day', { default: null })
const { t, locale } = useI18n()
const words = useWords()

const now = computed(() => props.after ?? props.report)
const runs = computed(() => now.value?.state === 'current')
const changed = computed(() => props.report !== undefined && now.value!.scope !== props.report.scope)
const categories = computed(() => (now.value?.days ?? []).map(({ day }) => ({ key: day, label: words.full(day), short: words.tick(day) })))
const series = computed((): ChartSeries[] => {
  const days = now.value?.days ?? []
  return [
    { key: 'done', label: t('projects.cycle.done'), values: days.map(({ done }) => done), tone: 1 },
    ...(runs.value ? [{ key: 'forecast', label: t('projects.cycle.forecast'), values: days.map(({ forecast }) => forecast), tone: 1 as const, dashed: true }] : []),
    { key: 'scope', label: t(changed.value ? 'projects.cycle.then' : 'projects.cycle.planned'), values: days.map(({ scope }) => scope), draw: 'step', tone: 'neutral' },
    ...(changed.value ? [{ key: 'before', label: t('projects.cycle.planned'), values: props.report!.days.map(({ day, scope }) => (day < words.today.value ? null : scope)), draw: 'step' as const, compare: 'line' as const }] : []),
  ]
})
const gap = computed((): ChartGap | undefined => {
  const report = now.value
  if (report === undefined || report.forecast === null || report.forecast >= report.scope) return undefined
  const open = words.days(report.scope - report.forecast)
  return { at: report.days.at(-1)!.day, from: runs.value ? 'forecast' : 'done', to: 'scope', label: t(runs.value ? 'projects.cycle.stayOpen' : 'projects.cycle.movedOnGap', { days: open }) }
})
const marks = computed(() => (runs.value ? [{ at: words.today.value, label: t('projects.cycle.today') }] : []))
/** What the forecast is made of, while nobody reads a day. */
const rest = computed(() => {
  if (props.report === undefined || day.value !== null) return undefined
  const { done, scope, days, daysLeft, even } = props.report
  const gone = days.length - daysLeft
  return { value: t('projects.cycle.soFar', { done: formatNumber(done, locale.value), scope: words.ofDays(scope) }), label: runs.value ? t('projects.cycle.pace', { gone, n: days.length, even: formatNumber(even, locale.value) }) : t('projects.cycle.full', { n: days.length }) }
})
/** Issues are planned in half days, and nothing is known more exactly. */
const days = (value: number): string => words.days(Math.round(value * 2) / 2)
/** The same day again lets go of it. */
const pick = (key: string): void => { day.value = key === day.value ? null : key }
</script>

<template>
  <Card class="burn-up">
    <Chart
      :label="t('projects.cycle.chart', { number: now?.number ?? '' })" type="line" :by="t('projects.cycle.by')" :categories="categories" :series="series" :marks="marks" :gap="gap" :rest="rest" :picked="day"
      whole height="var(--course-h)" :format="days" :tick-format="(value) => formatNumber(value, locale)" :loading="report === undefined" @update:picked="pick"
    />
  </Card>
</template>

<style scoped>
.burn-up { --course-h: clamp(12rem, 34dvh, 18rem); }
/* On a phone it leaves room for the question below it. */
@media (max-width: 40rem) { .burn-up { --course-h: 12rem; } }
</style>
