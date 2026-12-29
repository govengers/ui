<script setup lang="ts">
import { reactive } from 'vue'
import { useI18n } from 'vue-i18n'
import Meter from '../Meter/Meter.vue'
import Sparkline from '../Sparkline/Sparkline.vue'
import { formatCurrency, formatNumber, formatPercent } from '../format'
import StatusTile from './StatusTile.vue'

const { locale } = useI18n()
const euro = (value: number) => formatCurrency(value, locale.value, 'EUR', { maximumFractionDigits: 0 })
const cents = (value: number) => formatCurrency(value, locale.value, 'EUR')
const percent = (value: number) => formatPercent(value, locale.value, 1)
const points = (value: number) => `${formatNumber(value * 100, locale.value, { maximumFractionDigits: 1 })} points`

// December until the 18th: 214 orders at 225.75 on average are 48,310; November by then 196 at 219.49. Everything is
// compared over the same 18 days, and each link leads to exactly the rows that are counted.
const december = { from: '2026-12-01', to: '2026-12-18' }
const days = [2_140, 2_610, 3_020, 1_180, 940, 2_880, 3_140, 3_460, 2_970, 2_390, 1_260, 1_010, 3_520, 3_890, 4_120, 3_640, 3_180, 2_960]
const orders = [10, 12, 13, 6, 4, 13, 14, 15, 13, 11, 6, 5, 15, 17, 18, 16, 14, 12]
const onTime = [0.94, 0.95, 0.92, 0.93, 0.91, 0.88, 0.86, 0.84]
const before = 'a month ago'

// Both reads work on the second try, after a moment.
const reads = reactive<Record<'first' | 'later', 'failed' | 'trying' | 'done'>>({ first: 'failed', later: 'failed' })
const again = (which: keyof typeof reads) => { reads[which] = 'trying'; setTimeout(() => { reads[which] = 'done' }, 900) }
</script>

<template>
  <section>
    <h2>One number leads, the others explain it</h2>
    <div class="lead">
      <StatusTile size="lg" label="Revenue, 1 to 18 December" :value="48_310" :format="euro" :compare="{ value: 43_020, label: before }" relative better="more" :to="{ path: '/invoices', query: december }">
        <Sparkline type="bar" :values="days" :ends="['1 December', `today, ${euro(2_960)}`]" :label="`Revenue per day from 1 to 18 December: strongest in the last week with up to ${euro(4_120)}, ${euro(2_960)} today`" />
      </StatusTile>
      <StatusTile label="Orders" :value="214" :compare="{ value: 196, label: before }" better="more" :to="{ path: '/orders', query: december }"><Sparkline type="bar" :values="orders" :ends="['1 Dec', 'today, 12']" label="Orders per day from 1 to 18 December: up to 18, 12 today" /></StatusTile>
      <StatusTile size="sm" label="Sent back" :value="3" :compare="{ value: 5, label: before }" better="less" :to="{ path: '/orders', query: { ...december, tab: 'returned' } }" />
      <StatusTile size="sm" label="Average order" :value="225.75" :format="cents" :compare="{ value: 219.49, label: before }" better="more" :to="{ path: '/orders', query: december }" />
    </div>
  </section>
  <section>
    <h2>What needs somebody today, with a word for it</h2>
    <div class="watch">
      <StatusTile label="Delivered on time this week" :value="0.84" :format="percent" :compare="{ value: 0.86, label: 'last week' }" better="more" :format-difference="points" :state="{ tone: 'danger', label: '3 weeks below 90%' }" :to="{ path: '/deliveries', query: { week: '2026-51', sort: 'late' } }">
        <Sparkline tone="danger" :values="onTime" :level="0.9" :ends="['Week 44, 94%', 'this week, 84%']" label="Share of deliveries on time over eight weeks: from 94 to 84 percent, under the 90 that are wanted for three weeks" />
      </StatusTile>
      <StatusTile label="Messages without an answer" :value="7" note="The oldest from Friday, 16:40" :state="{ tone: 'warning', label: 'Over a day' }" :to="{ path: '/messages', query: { tab: 'open' } }" />
    </div>
  </section>
  <section>
    <h2>Against a target</h2>
    <div class="grid">
      <StatusTile label="New customers in December" :value="48" note="60 planned, 35 of them by today"><Meter show="bar" target label="New customers in December" :value="48" :limit="60" :mark="{ value: 35, label: 'Even pace today: 35' }" /></StatusTile>
      <StatusTile label="Sick days this year" :value="131" unit="days" :compare="{ value: 154, label: 'in 2025' }" better="less" />
    </div>
  </section>
  <section>
    <h2>Long amounts in little room</h2>
    <div class="narrow">
      <StatusTile size="sm" label="Receivables, all companies" :value="1_284_310.55" :format="cents" :compare="{ value: 1_310_224.1, label: 'a month ago' }" better="less" :state="{ tone: 'warning', label: 'Audit open' }" :to="{ path: '/invoices', query: { tab: 'open' } }" />
      <StatusTile size="sm" label="Energy" :value="1_842_660" unit="kWh" note="January to November" />
      <StatusTile size="sm" label="Result before tax" :value="-128_430.2" :format="cents" note="November, preliminary" />
    </div>
  </section>
  <section>
    <h2>Not for everyone, loading, failed</h2>
    <div class="grid">
      <StatusTile label="Wages in December" :value="null" missing="Only the management sees this" />
      <StatusTile label="Orders" :value="null" loading :compare="{ value: 196, label: 'in November' }"><Sparkline type="bar" :values="[]" :ends="['1 Dec', '18 Dec']" label="Orders per day" loading /></StatusTile>
      <StatusTile label="Orders" :value="reads.first === 'done' ? 214 : null" :compare="{ value: 196, label: 'in November' }" :error="reads.first === 'done' ? undefined : 'The orders could not be read.'" :loading="reads.first === 'trying'" @retry="again('first')" />
      <StatusTile label="Orders" :value="reads.later === 'done' ? 214 : 211" :compare="{ value: 196, label: 'in November' }" :error="reads.later === 'done' ? undefined : 'Not updated since 08:52.'" :loading="reads.later === 'trying'" to="/orders" @retry="again('later')" />
    </div>
  </section>
</template>

<style scoped>
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(15rem, 100%), 1fr)); gap: var(--ui-grid-gap); }
.narrow { display: grid; grid-template-columns: repeat(auto-fill, minmax(10rem, 13rem)); gap: var(--ui-grid-gap); }
.watch { display: grid; gap: var(--ui-grid-gap); }
.lead { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--ui-grid-gap); }
.lead > :nth-child(-n + 2) { grid-column: 1 / -1; }
@media (min-width: 60rem) {
  .watch { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); }
  .lead { grid-template-columns: minmax(0, 2fr) repeat(2, minmax(0, 1fr)); }
  .lead > :first-child { grid-area: span 2 / auto; }
  .lead > :nth-child(2) { grid-column: 2 / -1; }
}
@media (max-width: 30rem) { .narrow { grid-template-columns: minmax(0, 1fr); } }
</style>
