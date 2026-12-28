<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Card from '../Card/Card.vue'
import { formatCurrency } from '../format'
import BarList, { type BarItem } from './BarList.vue'

const { locale } = useI18n()
const euro = (value: number) => formatCurrency(value, locale.value, 'EUR', { maximumFractionDigits: 0 })

// Revenue of the year by country: 1,284,310 in all.
const countries: BarItem[] = [
  { key: 'de', label: 'Germany', value: 512_480, detail: '148 customers' },
  { key: 'at', label: 'Austria', value: 263_905, detail: '61 customers' },
  { key: 'ch', label: 'Switzerland', value: 187_640, detail: '39 customers' },
  { key: 'fr', label: 'France', value: 121_375, detail: '44 customers' },
  { key: 'nl', label: 'Netherlands', value: 68_290, detail: '17 customers' },
].map(country => ({ ...country, to: { path: '/customers', query: { country: country.key } } }))

const branches: BarItem[] = [
  { label: 'Hafenstraße', value: 18_420 },
  { label: 'Altmarkt', value: 9_130 },
  { label: 'Kanalufer', value: 2_260 },
  { label: 'Südbahnhof', value: -3_870 },
  { label: 'Messeplatz, open since March', value: -11_540 },
]

const reasons = ref([
  { key: 'size', label: 'Does not fit', value: 64 },
  { key: 'late', label: 'Came too late', value: 41 },
  { key: 'damaged', label: 'Damaged on the way', value: 38 },
  { key: 'wrong', label: 'Not what was ordered', value: 12 },
])
const add = (key: string) => { reasons.value = reasons.value.map(reason => (reason.key === key ? { ...reason, value: reason.value + 5 } : reason)) }
const returns = computed(() => reasons.value.reduce((sum, { value }) => sum + value, 0))

const ages = [{ label: 'Not due yet', value: 84_120 }, { label: '1 to 30 days', value: 31_480 }, { label: '31 to 60 days', value: 9_260 }, { label: 'Over 60 days', value: 14_905 }]
const odd: BarItem[] = [
  { label: 'Gemeinnützige Wohnungsbaugenossenschaft Rheinland-Süd und Umgebung', value: 48 },
  { label: 'Weber Metallbau', value: 21 },
  { label: 'Lindner & Co', value: 1 },
  { label: 'Autohaus Petersen', value: 0 },
  { label: 'Druckerei Sommer', value: null },
]
// The first read works on the second try, the later one too, after a moment.
const reads = reactive<Record<'first' | 'later', 'failed' | 'trying' | 'done'>>({ first: 'failed', later: 'failed' })
const again = (which: keyof typeof reads) => { reads[which] = 'trying'; setTimeout(() => { reads[which] = 'done' }, 900) }
</script>

<template>
  <section>
    <h2>The largest, and what they are of the whole</h2>
    <Card title="Revenue by country, 2026"><BarList label="Revenue by country, 2026" :items="countries" :format="euro" :total="1_284_310" others="11 other countries" :whole="{ label: 'All 16 countries', to: '/customers' }" /></Card>
  </section>
  <section>
    <h2>In a narrow column</h2>
    <div class="grid">
      <Card title="Revenue by country, 2026"><BarList label="Revenue by country in 2026, narrow" :items="countries" :format="euro" :total="1_284_310" others="11 other countries" /></Card>
      <Card title="Result of each branch, November"><BarList label="Result of each branch in November" :items="branches" :format="euro" /></Card>
    </div>
  </section>
  <section>
    <h2>Profit and loss from one line</h2>
    <Card title="Result of each branch in November"><BarList label="Result of each branch in November, wide" :items="branches" :format="euro" /></Card>
  </section>
  <section>
    <h2>One of them is meant</h2>
    <Card class="half" title="Returns by reason, December">
      <BarList label="Returns by reason, December" :items="reasons" :total="returns" highlight="damaged" />
      <template #footer><Button size="sm" @click="add('damaged')">Five more damaged</Button><Button size="sm" @click="add('size')">Five more that do not fit</Button></template>
    </Card>
  </section>
  <section>
    <h2>In an order of their own, ruled off with the sum</h2>
    <Card title="Open invoices by age"><BarList label="Open invoices by age" :items="ages" order="given" :format="euro" :total="139_765" :whole="{ label: 'All 62 invoices' }" /></Card>
  </section>
  <section>
    <h2>A long name, one, none, not known</h2>
    <Card title="Orders in December"><BarList label="Orders in December by customer" :items="odd" /></Card>
  </section>
  <section>
    <h2>Loading, nothing yet, failed</h2>
    <div class="grid">
      <Card title="Orders by customer"><BarList label="Orders by customer" :items="[]" loading /></Card>
      <Card title="Orders by customer"><BarList label="Orders by customer" :items="[]"><template #empty><span class="empty">No orders in January yet <Button size="sm" to="/orders?month=2026-12">See December</Button></span></template></BarList></Card>
      <Card title="Orders by customer"><BarList label="Orders by customer" :items="reads.first === 'done' ? odd : []" :error="reads.first === 'done' ? undefined : 'The orders could not be read.'" :loading="reads.first === 'trying'" @retry="again('first')" /></Card>
      <Card title="Orders by customer"><BarList label="Orders by customer" :items="odd.slice(1, 4)" :error="reads.later === 'done' ? undefined : 'Not updated since 08:52.'" :loading="reads.later === 'trying'" @retry="again('later')" /></Card>
    </div>
  </section>
</template>

<style scoped>
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr)); gap: var(--ui-grid-gap); align-items: start; }
/* A short bar and its amount are read together: over the whole page they would stand half a metre apart. */
.half { max-width: 48rem; }
.empty { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-3); }
</style>
