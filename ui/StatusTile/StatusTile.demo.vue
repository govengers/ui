<script setup lang="ts">
import { ref } from 'vue'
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

// December until the 18th: 214 orders at 225.75 on average are 48,310; November by then 196 at 219.49.
const days = [2_140, 2_610, 3_020, 1_180, 940, 2_880, 3_140, 3_460, 2_970, 2_390, 1_260, 1_010, 3_520, 3_890, 4_120, 3_640, 3_180, 2_960]
const orders = [10, 12, 13, 6, 4, 13, 14, 15, 13, 11, 6, 5, 15, 17, 18, 16, 14, 12]
const onTime = [0.94, 0.95, 0.92, 0.93, 0.91, 0.88, 0.86, 0.84]

const failed = ref(true)
</script>

<template>
  <section>
    <h2>One number leads, the others explain it</h2>
    <div class="lead">
      <StatusTile size="lg" label="Revenue in December" :value="48_310" :format="euro" :compare="{ value: 43_020, label: 'in November by the 18th' }" relative better="more" :to="{ path: '/pages/ListPage', query: { tab: 'paid' } }">
        <Sparkline :values="days" label="Revenue per day from 1 to 18 December, 2,960 euros today" />
      </StatusTile>
      <StatusTile label="Orders" :value="214" :compare="{ value: 196, label: 'in November' }" better="more" to="/pages/ListPage"><Sparkline type="bar" :values="orders" label="Orders per day from 1 to 18 December, 12 today" /></StatusTile>
      <StatusTile label="Average order" :value="225.75" :format="cents" :compare="{ value: 219.49, label: 'in November' }" better="more" />
      <StatusTile label="Sent back" :value="3" :compare="{ value: 5, label: 'in November' }" better="less" :to="{ path: '/pages/ListPage', query: { tab: 'returned' } }" />
      <StatusTile label="Waiting for payment" :value="1_918.4" :format="cents" note="7 orders, the oldest from 9 December" :to="{ path: '/pages/ListPage', query: { tab: 'open' } }" />
    </div>
  </section>
  <section>
    <h2>A word where something is not as it should be</h2>
    <div class="grid">
      <StatusTile label="Delivered on time" :value="0.84" :format="percent" :compare="{ value: 0.86, label: 'last week' }" better="more" :format-difference="points" :state="{ tone: 'danger', label: 'Below 90%' }" to="/pages/ListPage">
        <Sparkline tone="danger" :values="onTime" :level="0.9" label="Share of deliveries on time over eight weeks, 84 percent this week, 90 wanted" />
      </StatusTile>
      <StatusTile label="Messages without an answer" :value="7" note="The oldest from Friday, 16:40" :state="{ tone: 'warning', label: 'Over a day' }" to="/pages/ListPage" />
      <StatusTile label="Pallets in the cold store" :value="212" note="Room for 240" />
    </div>
  </section>
  <section>
    <h2>Against a target</h2>
    <div class="grid">
      <StatusTile label="New customers in December" :value="48" note="60 planned"><Meter show="bar" target label="New customers in December" :value="48" :limit="60" :mark="{ value: 35, label: 'Even pace today: 35' }" /></StatusTile>
      <StatusTile label="Sick days this year" :value="131" unit="days" :compare="{ value: 154, label: 'in 2025' }" better="less" />
    </div>
  </section>
  <section>
    <h2>Long amounts in little room</h2>
    <div class="narrow">
      <StatusTile label="Receivables, all companies" :value="1_284_310.55" :format="cents" :compare="{ value: 1_310_224.1, label: 'a month ago' }" better="less" :state="{ tone: 'warning', label: 'Audit open' }" to="/pages/ListPage" />
      <StatusTile label="Energy" :value="1_842_660" unit="kWh" note="January to November" />
      <StatusTile size="sm" label="Result before tax" :value="-128_430.2" :format="cents" note="November, preliminary" />
    </div>
  </section>
  <section>
    <h2>Not for everyone, loading, failed</h2>
    <div class="grid">
      <StatusTile label="Wages in December" :value="null" missing="Only the management sees this" />
      <StatusTile label="Orders" :value="null" loading :compare="{ value: 196, label: 'in November' }"><Sparkline :values="[]" label="Orders per day" loading /></StatusTile>
      <StatusTile label="Orders" :value="failed ? null : 214" :compare="{ value: 196, label: 'in November' }" :error="failed ? 'The orders could not be read.' : undefined" @retry="failed = false" />
      <StatusTile label="Orders" :value="211" :compare="{ value: 196, label: 'in November' }" :error="failed ? 'Not updated since 08:52.' : undefined" to="/pages/ListPage" @retry="failed = false" />
    </div>
  </section>
</template>

<style scoped>
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(15rem, 100%), 1fr)); gap: var(--ui-grid-gap); }
.narrow { display: grid; grid-template-columns: repeat(auto-fill, minmax(10rem, 13rem)); gap: var(--ui-grid-gap); }
.lead { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--ui-grid-gap); }
.lead > :first-child { grid-column: 1 / -1; }
@media (min-width: 60rem) {
  .lead { grid-template-columns: 2fr 1fr 1fr; }
  .lead > :first-child { grid-area: span 2 / auto; }
}
</style>
