<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import Tabs, { type TabItem } from './Tabs.vue'
import TabPanel from './TabPanel.vue'
import { useTab } from './tabs'

const customer: TabItem[] = [
  { value: 'profile', label: 'Profile' },
  { value: 'orders', label: 'Orders', count: 1284 },
  { value: 'invoices', label: 'Invoices', count: 12 },
  { value: 'files', label: 'Files', count: 0 },
]
const tab = useTab('tab', ['orders', 'profile', 'invoices', 'files'])
const orders = [['2026-0418', '36 desk lamps', 'Packed'], ['2026-0417', '12 shelf ends', 'Sent'], ['2026-0409', '4 reading chairs', 'Sent'], ['2026-0388', '20 desk lamps', 'Sent'], ['2026-0371', '6 shelf ends', 'Sent back'], ['2026-0355', '2 ladders', 'Sent']]
const invoices = [['2026-0418', 'due 14.01.2027'], ['2026-0391', 'due 29.12.2026']]

const route = useRoute()
const states = [['all', 'All', 128], ['open', 'Open', 12], ['closed', 'Closed', 116]] as const
const list = computed<TabItem[]>(() => states.map(([value, label, count]) => {
  const { status: _, ...query } = route.query
  return { value, label, count, to: { query: value === 'all' ? query : { ...query, status: value } } }
}))
const state = computed(() => (typeof route.query.status === 'string' ? route.query.status : 'all'))

const months: TabItem[] = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  .map((label, index) => ({ value: label.toLowerCase(), label: `${label} 2026`, count: 40 + (index * 37) % 23 }))
const month = ref('september')

const parts: TabItem[] = [
  { value: 'text', label: 'Text', icon: 'file-text' },
  { value: 'people', label: 'People', icon: 'users', count: 4 },
  { value: 'history', label: 'History', icon: 'history' },
]
const part = ref('people')

const forms: TabItem[] = [
  { value: 'address', label: 'Address' },
  { value: 'terms', label: 'Terms of payment', mark: 'not saved yet' },
  { value: 'contacts', label: 'Contacts' },
]
const form = ref('address')
</script>

<template>
  <section class="first">
    <h2>Harbour Books</h2>
    <Tabs id="customer" v-model="tab" :items="customer" label="Harbour Books" />
    <TabPanel tabs="customer" :value="tab" class="panel">
      <ul v-if="tab === 'orders'" class="rows"><li v-for="[number, what, stand] in orders" :key="number"><strong>{{ number }}</strong><span>{{ what }}</span><span class="end">{{ stand }}</span></li></ul>
      <ul v-else-if="tab === 'invoices'" class="rows"><li v-for="[number, due] in invoices" :key="number"><strong>{{ number }}</strong><span class="end">{{ due }}</span></li></ul>
      <p v-else-if="tab === 'profile'">A bookshop with three houses in Hamburg, customer since 2019. Ines Duarte orders for all of them.</p>
      <p v-else>No files yet.</p>
    </TabPanel>
  </section>
  <section>
    <h2>The views of a list, as links</h2>
    <Tabs :model-value="state" :items="list" label="Invoices" />
  </section>
  <section>
    <h2>More than there is room for</h2>
    <Tabs v-model="month" :items="months" label="Month" />
  </section>
  <section>
    <h2>Small, with icons</h2>
    <Tabs v-model="part" :items="parts" size="sm" label="Delivery note" />
  </section>
  <section>
    <h2>Something in one of them is not saved yet</h2>
    <Tabs v-model="form" :items="forms" label="Customer" />
  </section>
</template>

<style scoped>
.first { min-height: 20rem; }
.panel { max-width: 40rem; padding-block: var(--ui-space-4); }
.panel p { margin: 0; }
.rows { display: grid; margin: 0; padding: 0; list-style: none; }
.rows li { display: flex; gap: var(--ui-space-4); padding-block: var(--ui-space-2); border-block-end: var(--ui-border-width) solid var(--ui-border); }
.rows strong { font-weight: var(--ui-weight-medium); font-variant-numeric: tabular-nums; }
.end { margin-inline-start: auto; color: var(--ui-ink-2); }
</style>
