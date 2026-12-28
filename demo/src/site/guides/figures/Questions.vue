<script setup lang="ts">
// "Which piece" of the guide to figures: every question with its answer drawn. One roastery, six
// months; every number is counted from the rows here.
import { computed, defineAsyncComponent } from 'vue'
import { RouterLink } from 'vue-router'
import { needLive } from '../../live'
import BarList from '../../../../../ui/BarList/BarList.vue'
import Card from '../../../../../ui/Card/Card.vue'
import Chart from '../../../../../ui/Chart/Chart.vue'
import Sparkline from '../../../../../ui/Sparkline/Sparkline.vue'
import StatusTile from '../../../../../ui/blocks/StatusTile/StatusTile.vue'
import { formatCurrency, formatNumber } from '../../../../../ui/format'

const months = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** Kilograms sold per month, by where they went. */
const sold = { cafes: [812, 794, 866, 903, 951, 1018], shops: [341, 356, 338, 372, 415, 486], homes: [128, 119, 143, 166, 204, 291] }
const kilos = months.map((_, index) => sold.cafes[index]! + sold.shops[index]! + sold.homes[index]!)
const orders = [212, 206, 221, 238, 259, 303]
const price = 21.4
const euro = (value: number): string => formatCurrency(value, 'en', 'EUR', { maximumFractionDigits: 0 })
const count = (value: number): string => formatNumber(value, 'en')
const kg = (value: number): string => `${count(value)} kg`
const change = computed(() => Math.round(((orders[5]! - orders[4]!) / orders[4]!) * 1000) / 10)
const categories = months.map((month) => ({ key: month, label: `${month} 2026`, short: month }))
const customers = [{ label: 'Hotel Seeblick', value: 4812.6 }, { label: 'Klinikum Auental', value: 4120.35 }, { label: 'Kantine Nordkai', value: 2975.4 }, { label: 'Café Morgenrot', value: 1208.15 }]

const Job = defineAsyncComponent(async () => { await needLive(); return import('./RunningJob.vue') })
</script>

<template>
  <dl class="questions">
    <div><dt>How much is it now?<span><RouterLink to="/ui/blocks/StatusTile">StatusTile</RouterLink>, with the change when there is something to compare with</span></dt><dd><StatusTile label="Orders in December" :value="orders[5]!" :delta="change" period="vs November" /></dd></div>
    <div><dt>How much, and up or down lately?<span><RouterLink to="/ui/blocks/StatusTile">StatusTile</RouterLink> with a <RouterLink to="/ui/Sparkline">Sparkline</RouterLink> in it</span></dt><dd><StatusTile label="Revenue in December" :value="euro(kilos[5]! * price)"><span>Since July</span><Sparkline :values="kilos.map((each) => each * price)" :label="`Revenue per month since July, ${euro(kilos[5]! * price)} in December`" /></StatusTile></dd></div>
    <div><dt>How did it develop?<span><RouterLink to="/ui/Chart">Chart</RouterLink>, as a line</span></dt><dd><Card title="Coffee sold per month"><Chart type="line" label="Coffee sold per month, July to December" height="8rem" :categories="categories" :series="[{ key: 'kg', label: 'Sold', tone: 1, values: kilos }]" :format="kg" :tick-format="count" /></Card></dd></div>
    <div><dt>How many in each period?<span><RouterLink to="/ui/Chart">Chart</RouterLink>, as bars, in whole numbers when it counts</span></dt><dd><Card title="Orders per month"><Chart type="bar" whole label="Orders per month, July to December" height="8rem" :categories="categories" :series="[{ key: 'orders', label: 'Orders', tone: 1, values: orders }]" :format="count" /></Card></dd></div>
    <div><dt>Which are the largest?<span><RouterLink to="/ui/BarList">BarList</RouterLink>; a <RouterLink to="/ui/Table">Table</RouterLink> sorted by the figure when the rows matter</span></dt><dd><Card title="Open amounts"><BarList label="Open amounts by customer" :items="customers" :format="(value) => formatCurrency(value, 'en', 'EUR')" /></Card></dd></div>
    <div><dt>What is it made of?<span><RouterLink to="/ui/Chart">Chart</RouterLink>, stacked over periods; for one moment a <RouterLink to="/ui/Table">Table</RouterLink> with a percent column, never a pie</span></dt><dd><Card title="Who bought the coffee"><Chart type="bar" label="Coffee sold per month by kind of customer" height="8rem" :categories="categories" :series="[{ key: 'cafes', label: 'Cafés', tone: 1, values: sold.cafes }, { key: 'shops', label: 'Shops', tone: 2, values: sold.shops }, { key: 'homes', label: 'At home', tone: 3, values: sold.homes }]" :format="kg" :tick-format="count" /></Card></dd></div>
    <div><dt>How far is the running job?<span><RouterLink to="/ui/blocks/JobProgress">JobProgress</RouterLink></span></dt><dd><component :is="Job" /></dd></div>
  </dl>
</template>

<style scoped>
.questions { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(24rem, 100%), 1fr)); gap: var(--ui-space-8) var(--ui-space-6); margin: 0; }
.questions > div { display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: var(--ui-space-3); }
dt { font-size: var(--ui-text-lg); font-family: var(--ui-font-display); font-weight: var(--ui-weight-display); letter-spacing: var(--ui-tracking-display); }
dt span { display: block; color: var(--ui-muted); font-family: var(--ui-font-sans); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); letter-spacing: normal; }
dd { margin: 0; }
</style>
