<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BrandPanel from '../BrandPanel/BrandPanel.vue'
import Button from '../Button/Button.vue'
import Card from '../Card/Card.vue'
import Checkbox from '../Checkbox/Checkbox.vue'
import { formatCurrency, formatDateTime, formatNumber } from '../format'
import Chart from './Chart.vue'
import type { ChartCategory, ChartSeries } from './chart'

const { locale } = useI18n()
const count = (value: number) => formatNumber(value, locale.value)
const euro = (value: number) => formatCurrency(value, locale.value, 'EUR', { maximumFractionDigits: 0 })
const euroShort = (value: number) => formatCurrency(value, locale.value, 'EUR', { notation: 'compact', maximumFractionDigits: 1, useGrouping: true })
const minutes = (value: number) => formatNumber(value, locale.value, { style: 'unit', unit: 'minute' })

/** Months of a year, and days from a date on, as categories. */
const monthsOf = (year: number, length = 12): ChartCategory[] => Array.from({ length }, (_, index) => {
  const start = new Date(year, index, 1)
  return { key: `${year}-${index + 1}`, label: formatDateTime(start, locale.value, { month: 'long', year: 'numeric' }), short: formatDateTime(start, locale.value, { month: 'short' }) }
})
const daysFrom = (start: Date, length: number): ChartCategory[] => Array.from({ length }, (_, index) => {
  const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index)
  return { key: formatDateTime(day, 'sv', { dateStyle: 'short' }), label: formatDateTime(day, locale.value, { weekday: 'short', day: 'numeric', month: 'long' }), short: formatDateTime(day, locale.value, { day: 'numeric', month: 'short' }) }
})
const sum = (values: (number | null)[]) => values.reduce<number>((all, value) => all + (value ?? 0), 0)

// A workshop that builds and repairs cargo bikes.
const year = monthsOf(2026)
const thisYear = [38_420, 41_180, 57_960, 66_310, 74_850, 71_240, 69_730, 58_190, 63_470, 55_820, 47_360, 52_640]
const lastYear = [35_110, 33_870, 49_240, 58_620, 63_480, 66_950, 61_020, 54_380, 52_710, 49_930, 44_150, 41_270]
const revenue: ChartSeries[] = [
  { key: 'revenue', label: '2026', values: thisYear },
  { key: 'before', label: '2025', values: lastYear, compare: 'line' },
]

// What was earned: two months ended in the red.
const result = [2_140, -3_860, 5_930, 9_470, 12_880, 10_210, 8_640, -1_920, 6_350, 4_160, 1_490]
const picked = ref<string | null>('2026-8')
const reasons: Record<string, string> = { '2026-2': 'A frame jig was replaced for 7,400.', '2026-8': 'Two weeks closed for the summer break.' }
const month = computed(() => year.find(({ key }) => key === picked.value))

// What the account holds on each day, and what it holds when customers pay when they are due.
const account = daysFrom(new Date(2026, 11, 8), 28)
const balanceAfter = (start: number, moves: Record<number, number>) => account.map((_, index) => start + sum(Object.entries(moves).filter(([day]) => Number(day) <= index).map(([, amount]) => amount)))
const outgoing = { 1: -3_525, 2: -5_870, 3: -1_119, 7: -640, 20: -1_280, 23: -9_397 }
const cash: ChartSeries[] = [
  { key: 'paid', label: 'If all customers pay on time', values: balanceAfter(17_714, { ...outgoing, 5: 2_410, 9: 3_180, 16: 1_895 }), dashed: true, tone: 'neutral' },
  { key: 'sure', label: 'If nobody pays', values: balanceAfter(17_714, outgoing), tone: 'main', below: 'danger' },
]

// Hub motors in stock, and what an express delivery would make of it.
const stockDays = daysFrom(new Date(2027, 0, 11), 14)
const stock = [42, 36, 36, 28, 19, 19, 19, 7, -5, -17, -17, -29, 31, 24]
const express = ref(false)
const motors = computed<ChartSeries[]>(() => [
  { key: 'stock', label: 'Left at the end of the day', values: express.value ? stock.map((left, index) => (index > 7 && index < 12 ? left + 40 : left)) : stock, below: 'danger' },
  ...(express.value ? [{ key: 'now', label: 'Without the delivery', values: stock, compare: 'outline' as const }] : []),
])

// Two weeks of work: 70 days planned, 38 done on the seventh day.
const sprint = daysFrom(new Date(2027, 1, 1), 12)
const pace: ChartSeries[] = [
  { key: 'done', label: 'Done', values: [4, 9, 13, 20, 26, 26, 26, 31, 38, null, null, null], tone: 1 },
  { key: 'scope', label: 'Planned', values: [64, 65, 67, 69, 70, 70, 70, 70, 70, 70, 70, 70], draw: 'step', tone: 'neutral' },
  { key: 'forecast', label: 'At this pace', values: [null, null, null, null, null, null, null, null, 38, 43, 49, 54], tone: 1, dashed: true },
]

const weeks: ChartCategory[] = Array.from({ length: 10 }, (_, index) => ({ key: `w${index + 32}`, label: `Week ${index + 32}`, short: `W${index + 32}` }))
const outcome: ChartSeries[] = [
  { key: 'first', label: 'Passed at once', tone: 'success', values: [37, 36, 36, 42, 44, 40, 39, 42, 39, 41] },
  { key: 'again', label: 'After rework', tone: 'warning', values: [8, 11, 12, 10, 10, 11, 10, 6, 6, 4] },
  { key: 'scrap', label: 'Scrapped', tone: 'danger', values: [5, 5, 6, 5, 3, 2, 2, 1, 0, 1] },
]
const sideBySide = ref(false)
const channels: ChartSeries[] = [
  { key: 'shop', label: 'Shop', values: [212, 198, 241, 263] },
  { key: 'web', label: 'Web', values: [148, 171, 169, 204] },
  { key: 'fleet', label: 'Fleets', values: [64, 92, 81, 118] },
]
const quarters: ChartCategory[] = [1, 2, 3, 4].map(quarter => ({ key: `q${quarter}`, label: `Quarter ${quarter}, 2026`, short: `Q${quarter}` }))

// A new spray booth on 14 October halves the time for paint; the check takes longer since. Working days only.
const october = daysFrom(new Date(2026, 9, 5), 19).filter((_, index) => index % 7 < 5)
const steps: ChartSeries[] = [
  { key: 'frame', label: 'Frame', values: [34, 36, 33, 35, 38, 37, 34, 35, 33, 36, 35, 34, 37, 33, 35] },
  { key: 'paint', label: 'Paint', values: [47, 44, 49, 52, 46, 48, 51, 29, 26, 24, 25, 23, 24, 22, 23] },
  { key: 'wheels', label: 'Wheels', values: [18, 17, 21, 19, 18, 22, 19, 18, 20, 17, 19, 21, 18, 20, 19] },
  { key: 'motor', label: 'Motor', values: [26, 28, 25, 27, 31, 29, 27, 33, 30, 28, 27, 26, 29, 28, 26] },
  { key: 'check', label: 'Check', values: [12, 11, 13, 12, 14, 12, 13, 19, 24, 22, 26, 25, 29, 27, 31] },
  { key: 'packing', label: 'Packing', values: [9, 8, 9, 11, 10, 8, 9, 10, 9, 12, 9, 8, 10, 9, 9] },
]

const fuel = monthsOf(2026, 11).slice(6)
const price: ChartSeries[] = [{ key: 'price', label: 'Price', values: [1.612, 1.648, 1.655, 1.701, 1.738] }]
const perLitre = (value: number) => formatCurrency(value, locale.value, 'EUR', { minimumFractionDigits: 3 })

const answers: ChartSeries[] = [{ key: 'median', label: 'Median', values: [14, 16, 13, 18, 21, 17, 15, 12, 13, 11, 12, 9] }]
const answerDays = daysFrom(new Date(2026, 9, 12), 12)
// Both reads work on the second try, after a moment.
const reads = reactive<Record<'first' | 'later', 'failed' | 'trying' | 'done'>>({ first: 'failed', later: 'failed' })
const again = (which: keyof typeof reads) => { reads[which] = 'trying'; setTimeout(() => { reads[which] = 'done' }, 900) }
</script>

<template>
  <section>
    <h2>The one figure of a page</h2>
    <Card>
      <Chart
        label="Revenue per month, 2026 and 2025" type="area" size="figure" by="Month" :categories="year" :series="revenue" :format="euro" :tick-format="euroShort"
        :rest="{ value: euro(sum(thisYear)), label: `Revenue in 2026, ${euro(sum(thisYear) - sum(lastYear))} more than in 2025` }"
      />
    </Card>
  </section>

  <section>
    <h2>Profit and loss, one month chosen</h2>
    <Card title="Result per month, 2026">
      <Chart v-model:picked="picked" label="Result per month, 2026" type="bar" by="Month" :categories="year.slice(0, 11)" :series="[{ key: 'result', label: 'Result', values: result }]" :format="euro" :tick-format="euroShort" />
      <p class="note">{{ month ? `${month.label}: ${reasons[month.key] ?? 'Nothing out of the ordinary.'}` : 'Choose a month.' }}</p>
    </Card>
  </section>

  <section>
    <h2>What is on the account until the wages are paid</h2>
    <Card title="Business account, next four weeks">
      <Chart
        label="Balance of the business account, next four weeks" type="step" by="Day" :categories="account" :series="cash" :format="euro" :tick-format="euroShort" :marks="[{ at: '2026-12-31', label: 'Wages' }, { value: 5000, label: 'Reserve' }]"
        :rest="{ value: euro(-4117), label: `on 31 December, or ${euro(3368)} if all customers pay on time: both below the reserve` }"
      />
    </Card>
  </section>

  <section>
    <h2>A draft against what stands</h2>
    <Card title="Hub motors in stock">
      <Chart label="Hub motors in stock, two weeks" type="bar" whole by="Day" height="10rem" :categories="stockDays" :series="motors" :format="count" :marks="[{ value: 10, label: 'Minimum' }]" />
      <Checkbox v-model="express" label="40 pieces by express on 19 January, €248.00" />
    </Card>
  </section>

  <section>
    <h2>Where a cycle stands today</h2>
    <Card title="Days of work, cycle 29">
      <Chart label="Days of work in cycle 29" type="line" by="Day" :categories="sprint" :series="pace" :format="count" whole :marks="[{ at: '2027-02-09', label: 'Today' }]" :gap="{ at: '2027-02-12', from: 'forecast', to: 'scope', label: '16 days stay open' }" />
    </Card>
  </section>

  <section>
    <h2>Parts of a whole over time</h2>
    <div class="grid">
      <Card title="Bikes per week, by outcome"><Chart label="Bikes per week, by outcome" type="bar" whole by="Week" :categories="weeks" :series="outcome" :format="count" /></Card>
      <Card title="Orders per quarter, by channel">
        <template #actions><Button size="sm" variant="ghost" @click="sideBySide = !sideBySide">{{ sideBySide ? 'Stack the bars' : 'Put bars side by side' }}</Button></template>
        <Chart label="Orders per quarter, by channel" type="bar" whole :grouped="sideBySide" by="Quarter" :categories="quarters" :series="channels" :format="count" />
      </Card>
    </div>
  </section>

  <section>
    <h2>Six lines, one of them followed by its name</h2>
    <Card title="Minutes per bike and step, October"><Chart label="Minutes per bike and step, 5 to 23 October" type="line" height="14rem" by="Day" :categories="october" :series="steps" :format="count" :marks="[{ at: '2026-10-14', label: 'New spray booth' }]" /></Card>
  </section>

  <section>
    <h2>Each bar with its value, on the brand's ground</h2>
    <div class="grid">
      <div class="lead"><BrandPanel plain><p class="sentence ui-display">Most bikes left the workshop in May.</p><Chart ground="chrome" values label="Bikes finished per month" type="bar" whole by="Month" highlight="2026-5" :categories="year.slice(0, 6)" :series="[{ key: 'bikes', label: 'Bikes', values: [18, 21, 29, 34, 41, 37] }]" :format="count" /></BrandPanel></div>
      <Card title="Price of steel tube, per metre"><Chart label="Price of steel tube per metre, July to November 2026" type="line" fit by="Month" :categories="fuel" :series="price" :format="perLitre" /></Card>
    </div>
  </section>

  <section>
    <h2>Loading, refreshing, nothing yet, failed</h2>
    <div class="grid">
      <Card title="Minutes to an answer"><Chart size="sm" label="Minutes to an answer, loading" type="line" :categories="[]" :series="[]" :format="minutes" loading /></Card>
      <Card title="Orders per day"><Chart size="sm" label="Orders per day, loading" type="bar" :categories="[]" :series="[]" :format="count" loading /></Card>
      <Card title="Minutes to an answer"><Chart size="sm" label="Minutes to an answer, refreshing" type="area" :categories="answerDays" :series="answers" :format="minutes" :tick-format="count" loading /></Card>
      <Card title="Minutes to an answer"><Chart size="sm" label="Minutes to an answer, nothing yet" type="line" :categories="answerDays" :series="[]" :format="minutes"><template #empty>Nobody has written since 12 October</template></Chart></Card>
      <Card title="Minutes to an answer"><Chart size="sm" label="Minutes to an answer, failed" type="line" :categories="reads.first === 'done' ? answerDays : []" :series="reads.first === 'done' ? answers : []" :format="minutes" :tick-format="count" :error="reads.first === 'done' ? undefined : 'The figures could not be loaded.'" :loading="reads.first === 'trying'" @retry="again('first')" /></Card>
      <Card title="Minutes to an answer"><Chart size="sm" label="Minutes to an answer, out of date" type="line" :categories="answerDays" :series="answers" :format="minutes" :tick-format="count" :error="reads.later === 'done' ? undefined : 'Not updated since 08:52.'" :loading="reads.later === 'trying'" @retry="again('later')" /></Card>
    </div>
  </section>
</template>

<style scoped>
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(22rem, 100%), 1fr)); gap: var(--ui-grid-gap); }
.note { margin-top: var(--ui-space-2); color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.lead { min-height: 22rem; overflow: hidden; border-radius: var(--ui-radius-card); }
.lead .ui-chart { margin-top: auto; }
.sentence { max-width: 18ch; font-size: var(--ui-text-2xl); line-height: var(--ui-leading-tight); }
</style>
