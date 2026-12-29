<script setup lang="ts">
// "Which piece" of the guide to figures: every question with its answer drawn. One roastery, six
// months; every number is counted from the rows here.
import { defineAsyncComponent } from 'vue'
import { RouterLink } from 'vue-router'
import { needLive } from '../../live'
import BarList from '../../../../../ui/BarList/BarList.vue'
import Card from '../../../../../ui/Card/Card.vue'
import CellGrid from '../../../../../ui/CellGrid/CellGrid.vue'
import Chart from '../../../../../ui/Chart/Chart.vue'
import Distribution from '../../../../../ui/Distribution/Distribution.vue'
import Meter from '../../../../../ui/Meter/Meter.vue'
import ProgressRing from '../../../../../ui/ProgressRing/ProgressRing.vue'
import ShareBar from '../../../../../ui/ShareBar/ShareBar.vue'
import Sparkline from '../../../../../ui/Sparkline/Sparkline.vue'
import StatusTile from '../../../../../ui/StatusTile/StatusTile.vue'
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
const categories = months.map((month) => ({ key: month, label: `${month} 2026`, short: month }))
const customers = [{ label: 'Hotel Seeblick', value: 4812.6 }, { label: 'Klinikum Auental', value: 4120.35 }, { label: 'Kantine Nordkai', value: 2975.4 }, { label: 'Café Morgenrot', value: 1208.15 }]
const buyers = [{ key: 'cafes', label: 'Cafés', value: sold.cafes[5]! }, { key: 'shops', label: 'Shops', value: sold.shops[5]! }, { key: 'homes', label: 'At home', value: sold.homes[5]! }]
/** The orders of December by the days until they were at the door: together as many as were placed. */
const days = [38, 121, 84, 41, 12, 7]
const door = days.map((orders, index) => ({ key: String(index), to: index + 1, label: index === 0 ? '1 day' : `${index + 1} days`, short: String(index + 1), count: orders }))
/** The shelves of the ring beside it: 31 of 48 are counted, on two of them something else lay than the books say. */
const counted = 31
const wrong = [9, 22]
const shelves = [{ key: 'all', cells: Array.from({ length: 48 }, (_, index) => {
  const [text, state] = [String(index + 1), wrong.includes(index) ? 'wrong' : index < counted ? 'right' : 'open']
  return { key: text, label: `Shelf ${text}`, text, state }
}) }]
const found = [{ key: 'wrong', label: 'Not as in the books', icon: 'triangle-exclamation-point', tone: 'danger' }, { key: 'right', label: 'Right', icon: 'check', tone: 'success' }, { key: 'open', label: 'Not counted yet' }] as const

const Job = defineAsyncComponent(async () => { await needLive(); return import('./RunningJob.vue') })
</script>

<template>
  <dl class="questions">
    <div><dt>How much is it now?<span><RouterLink to="/ui/StatusTile">StatusTile</RouterLink>, with the change when there is something to compare with</span></dt><dd><StatusTile label="Orders in December" :value="orders[5]!" :compare="{ value: orders[4]!, label: 'in November' }" relative better="more" /></dd></div>
    <div><dt>How much, and up or down lately?<span><RouterLink to="/ui/StatusTile">StatusTile</RouterLink> with a <RouterLink to="/ui/Sparkline">Sparkline</RouterLink> in it</span></dt><dd><StatusTile label="Revenue in December" :value="kilos[5]! * price" :format="euro"><Sparkline type="bar" :ends="['July', 'December']" :values="kilos.map((each) => each * price)" :label="`Revenue per month since July, ${euro(kilos[5]! * price)} in December`" /></StatusTile></dd></div>
    <div><dt>How did it develop?<span><RouterLink to="/ui/Chart">Chart</RouterLink>, as a line</span></dt><dd><Card title="Coffee sold per month"><Chart type="line" label="Coffee sold per month, July to December" height="8rem" :categories="categories" :series="[{ key: 'kg', label: 'Sold', values: kilos }]" :format="kg" :tick-format="count" /></Card></dd></div>
    <div><dt>How many in each period?<span><RouterLink to="/ui/Chart">Chart</RouterLink>, as bars, in whole numbers when it counts</span></dt><dd><Card title="Orders per month"><Chart type="bar" whole label="Orders per month, July to December" height="8rem" :categories="categories" :series="[{ key: 'orders', label: 'Orders', values: orders }]" :format="count" /></Card></dd></div>
    <div><dt>Which are the largest?<span><RouterLink to="/ui/BarList">BarList</RouterLink>; a <RouterLink to="/ui/Table">Table</RouterLink> sorted by the figure when the rows matter</span></dt><dd><Card title="Open amounts"><BarList label="Open amounts by customer" :items="customers" :format="(value) => formatCurrency(value, 'en', 'EUR')" /></Card></dd></div>
    <div><dt>What is it made of?<span><RouterLink to="/ui/ShareBar">ShareBar</RouterLink>; over several periods a <RouterLink to="/ui/Chart">Chart</RouterLink> with stacked bars, never a pie</span></dt><dd><Card title="Who bought the coffee in December"><ShareBar label="Who bought the coffee in December" :parts="buyers" :format="kg" /></Card></dd></div>
    <div><dt>How much of it is done?<span><RouterLink to="/ui/ProgressRing">ProgressRing</RouterLink></span></dt><dd><Card title="Stocktaking"><ProgressRing label="Shelves counted" :value="31 / 48" detail="31 of 48" /></Card></dd></div>
    <div><dt>Is it within the limit?<span><RouterLink to="/ui/Meter">Meter</RouterLink></span></dt><dd><Card title="Green coffee in store"><Meter show="numbers" label="Green coffee in store" :value="2_640" :limit="3_000" unit="kg" /></Card></dd></div>
    <div><dt>Which of many are not right?<span><RouterLink to="/ui/CellGrid">CellGrid</RouterLink>, up to 500 cells</span></dt><dd><Card title="Stocktaking, shelf by shelf"><CellGrid label="Shelves of the store" :groups="shelves" :states="found" /></Card></dd></div>
    <div><dt>How long does it usually take?<span><RouterLink to="/ui/Distribution">Distribution</RouterLink>, not an average</span></dt><dd><Card title="Days from the order to the door, December"><Distribution label="Days from the order to the door, December" :bins="door" axis="Days" counted="Orders" height="6rem" :marks="[{ value: 4, label: '9 of 10 within 4 days' }]" /></Card></dd></div>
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
