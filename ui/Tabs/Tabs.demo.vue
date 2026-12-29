<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import Button from '../Button/Button.vue'
import Field from '../Field/Field.vue'
import Input from '../Input/Input.vue'
import { formatCurrency, formatDate } from '../format'
import Tabs, { type TabItem } from './Tabs.vue'
import TabPanel from './TabPanel.vue'
import { useTab } from './tabs'

const { locale } = useI18n()

const files = ref<string[]>([])
const customer = computed<TabItem[]>(() => [
  { value: 'profile', label: 'Profile' },
  { value: 'orders', label: 'Orders', count: 6 },
  { value: 'invoices', label: 'Invoices', count: 2 },
  { value: 'files', label: 'Files', count: files.value.length },
])
const tab = useTab('tab', ['orders', 'profile', 'invoices', 'files'])
const orders = [['2026-0418', '36 desk lamps', 'Packed'], ['2026-0417', '12 shelf ends', 'Sent'], ['2026-0409', '4 reading chairs', 'Sent'], ['2026-0388', '20 desk lamps', 'Sent'], ['2026-0371', '6 shelf ends', 'Sent back'], ['2026-0355', '2 ladders', 'Sent']]
const invoices = [['2026-1269', '2027-01-14'], ['2026-1240', '2026-12-29']]

// The views of a list: each has an address of its own.
const route = useRoute()
const state = useTab('status', ['all', 'open', 'paid'])
const bills = [
  { number: '2026-1269', customer: 'Harbour Books', open: true }, { number: '2026-1268', customer: 'Tidewater Tools', open: true },
  { number: '2026-1261', customer: 'Café Lindgrün', open: false }, { number: '2026-1254', customer: 'Studio Marlow', open: true },
  { number: '2026-1240', customer: 'Harbour Books', open: true }, { number: '2026-1233', customer: 'Osteria Quattro Mani', open: false },
]
const of = (view: string) => bills.filter(({ open }) => view === 'all' || open === (view === 'open'))
const views = computed<TabItem[]>(() => [['all', 'All'], ['open', 'Open'], ['paid', 'Paid']].map(([value, label]) => {
  const { status: _, ...query } = route.query
  return { value: value!, label: label!, count: of(value!).length, to: { query: value === 'all' ? query : { ...query, status: value } } }
}))

const months: TabItem[] = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  .map((label, index) => ({ value: label.toLowerCase(), label: `${label} 2026`, count: 40 + (index * 37) % 23 }))
const month = ref('september')
const chosen = computed(() => months.find(({ value }) => value === month.value)!)

const parts: TabItem[] = [
  { value: 'text', label: 'Text', icon: 'file-text' },
  { value: 'people', label: 'People', icon: 'users', count: 2 },
  { value: 'history', label: 'History', icon: 'rotate-ccw-clock' },
]
const part = ref('people')
const noteOf: Record<string, string[]> = {
  text: ['14 boxes of desk lamps, two short. The rest follows on Tuesday.'],
  people: ['Kofi Mensah, warehouse', 'Ines Duarte, signed for it'],
  history: ['Packed on Thursday at 16:10', 'Handed to Elbe Kurier on Friday at 07:45', 'Signed on Friday at 09:20'],
}

// A form in parts: what was typed lives here, above the panel that comes and goes.
const saved = ref({ address: 'Deichstraße 21, 20459 Hamburg', terms: '14 days net', contact: 'Ines Duarte' })
const typed = ref({ ...saved.value, terms: '30 days net' })
const labels = { address: 'Address', terms: 'Terms of payment', contact: 'Contact' }
type Part = keyof typeof labels
const form = ref<Part>('address')
const forms = computed<TabItem[]>(() => (Object.keys(labels) as Part[]).map((value) => ({ value, label: labels[value], mark: typed.value[value] === saved.value[value] ? undefined : 'not saved yet' })))
const changed = computed(() => (Object.keys(labels) as Part[]).filter((value) => typed.value[value] !== saved.value[value]).map((value) => `${labels[value].toLowerCase()}, now ${typed.value[value] || 'empty'}`))
</script>

<template>
  <section class="narrow">
    <h2>Harbour Books</h2>
    <Tabs id="customer" v-model="tab" :items="customer" label="Harbour Books" />
    <TabPanel tabs="customer" :value="tab" class="panel">
      <ul v-if="tab === 'orders'" class="rows"><li v-for="[number, what, stand] in orders" :key="number"><strong>{{ number }}</strong><span>{{ what }}</span><span class="end">{{ stand }}</span></li></ul>
      <ul v-else-if="tab === 'invoices'" class="rows"><li v-for="[number, due] in invoices" :key="number"><strong>{{ number }}</strong><span class="end">due {{ formatDate(due!, locale) }}</span></li></ul>
      <p v-else-if="tab === 'profile'">A bookshop with three houses in Hamburg, customer since 2019. Ines Duarte orders for all of them.</p>
      <ul v-else-if="files.length > 0" class="rows"><li v-for="file in files" :key="file"><strong>{{ file }}</strong></li></ul>
      <p v-else class="none">No files yet. Contracts and price lists of Harbour Books stand here. <Button size="sm" @click="files.push('Framework agreement 2027.pdf')">Add the framework agreement</Button></p>
    </TabPanel>
  </section>
  <section class="narrow">
    <h2>The views of a list</h2>
    <Tabs :model-value="state" :items="views" label="Invoices" />
    <ul class="rows panel"><li v-for="{ number, customer: name, open } in of(state)" :key="number"><strong>{{ number }}</strong><span>{{ name }}</span><span class="end">{{ open ? 'Open' : 'Paid' }}</span></li></ul>
  </section>
  <section>
    <h2>Invoices by month</h2>
    <Tabs id="month" v-model="month" :items="months" label="Month" />
    <TabPanel tabs="month" :value="month" class="panel"><p><strong class="sum">{{ formatCurrency(chosen.count! * 613.7, locale, 'EUR') }}</strong> invoiced</p></TabPanel>
  </section>
  <section>
    <h2>Delivery note 2026-1187</h2>
    <Tabs id="note" v-model="part" :items="parts" size="sm" label="Delivery note" />
    <TabPanel tabs="note" :value="part" class="panel"><p v-for="line in noteOf[part]" :key="line">{{ line }}</p></TabPanel>
  </section>
  <section>
    <h2>A customer's details, in parts</h2>
    <Tabs id="details" v-model="form" :items="forms" label="Customer" />
    <TabPanel tabs="details" :value="form" class="panel details">
      <Field :label="labels[form]"><Input v-model="typed[form]" :name="form" /></Field>
      <Button variant="primary" :disabled="changed.length === 0" @click="saved = { ...typed }">Save all changes</Button>
      <p class="quiet" role="status">{{ changed.length > 0 ? `Not saved yet: ${changed.join('; ')}` : 'All saved' }}</p>
    </TabPanel>
  </section>
</template>

<style scoped>
/* The strip ends where its rows end. */
.narrow { max-width: 40rem; }
.panel { max-width: 40rem; padding-block: var(--ui-space-4); }
.panel p { margin: 0; }
.details { display: flex; flex-wrap: wrap; align-items: end; gap: var(--ui-space-3); }
.details > :first-child { flex: 1 1 18rem; }
.details .quiet { flex-basis: 100%; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.sum { font-size: var(--ui-text-lg); font-weight: var(--ui-weight-semibold); font-variant-numeric: tabular-nums; }
.none { display: grid; justify-items: start; gap: var(--ui-space-3); }
.rows { display: grid; margin: 0; padding: 0; list-style: none; }
.rows.panel { padding-block: 0; }
.rows li { display: flex; gap: var(--ui-space-4); padding-block: var(--ui-space-2); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.rows strong { font-weight: var(--ui-weight-medium); font-variant-numeric: tabular-nums; }
.end { margin-inline-start: auto; color: var(--ui-ink-2); }
</style>
