<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import PageHeader, { type Crumb, type Fact, type PageAction } from './PageHeader.vue'
import Badge from '../Badge/Badge.vue'
import Card from '../Card/Card.vue'
import Page from '../Page/Page.vue'
import SegmentedControl from '../SegmentedControl/SegmentedControl.vue'
import Tabs, { type TabItem } from '../Tabs/Tabs.vue'
import { formatCurrency, formatDate, formatDateTime } from '../format'

const { locale } = useI18n()
const euros = (value: number): string => formatCurrency(value, locale.value, 'EUR')
const here = { query: {} }
const lines = [
  { item: 'Mooring line, 14 mm, 50 m', amount: 12, price: 62 },
  { item: 'Fender, 80 cm, navy', amount: 8, price: 39.5 },
  { item: 'Shackle, stainless, 10 mm', amount: 40, price: 4.5 },
]
const facts = computed<Fact[]>(() => [
  { label: 'Customer', value: 'Lindqvist Boats', to: here },
  { label: 'Ordered', value: formatDate('2026-12-27', locale.value) },
  { label: 'Delivery', value: formatDate('2027-01-04', locale.value) },
  { label: 'Total', value: euros(lines.reduce((sum, { amount, price }) => sum + amount * price, 0)) },
])
const approved = ref(false)
const actions = computed<PageAction[]>(() => [
  { label: approved.value ? 'Print label' : 'Approve', icon: approved.value ? 'printer' : 'check', primary: true, action: 'approveOrder', run: () => { approved.value = true } },
  { label: 'Edit', icon: 'pencil', action: 'updateOrder' },
  { label: 'Copy', icon: 'copy', action: 'copyOrder' },
  { label: 'Download as PDF', icon: 'download', folded: true },
  { label: 'Cancel order', icon: 'ban', danger: true, action: 'cancelOrder' },
])

const customer: PageAction[] = [
  { label: 'New order', icon: 'plus', primary: true, action: 'createOrder' },
  { label: 'Edit', icon: 'pencil', action: 'updateCustomer' },
  { label: 'Print', icon: 'printer' },
  { label: 'Delete', icon: 'trash-2', danger: true, action: 'deleteCustomer' },
]

const route = useRoute()
const tabs: TabItem[] = [
  { value: 'all', label: 'All', count: 148, to: { query: {} } },
  { value: 'waiting', label: 'Waiting', count: 3, to: { query: { tab: 'waiting' } } },
  { value: 'packed', label: 'Packed', count: 14, to: { query: { tab: 'packed' } } },
  { value: 'sent', label: 'Sent', count: 131, to: { query: { tab: 'sent' } } },
]
const exporting = ref(false)
const listActions = computed<PageAction[]>(() => [
  { label: 'New order', icon: 'plus', primary: true, action: 'createOrder' },
  { label: 'Export', icon: 'download', loading: exporting.value, run: () => { exporting.value = true; setTimeout(() => { exporting.value = false }, 1500) } },
  { label: 'Import', icon: 'upload' },
])
const year = ref('2026')
const years = [{ value: '2025', label: '2025' }, { value: '2026', label: '2026' }]
const trail: Crumb[] = [{ label: 'Customers', to: here }, { label: 'Lindqvist Boats', to: here }, { label: 'Contracts', to: here }]
</script>

<template>
  <section>
    <h2>An order whose title and actions stay when it scrolls</h2>
    <div class="frame">
      <Page>
        <PageHeader title="Order 2612-0148" :back="here" back-label="Orders" :facts="facts" :actions="actions">
          <template #status><Badge :variant="approved ? 'success' : 'warning'">{{ approved ? 'Approved' : 'Waiting for approval' }}</Badge></template>
        </PageHeader>
        <Card title="Items"><ul class="lines"><li v-for="line in lines" :key="line.item"><span>{{ line.item }}</span><span>{{ line.amount }} × {{ euros(line.price) }}</span></li></ul></Card>
        <Card title="Delivery"><p>Am Kai 4, 28217 Bremen. Ring at the gate, the crane is free from 7:00.</p></Card>
        <Card title="History"><p>Jana Behrens entered the order on {{ formatDateTime('2026-12-27T16:20', locale) }}.</p></Card>
        <Card title="Notes"><p>Leave the pallet in the dry.</p></Card>
      </Page>
    </div>
  </section>
  <section>
    <h2>A list, with its views</h2>
    <div class="paper">
      <Page>
        <PageHeader title="Orders" :actions="listActions">
          <template #tabs><Tabs :items="tabs" :model-value="String(route.query['tab'] ?? 'all')" label="Orders" /></template>
        </PageHeader>
      </Page>
    </div>
  </section>
  <section>
    <h2>Three levels down, with a long name</h2>
    <div class="paper">
      <Page>
        <PageHeader title="Frame contract for ropes, fenders and deck equipment, second amendment" :subtitle="`Runs until ${formatDate('2028-12-31', locale)}`" :trail="trail" :actions="actions" />
      </Page>
    </div>
  </section>
  <section>
    <h2>As narrow as it gets: what has no room is in the menu</h2>
    <div class="sizes">
      <div v-for="width in ['40rem', '28rem', '20rem']" :key="width" class="paper" :style="{ maxWidth: width }">
        <Page><PageHeader title="Lindqvist Boats" subtitle="Customer since 2019" :back="here" back-label="Customers" :actions="customer" /></Page>
      </div>
    </div>
  </section>
  <section>
    <h2>The record is on its way</h2>
    <div class="paper">
      <Page>
        <PageHeader title="Order" loading :back="here" back-label="Orders" :facts="facts.map(({ label }) => ({ label }))" />
      </Page>
    </div>
  </section>
  <section>
    <h2>Controls of the page's own in the place of actions</h2>
    <div class="paper">
      <Page>
        <PageHeader title="Turnover" subtitle="Net, without returns">
          <template #actions><SegmentedControl v-model="year" :options="years" label="Year" /></template>
        </PageHeader>
      </Page>
    </div>
  </section>
</template>

<style scoped>
.frame { height: 28rem; overflow: auto; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-bg); }
.lines { display: grid; gap: var(--ui-space-3); margin: 0; padding: 0; list-style: none; }
.lines li { display: flex; justify-content: space-between; gap: var(--ui-space-4); }
.lines span:last-child { color: var(--ui-muted); font-variant-numeric: tabular-nums; white-space: nowrap; }
.frame p { margin: 0; }
.sizes { display: grid; gap: var(--ui-space-5); }
.paper { overflow: clip; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-bg); }
</style>
