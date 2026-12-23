<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Card from '../Card/Card.vue'
import { formatCurrency, formatDateTime, formatNumber } from '../format'
import Chart from './Chart.vue'
import type { ChartCategory, ChartSeries } from './chart'

const { locale } = useI18n()
const count = (value: number) => formatNumber(value, locale.value)
const euro = (value: number) => formatCurrency(value, locale.value, 'EUR')
const euroShort = (value: number) => formatCurrency(value, locale.value, 'EUR', { notation: 'compact', maximumFractionDigits: 1 })
const seconds = (value: number) => formatNumber(value, locale.value, { style: 'unit', unit: 'second', maximumFractionDigits: 1 })

/** Days from 1 October 2026 on: fixed, so the picture is the same on every render. */
const days = (length: number, first = 0): ChartCategory[] => Array.from({ length }, (_, index) => {
  const day = new Date(2026, 9, 1 + first + index)
  return { key: String(first + index), label: formatDateTime(day, locale.value, { dateStyle: 'medium' }), short: formatDateTime(day, locale.value, { day: 'numeric', month: 'short' }) }
})
const wave = (index: number, base: number, swing: number, shift = 0) => Math.max(0, Math.round(base + swing * Math.sin((index + shift) / 3) + (swing / 3) * Math.cos((index + shift) * 1.7)))
const values = (length: number, base: number, swing: number, shift = 0) => Array.from({ length }, (_, index) => wave(index, base, swing, shift))

const month = days(30)
const revenue: ChartSeries[] = [{ key: 'revenue', label: 'Revenue', tone: 1, values: values(30, 8200, 3400).map((value, index) => (index > 11 && index < 15) || index === 16 ? null : value) }]

const weeks: ChartCategory[] = Array.from({ length: 10 }, (_, index) => ({ key: `w${index}`, label: `Week ${index + 32}`, short: `W${index + 32}` }))
const states: ChartSeries[] = [
  { key: 'done', label: 'Succeeded', tone: 'success', values: values(10, 34, 8) },
  { key: 'retried', label: 'Retried', tone: 'warning', values: values(10, 7, 4, 2) },
  { key: 'failed', label: 'Failed', tone: 'danger', values: values(10, 3, 3, 5) },
]
const teams = ['Intake', 'Assembly', 'Paint', 'Checks', 'Packing', 'Shipping']
const lines: ChartSeries[] = teams.map((label, index) => ({ key: label, label, tone: (index + 1) as 1 | 2 | 3 | 4 | 5 | 6, values: values(24, 14 + index * 7, 5, index * 4) }))
const parts: ChartSeries[] = lines.map((series, index) => ({ ...series, values: values(10, 6 + index, 4, index * 2) }))

// The window moves by a day every two seconds; the category being read stays under the reader.
const first = ref(0)
const windowDays = computed(() => days(14, first.value))
const orders = computed<ChartSeries[]>(() => [{ key: 'orders', label: 'Orders', tone: 1, values: windowDays.value.map((_, index) => wave(first.value + index, 3, 3)) }])
const live = ref(false)
const ticker = setInterval(() => { if (live.value) first.value += 1 }, 2000)
onUnmounted(() => clearInterval(ticker))
</script>

<template>
  <section>
    <h2>Course over time, with days missing; counts per day, live</h2>
    <div class="grid">
      <Card title="Revenue per day, October"><Chart label="Revenue per day, October" type="line" :categories="month" :series="revenue" :format="euro" :tick-format="euroShort" /></Card>
      <Card title="Orders per day, 14 days">
        <template #actions><Button size="sm" variant="ghost" @click="live = !live">{{ live ? 'Stop the days' : 'Move the days' }}</Button></template>
        <Chart label="Orders per day, 14 days" type="bar" whole :categories="windowDays" :series="orders" :format="count" />
      </Card>
    </div>
  </section>
  <section>
    <h2>Several series: six lines (4 to 6 dashed), a status stack, six parts</h2>
    <Card title="Minutes per step, 24 days"><Chart label="Minutes per step, 24 days" type="line" height="14rem" :categories="days(24)" :series="lines" :format="count" /></Card>
    <div class="grid">
      <Card title="Jobs per week, by outcome"><Chart label="Jobs per week, by outcome" type="bar" whole :categories="weeks" :series="states" :format="count" /></Card>
      <Card title="Units per week, by step"><Chart label="Units per week, by step" type="bar" whole :categories="weeks" :series="parts" :format="count" /></Card>
    </div>
  </section>
  <section>
    <h2>Loading, refreshing, empty</h2>
    <div class="grid three">
      <Card title="Median answer time"><Chart label="Median answer time" type="line" height="7rem" :categories="[]" :series="[]" :format="seconds" loading /></Card>
      <Card title="Median answer time"><Chart label="Median answer time, refreshing" type="line" height="7rem" :categories="days(12)" :series="[{ key: 'p50', label: 'Median', tone: 3, values: values(12, 14, 6).map(value => value / 10) }]" :format="seconds" loading /></Card>
      <Card title="Median answer time"><Chart label="Median answer time, empty" type="line" height="7rem" :categories="days(12)" :series="[{ key: 'p50', label: 'Median', tone: 3, values: [] }]" :format="seconds" /></Card>
    </div>
  </section>
</template>

<style scoped>
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(22rem, 100%), 1fr)); gap: var(--ui-space-4); }
.three { grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr)); }
.ui-card + .grid { margin-top: var(--ui-space-4); }
</style>
