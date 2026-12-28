<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import Card from '../Card/Card.vue'
import Skeleton from '../Skeleton/Skeleton.vue'
import Table, { type TableColumn } from '../Table/Table.vue'
import { formatCurrency, formatPercent } from '../format'
import Sparkline from './Sparkline.vue'

const { locale } = useI18n()
const euro = (value: number) => formatCurrency(value, locale.value, 'EUR', { maximumFractionDigits: 0 })

const columns: TableColumn[] = [
  { key: 'shop', label: 'Shop' },
  { key: 'course', label: 'Twelve weeks', width: '9rem' },
  { key: 'week', label: 'This week', align: 'end', width: '8rem', phone: 'figure' },
  { key: 'change', label: 'Since week 40', align: 'end', width: '11rem', phone: 'detail' },
]
// The till of each shop, in euro per week.
const shops = [
  { shop: 'Altmarkt', weeks: [12_480, 12_910, 12_350, 11_870, 11_540, 10_460, 9_980, 9_230, 8_520, 8_110, 7_760, 7_340] },
  { shop: 'Hafenstraße', weeks: [8_140, 7_920, 8_610, 9_050, 8_870, 9_330, 9_720, 9_410, 10_180, 10_640, 10_290, 11_360] },
  { shop: 'Südbahnhof', weeks: [6_210, 6_480, 5_990, 6_330, 6_270, 6_520, 6_140, 6_390, 6_450, 6_080, 6_360, 6_410] },
  { shop: 'Kanalufer', weeks: [null, null, null, null, 2_140, 3_380, 4_120, 4_870, 5_260, 5_510, 5_940, 6_220] },
].map((row) => {
  const [first, week] = [row.weeks[0], row.weeks.at(-1)!]
  return { ...row, week, change: first ? week / first - 1 : null }
})
/** One scale for all of them, from nothing to the best week of any shop. */
const range: [number, number] = [0, Math.max(...shops.flatMap(({ weeks }) => weeks.map(value => value ?? 0)))]
const signed = (share: number) => `${share > 0 ? '+' : ''}${formatPercent(share, locale.value)}`
const told = ({ shop, weeks, change }: (typeof shops)[number]) => {
  const [first, last] = [weeks.find(value => value !== null)!, weeks.at(-1)!]
  return `${shop}: sales per week went from ${euro(first)} to ${euro(last)}${change === null ? ' in the eight weeks since it opened' : ', twelve weeks'}`
}

const returns = [2, 0, 1, 4, 3, 0, 0, 2, 5, 1, 2, 3, 6, 4]
const balance = [1_240, 860, 310, -240, -610, -180, 420, 980]
</script>

<template>
  <section>
    <h2>Who is falling, beside each number</h2>
    <Card class="shops" title="Sales per shop, weeks 40 to 51" flush>
      <Table :columns="columns" :rows="shops" row-key="shop" caption="Sales per shop, twelve weeks" frameless>
        <template #cell-course="{ row }"><Sparkline type="bar" size="sm" :values="row.weeks" :range="range" :label="told(row)" /></template>
        <template #cell-week="{ row }">{{ euro(row.week) }}</template>
        <template #cell-change="{ row }">{{ row.change === null ? 'opened in week 44' : signed(row.change) }}</template>
      </Table>
    </Card>
  </section>
  <section>
    <h2>Under a figure, the one that needs somebody first</h2>
    <div class="grid lead">
      <Card><p>Answered within an hour</p><strong>84%</strong><p>6 points below the target of 90%, the third day below it</p><Sparkline tone="danger" :values="[94, 95, 92, 93, 91, 88, 86, 84]" :level="90" :ends="['21 Dec', 'today']" label="Share of messages answered within an hour: it fell from 94 to 84 percent from 21 to 28 December, and is below the target of 90 percent for the third day" /></Card>
      <Card><p>Returned today</p><strong>4</strong><Sparkline type="bar" :values="returns" :ends="['15 Dec', 'today']" label="Parcels returned per day from 15 to 28 December: at most 6, on three days none" /></Card>
      <Card><p>In the till</p><strong>{{ euro(980) }}</strong><Sparkline :values="balance" :ends="['21 Dec', 'today']" label="Balance of the till from 21 to 28 December: below zero from the 24th to the 26th, 980 euros today" /></Card>
    </div>
  </section>
  <section>
    <h2>Readings missing, always the same, the first one, loading</h2>
    <div class="grid">
      <Card><p>Cold store, three readings missing</p><strong>5.1 °C</strong><Sparkline :values="[4.1, 4.3, 4.2, null, null, 4.6, null, 4.4, 4.8, 5.1]" :ends="['9:00', 'now']" label="Temperature of the cold store since 9:00, three of ten readings missing: from 4.1 to 5.1 degrees" /></Card>
      <Card><p>Freezer, always the same</p><strong>-18 °C</strong><Sparkline :values="[-18, -18, -18, -18]" :ends="['9:00', 'now']" label="Temperature of the freezer since 9:00: 18 degrees below zero all the time" /></Card>
      <Card><p>Drying room, measured since now</p><strong>31.5 °C</strong><Sparkline :values="[31.5]" label="Temperature of the drying room: the first reading, 31.5 degrees" /></Card>
      <Card><p>Orders, not here yet</p><strong><Skeleton width="3rem" /></strong><Sparkline type="bar" :values="[]" :ends="['17 Dec', 'today']" label="Orders per day" loading /></Card>
    </div>
  </section>
</template>

<style scoped>
.shops { max-width: 64rem; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(14rem, 100%), 1fr)); gap: var(--ui-grid-gap); }
@media (min-width: 60rem) { .lead { grid-template-columns: 2fr 1fr 1fr; } }
p { margin-bottom: var(--ui-space-1); font-size: var(--ui-text-sm); color: var(--ui-muted); }
strong { display: block; margin-bottom: var(--ui-space-3); font-size: var(--ui-text-xl); font-weight: var(--ui-weight-semibold); }
strong + p { margin-block: calc(-1 * var(--ui-space-2)) var(--ui-space-3); }
</style>
