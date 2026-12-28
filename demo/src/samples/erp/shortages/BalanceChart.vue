<script setup lang="ts">
// What is left of the part at the end of each day, and what is missing; with ticked fixes the bars
// show what they would make of it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Chart from '../../../../../ui/Chart/Chart.vue'
import { formatNumber } from '../../../../../ui/format'
import { useWords } from '../words'
import type { ShortageDetail } from '../world/reads'

const props = defineProps<{ detail: ShortageDetail }>()
const { t, locale } = useI18n()
const words = useWords()
const categories = computed(() => props.detail.days.map((day) => ({ key: day, label: words.value.weekday(day), short: words.value.day(day) })))
const values = computed(() => props.detail.draft?.balance ?? props.detail.balance)
/** Chart counts from zero up, so what is missing is a series of its own beside what is left. */
const series = computed(() => [
  { key: 'left', label: t('erp.shortages.left'), tone: 'neutral' as const, values: values.value.map((value) => Math.max(0, value)) },
  { key: 'missing', label: t('erp.shortages.missing'), tone: 'danger' as const, values: values.value.map((value) => Math.max(0, -value)) },
])
</script>

<template>
  <Chart :label="t('erp.shortages.balanceOf', { name: detail.name })" type="bar" height="9rem" :categories="categories" :series="series"
    :format="(value: number) => words.quantity(value, detail.unit)" :tick-format="(value: number) => formatNumber(value, locale)" />
</template>
