<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import Card from '../Card/Card.vue'
import Table, { type TableColumn } from '../Table/Table.vue'
import { formatCurrency, formatNumber } from '../format'
import Sparkline from './Sparkline.vue'

const { locale } = useI18n()
const euro = (value: number) => formatCurrency(value, locale.value, 'EUR', { maximumFractionDigits: 0 })

const columns: TableColumn[] = [
  { key: 'shop', label: 'Shop' },
  { key: 'course', label: 'Twelve weeks', width: '10rem' },
  { key: 'week', label: 'This week', align: 'end', width: '8rem' },
]
// The till of each shop, in euro per week.
const shops = [
  { shop: 'Hafenstraße', weeks: [8_140, 7_920, 8_610, 9_050, 8_870, 9_330, 9_720, 9_410, 10_180, 10_640, 10_290, 11_360] },
  { shop: 'Altmarkt', weeks: [12_480, 12_910, 12_350, 11_870, 11_540, 10_460, 9_980, 9_230, 8_520, 8_110, 7_760, 7_340] },
  { shop: 'Südbahnhof', weeks: [6_210, 6_480, 5_990, 6_330, 6_270, 6_520, 6_140, 6_390, 6_450, 6_080, 6_360, 6_410] },
  { shop: 'Kanalufer', weeks: [null, null, null, null, 2_140, 3_380, 4_120, 4_870, 5_260, 5_510, 5_940, 6_220] },
].map(row => ({ ...row, week: row.weeks.at(-1)! }))

const visits = [31, 28, 35, 42, 40, 38, 47, 52, 49, 55, 61, 58]
const returns = [2, 0, 1, 4, 3, 0, 0, 2, 5, 1, 2, 3, 6, 4]
const balance = [1_240, 860, 310, -240, -610, -180, 420, 980]
</script>

<template>
  <section>
    <h2>The course beside each number</h2>
    <Card title="Sales per shop, weeks 40 to 51" flush>
      <Table :columns="columns" :rows="shops" row-key="shop" caption="Sales per shop, twelve weeks" frameless>
        <template #cell-course="{ row }"><Sparkline size="sm" :values="row.weeks" :range="[2_000, 12_500]" :label="`${row.shop}, sales per week over twelve weeks, ${euro(row.week)} this week`" /></template>
        <template #cell-week="{ row }">{{ euro(row.week) }}</template>
      </Table>
    </Card>
  </section>
  <section>
    <h2>Under a figure</h2>
    <div class="grid">
      <Card><p>Visits today</p><strong>{{ formatNumber(58, locale) }}</strong><Sparkline :values="visits" :ends="['17 Dec', 'today']" label="Visits per day from 17 to 28 December, 58 today" /></Card>
      <Card><p>Returned today</p><strong>4</strong><Sparkline type="bar" :values="returns" :ends="['15 Dec', 'today']" label="Parcels returned per day from 15 to 28 December, 4 today" /></Card>
      <Card><p>In the till</p><strong>{{ euro(980) }}</strong><Sparkline :values="balance" :ends="['21 Dec', 'today']" label="Balance of the till from 21 to 28 December, 980 euros today; below zero on three days" /></Card>
      <Card><p>Answered within an hour, 90% wanted</p><strong>84%</strong><Sparkline tone="danger" :values="[94, 95, 92, 93, 91, 88, 86, 84]" :level="90" :ends="['21 Dec', 'today']" label="Share of messages answered within an hour from 21 to 28 December, 84 percent today, 90 wanted" /></Card>
    </div>
  </section>
  <section>
    <h2>Days missing, always the same, the first day, loading</h2>
    <div class="grid">
      <Card><p>Three days without data</p><Sparkline :values="[12, 14, 13, null, null, 18, null, 16, 19, 21]" label="Orders per day over ten days, three of them missing, 21 today" /></Card>
      <Card><p>Four a day</p><Sparkline :values="[4, 4, 4, 4]" label="Four orders on each of the last four days" /></Card>
      <Card><p>The first day</p><Sparkline :values="[7]" label="Seven orders on the first day" /></Card>
      <Card><p>Not here yet</p><Sparkline :values="[]" :ends="['17 Dec', 'today']" label="Orders per day" loading /></Card>
    </div>
  </section>
</template>

<style scoped>
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(14rem, 100%), 1fr)); gap: var(--ui-grid-gap); }
p { margin-bottom: var(--ui-space-1); font-size: var(--ui-text-sm); color: var(--ui-muted); }
strong { display: block; margin-bottom: var(--ui-space-3); font-size: var(--ui-text-xl); font-weight: var(--ui-weight-semibold); }
</style>
