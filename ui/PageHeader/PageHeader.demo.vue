<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import PageHeader, { type Crumb, type Fact, type PageAction } from './PageHeader.vue'
import Badge from '../Badge/Badge.vue'
import Button from '../Button/Button.vue'
import Card from '../Card/Card.vue'
import Page from '../Page/Page.vue'
import Tabs, { type TabItem } from '../Tabs/Tabs.vue'

const here = { query: {} }
const lines = [
  { item: 'Mooring line, 14 mm, 50 m', amount: 12, price: '62,00 €' },
  { item: 'Fender, 80 cm, navy', amount: 8, price: '39,50 €' },
  { item: 'Shackle, stainless, 10 mm', amount: 40, price: '4,50 €' },
]
const facts: Fact[] = [
  { label: 'Customer', value: 'Lindqvist Boats', to: here },
  { label: 'Ordered', value: '27.12.2026' },
  { label: 'Delivery', value: '04.01.2027' },
  { label: 'Total', value: '1.240,00 €' },
]
const approved = ref(false)
const actions = computed<PageAction[]>(() => [
  { label: approved.value ? 'Print label' : 'Approve', icon: approved.value ? 'printer' : 'check', primary: true, action: 'approveOrder', run: () => { approved.value = true } },
  { label: 'Edit', icon: 'pencil', action: 'updateOrder' },
  { label: 'Copy', icon: 'copy', action: 'copyOrder' },
  { label: 'Download as PDF', icon: 'download', folded: true },
  { label: 'Cancel order', icon: 'ban', danger: true, action: 'cancelOrder' },
])

const route = useRoute()
const tabs: TabItem[] = [
  { value: 'all', label: 'All', count: 148, to: { query: {} } },
  { value: 'waiting', label: 'Waiting', count: 3, to: { query: { tab: 'waiting' } } },
  { value: 'sent', label: 'Sent', count: 131, to: { query: { tab: 'sent' } } },
]
const exporting = ref(false)
const listActions = computed<PageAction[]>(() => [
  { label: 'New order', icon: 'plus', primary: true, action: 'createOrder' },
  { label: 'Export', icon: 'download', loading: exporting.value, run: () => { exporting.value = true; setTimeout(() => { exporting.value = false }, 1500) } },
  { label: 'Import', icon: 'upload' },
])
const trail: Crumb[] = [{ label: 'Customers', to: here }, { label: 'Lindqvist Boats', to: here }, { label: 'Contracts', to: here }]
</script>

<template>
  <section>
    <h2>An order: scroll, and its title and actions stay</h2>
    <div class="frame">
      <Page>
        <PageHeader title="Order 2612-0148" :back="here" back-label="Orders" :facts="facts" :actions="actions">
          <template #status><Badge :variant="approved ? 'success' : 'warning'">{{ approved ? 'Approved' : 'Waiting for approval' }}</Badge></template>
        </PageHeader>
        <Card title="Items"><ul class="lines"><li v-for="line in lines" :key="line.item"><span>{{ line.item }}</span><span>{{ line.amount }} x {{ line.price }}</span></li></ul></Card>
        <Card title="Delivery"><p>Quay 4, 28217 Bremen. Ring at the gate, the crane is free from 7:00.</p></Card>
        <Card title="History"><p>Jana Behrens entered the order on 27.12.2026 at 16:20.</p></Card>
        <Card title="Notes"><p>Leave the pallet in the dry.</p></Card>
      </Page>
    </div>
  </section>
  <section>
    <h2>A list, with its views</h2>
    <div class="paper">
      <Page>
        <PageHeader title="Orders" subtitle="3 wait for approval" :actions="listActions">
          <template #tabs><Tabs :items="tabs" :model-value="String(route.query['tab'] ?? 'all')" label="Orders" /></template>
        </PageHeader>
      </Page>
    </div>
  </section>
  <section>
    <h2>Three levels down, with a long name</h2>
    <div class="paper">
      <Page>
        <PageHeader title="Frame contract for ropes, fenders and deck equipment, second amendment" subtitle="Runs until 31.12.2028" :trail="trail" :actions="actions" />
      </Page>
    </div>
  </section>
  <section>
    <h2>As narrow as it gets: what has no room is in the menu</h2>
    <div class="sizes">
      <div v-for="width in ['40rem', '28rem', '20rem']" :key="width" class="paper" :style="{ maxWidth: width }">
        <Page><PageHeader title="Lindqvist Boats" subtitle="Customer since 2019" :back="here" back-label="Customers" :actions="actions" /></Page>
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
          <template #actions><Button size="sm">This year</Button><Button size="sm" variant="ghost">Last year</Button></template>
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
