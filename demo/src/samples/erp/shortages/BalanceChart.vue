<script setup lang="ts">
// What is left of the part at the end of each day; what is missing hangs below the line. With ticked
// fixes the bars show what they would make of it, over the outline of how it stands. On the same days, under
// it, the page can say whom that hits.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Chart from '../../../../../ui/Chart/Chart.vue'
import type { ChartSeries } from '../../../../../ui/Chart/chart'
import { formatNumber } from '../../../../../ui/format'
import { useWords } from '../words'
import type { ShortageDetail } from '../world/reads'

defineSlots<{ under?: (scope: { across: (index: number) => number }) => unknown }>()
const props = defineProps<{ detail: Pick<ShortageDetail, 'name' | 'unit' | 'safety' | 'days' | 'balance' | 'draft'> }>()
const { t, locale } = useI18n()
const words = useWords()
const categories = computed(() => props.detail.days.map((day) => ({ key: day, label: words.value.weekday(day), short: words.value.day(day) })))
const values = computed(() => props.detail.draft?.balance ?? props.detail.balance)
const series = computed((): ChartSeries[] => [
  { key: 'left', label: t('erp.shortages.stock'), tone: 'neutral', below: 'danger', values: values.value },
  // Also before the first tick, without values: its name has its room, and the bars stay where they are.
  { key: 'before', label: t('erp.shortages.withoutFixes'), compare: 'outline', values: props.detail.draft === null ? [] : props.detail.balance },
])
const say = (value: number): string => (value < 0 ? t('erp.shortages.short', { quantity: words.value.quantity(-value, props.detail.unit) }) : words.value.quantity(value, props.detail.unit))
/** What to see at rest: the day it is worst. */
const worst = computed(() => {
  const lowest = Math.min(...values.value)
  return { label: t('erp.shortages.lowest', { day: words.value.day(props.detail.days[values.value.indexOf(lowest)]!) }), value: say(lowest) }
})
</script>

<template>
  <Chart :label="t('erp.shortages.balanceOf', { name: detail.name })" type="bar" height="5.5rem" :by="t('erp.shortages.dayHead')" :categories="categories" :series="series" :rest="worst"
    :marks="detail.safety > 0 ? [{ value: detail.safety, label: t('erp.shortages.safety') }] : []" :format="say" :tick-format="(value: number) => formatNumber(value, locale)">
    <template v-if="$slots.under" #under="{ across }"><slot name="under" :across="across" /></template>
  </Chart>
</template>
