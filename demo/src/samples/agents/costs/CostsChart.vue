<script setup lang="ts">
// Every day of the month until today. The day that stands out says why; a day that is pressed is the one the
// table below shows.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Chart from '../../../../../ui/Chart/Chart.vue'
import { useWords } from '../parts/words'
import { ordinaryDay } from '../rules/costs'
import { addDays, startOfMonth } from '../rules/time'
import { dayOf } from '../../../../../ui/dates'
import type { OpenCosts } from './useCosts'

const props = defineProps<{ shown: OpenCosts; loading: boolean }>()
const { t } = useI18n()
const { euro, longDay, now } = useWords()
const { costs, day, out } = props.shown

const cents = (value: number): string => euro(Math.round(value))
const categories = computed(() => costs.value.days.map((_, at) => { const moment = addDays(startOfMonth(now.value.getTime()), at); return { key: dayOf(new Date(moment)), label: longDay(moment), short: String(at + 1) } }))
const dear = computed(() => out.value.dear[0])
const dearDay = computed(() => (dear.value ? dayOf(new Date(dear.value.run.startedAt)) : undefined))
const usual = computed(() => ordinaryDay(costs.value.days, costs.value.day))
</script>

<template>
  <section class="chart">
    <Chart
      v-model:picked="day" type="bar" :label="t('agents.costs.perDay')" :categories="loading ? [] : categories" :series="[{ key: 'spent', label: t('agents.costs.spentShort'), values: loading ? [] : costs.days }]" :format="cents" :loading="loading"
      :tick-format="(value) => euro(value).replace(/[.,]00/, '')" :rest="day === null ? { label: t('agents.costs.usualDay'), value: cents(usual) } : undefined" v-bind="dearDay ? { ...(day === null ? { highlight: dearDay } : {}), marks: [{ at: dearDay, label: t('agents.costs.oneRun', { day: euro(costs.days[new Date(dear!.run.startedAt).getDate() - 1]!), cost: euro(dear!.run.cost) }) }] } : {}" height="clamp(9rem, 14vw, 14rem)" :by="t('agents.costs.day')"
    />
  </section>
</template>

<style scoped>
.chart { min-inline-size: 0; }
</style>
