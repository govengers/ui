<script setup lang="ts">
// How much is finished in a cycle, and what of the plan was not. The figures are those of all teams: of
// the cycles before the first issue only the sums are known. A press on a bar rests on it, and the link
// beside its figures leads to that cycle.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Card from '../../../../../ui/Card/Card.vue'
import Chart from '../../../../../ui/Chart/Chart.vue'
import type { ChartSeries } from '../../../../../ui/Chart/chart'
import { textIn, useAddress } from '../../../../../ui/address'
import { formatNumber } from '../../../../../ui/format'
import { to } from '../areas'
import type { FlowReport } from '../rules/pace'
import { useWords } from '../words'

const props = defineProps<{ flow: FlowReport | undefined; /** Why it could not be read. */ error?: string | undefined }>()
const emit = defineEmits<{ retry: [] }>()
const { t, locale } = useI18n()
const words = useWords()

const { query, write } = useAddress()
const picked = computed(() => textIn(query.value, 'cycle') ?? null)
/** The same bar again lets go of it. */
const pick = (key: string): void => write({ cycle: key === picked.value ? undefined : key })

const cycles = computed(() => props.flow?.cycles ?? [])
const categories = computed(() => cycles.value.map(({ number }) => ({ key: String(number), label: t('projects.cycle.other', { number }), short: String(number) })))
const series = computed((): ChartSeries[] => [
  { key: 'done', label: t('projects.flow.done'), values: cycles.value.map(({ done }) => done), tone: 1 },
  { key: 'left', label: t('projects.flow.left'), values: cycles.value.map(({ left }) => left), tone: 'quiet' },
])
const average = computed(() => props.flow?.average ?? null)
const marks = computed(() => (average.value === null ? [] : [{ value: average.value, label: t('projects.flow.average') }]))
/** Its page has nothing to add where only the sums are known. */
const known = (key: string): boolean => cycles.value.some(({ number, issues }) => String(number) === key && issues > 0)
</script>

<template>
  <Card :title="average === null ? t('projects.flow.chart') : t('projects.flow.cycles', { days: words.days(average) })" :description="average === null ? undefined : t('projects.flow.cyclesText')">
    <Chart type="bar" whole height="10rem" :label="t('projects.flow.chart')" :by="t('projects.nav.cycle')" :categories="categories" :series="series" :marks="marks" :format="words.days" :tick-format="(value) => formatNumber(value, locale)" :picked="picked" :loading="flow === undefined && !error" :error="error" @retry="emit('retry')" @update:picked="pick">
      <template #reading="{ category }"><RouterLink v-if="to('cycle') && known(category.key)" class="to" :to="to('cycle', { params: { number: category.key } })!" :aria-label="t('projects.flow.toCycleLong', { number: category.key })">{{ t('projects.flow.toCycle') }}</RouterLink></template>
    </Chart>
  </Card>
</template>

<style scoped>
/* A finger finds the link without the line above the bars getting higher. */
@media (pointer: coarse) {
  .to { display: inline-flex; align-items: center; min-height: var(--ui-touch-min); margin-block: calc((1lh - var(--ui-touch-min)) / 2); }
}
</style>
