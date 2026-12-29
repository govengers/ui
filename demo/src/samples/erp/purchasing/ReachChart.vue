<script setup lang="ts">
// What a purchase order does to the stock of one item, day by day: the bars are the stock with it, the
// outline is the stock without it. Whoever approves sees what happens if they do not.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Chart from '../../../../../ui/Chart/Chart.vue'
import type { ChartSeries } from '../../../../../ui/Chart/chart'
import { formatNumber } from '../../../../../ui/format'
import { useWords } from '../words'
import type { Purchase } from '../world/incoming'

const props = defineProps<{ reach: Purchase['reach'][number]; days: readonly string[] }>()
const { t, locale } = useI18n()
const words = useWords()
const categories = computed(() => props.days.map((day) => ({ key: day, label: words.value.weekday(day), short: words.value.day(day) })))
const series = computed((): ChartSeries[] => [
  { key: 'after', label: t('erp.buy.withIt'), tone: 'neutral', below: 'danger', values: props.reach.after },
  { key: 'before', label: t('erp.buy.withoutIt'), compare: 'outline', values: props.reach.before },
])
const say = (value: number): string => (value < 0 ? t('erp.shortages.short', { quantity: words.value.quantity(-value, props.reach.unit) }) : words.value.quantity(value, props.reach.unit))
/** The least there is from the day it comes: what runs out before does so with it, too, and then the label says from when it counts. */
const lowest = computed(() => {
  const { before, after } = props.reach
  const from = Math.max(0, before.findIndex((left, day) => left !== after[day]))
  const least = Math.min(...before.slice(from))
  const [key, day] = Math.min(...before) < least ? ['lowestFrom', from] : ['lowestWithout', before.indexOf(least, from)]
  return { label: t(`erp.buy.${key}`, { day: words.value.day(props.days[day]!) }), value: say(least) }
})
</script>

<template>
  <figure>
    <figcaption>{{ reach.name }}</figcaption>
    <Chart :label="t('erp.shortages.balanceOf', { name: reach.name })" type="bar" height="8rem" :by="t('erp.shortages.dayHead')" :categories="categories" :series="series" :rest="lowest"
      :marks="reach.safety > 0 ? [{ value: reach.safety, label: t('erp.shortages.safety') }] : []" :format="say" :tick-format="(value: number) => formatNumber(value, locale)" />
  </figure>
</template>

<style scoped>
figure { display: grid; gap: var(--ui-space-2); min-width: 0; margin: 0; }
figcaption { font-weight: var(--ui-weight-medium); }
</style>
