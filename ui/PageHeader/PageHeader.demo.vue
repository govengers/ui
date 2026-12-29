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
import Table, { type TableColumn } from '../Table/Table.vue'
import { formatCurrency, formatDate, formatDateTime } from '../format'
import { useSteady } from '../steady'

const { locale } = useI18n()
const euros = (value: number): string => formatCurrency(value, locale.value, 'EUR')
const here = { query: {} }
const lines = [
  { item: 'Mooring line, 14 mm, 50 m', amount: 12, price: 62 },
  { item: 'Fender, 80 cm, navy', amount: 8, price: 39.5 },
  { item: 'Shackle, stainless, 10 mm', amount: 40, price: 4.5 },
]
type Step = 'waiting' | 'held' | 'approved' | 'cancelled'
const step = ref<Step>('waiting')
const badges = { waiting: ['warning', 'Waiting for approval'], held: ['neutral', 'On hold'], approved: ['success', 'Approved'], cancelled: ['neutral', 'Cancelled'] } as const
const facts = computed<Fact[]>(() => [
  { label: 'Customer', value: 'Lindqvist Boats', to: here },
  { label: 'Total', value: euros(lines.reduce((sum, { amount, price }) => sum + amount * price, 0)) },
  { label: 'Ordered', value: formatDate('2026-12-27', locale.value) },
  { label: 'Delivery', value: formatDate('2027-01-04', locale.value) },
])
/** What was done stands in the history of the order. */
const past = ref<string[]>([])
const did = (what: string, next?: Step) => (): void => { past.value = [...past.value, what]; if (next) step.value = next }
const actions = computed<PageAction[]>(() => [
  step.value === 'waiting' ? { label: 'Approve', icon: 'check', primary: true, action: 'approveOrder', run: did('approved it', 'approved') }
  : step.value === 'approved' ? { label: 'Print label', icon: 'printer', primary: true, action: 'printLabel', run: did('printed the label') }
  : step.value === 'held' ? { label: 'Go on', icon: 'play', primary: true, action: 'releaseOrder', run: did('took it off hold', 'waiting') }
  : { label: 'Open again', icon: 'undo-2', primary: true, action: 'reopenOrder', run: did('opened it again', 'waiting') },
  ...step.value === 'waiting' ? [{ label: 'Put on hold', icon: 'pause', action: 'holdOrder', run: did('put it on hold', 'held') } as const] : [],
  { label: 'Copy', icon: 'copy', action: 'copyOrder', run: did('copied it to 2612-0149') },
  { label: 'Send again', icon: 'mail', folded: true, action: 'sendOrder', run: did('sent the confirmation again') },
  ...step.value === 'cancelled' ? [] : [{ label: 'Cancel order', icon: 'ban', danger: true, action: 'cancelOrder', run: did('cancelled it', 'cancelled') } as const],
])

/** "Print label" stands where "Approve" stood: the second half of a double press is not meant for it. */
const steady = useSteady(() => step.value)

const contract = ref('')
const amend: PageAction[] = [
  { label: 'New amendment', icon: 'plus', primary: true, action: 'createAmendment', run: () => { contract.value = 'Third amendment begun, runs until' } },
  { label: 'Give notice', icon: 'calendar', action: 'endContract', run: () => { contract.value = 'Notice given, ends on' } },
]

const whose = ref('all')
const received = ref<Record<string, string>>({})
const news = ref<Record<string, string>>({})
const customer = (width: string): PageAction[] => [
  { label: 'New order', icon: 'plus', primary: true, action: 'createOrder', run: () => { news.value[width] = 'Order 2612-0149 is begun' } },
  { label: 'Put on hold', icon: 'pause', action: 'holdCustomer', run: () => { news.value[width] = 'On hold since today' } },
  { label: 'Take off hold', icon: 'play', disabled: news.value[width] !== 'On hold since today', action: 'releaseCustomer', run: () => { news.value[width] = 'Customer since 2019' } },
  { label: 'Archive', icon: 'archive', danger: true, action: 'archiveCustomer', run: () => { news.value[width] = 'Archived' } },
]

const route = useRoute()
type View = 'waiting' | 'packed' | 'sent'
const orders = ref<{ number: string; customer: string; view: View; total: number }[]>([
  { number: '2612-0148', customer: 'Lindqvist Boats', view: 'waiting', total: 1240 },
  { number: '2612-0147', customer: 'Atelier Demir', view: 'waiting', total: 386.5 },
  { number: '2612-0146', customer: 'Wrona Metal', view: 'packed', total: 9015.4 },
  { number: '2612-0145', customer: 'Kestrel Coffee', view: 'sent', total: 742.8 },
])
const views = { all: 'All', waiting: 'Waiting', packed: 'Packed', sent: 'Sent' } as const
const view = computed(() => String(route.query['tab'] ?? 'all'))
const shown = computed(() => orders.value.filter(order => view.value === 'all' || order.view === view.value))
const tabs = computed<TabItem[]>(() => Object.entries(views).map(([value, label]) => ({ value, label, count: value === 'all' ? orders.value.length : orders.value.filter(order => order.view === value).length, to: { query: value === 'all' ? {} : { tab: value } } })))
const columns = computed<TableColumn[]>(() => [{ key: 'number', label: 'Order' }, { key: 'customer', label: 'Customer' }, ...(view.value === 'all' ? [{ key: 'view', label: 'Status' }] : []), { key: 'total', label: 'Total', align: 'end' }])
const rows = computed(() => shown.value.map(order => ({ ...order, view: views[order.view], total: euros(order.total) })))
/** What the list shows, as a file. */
function save(): void {
  const file = document.createElement('a')
  file.href = URL.createObjectURL(new Blob([['Order;Customer;Total', ...shown.value.map(order => [order.number, order.customer, order.total].join(';'))].join('\n')], { type: 'text/csv' }))
  file.download = 'orders.csv'
  file.click()
  URL.revokeObjectURL(file.href)
}
const listActions = computed<PageAction[]>(() => [
  { label: 'New order', icon: 'plus', primary: true, action: 'createOrder', run: () => { orders.value = [{ number: `2612-0${145 + orders.value.length}`, customer: 'Haus am See', view: 'waiting', total: 128 }, ...orders.value] } },
  { label: 'Export', icon: 'download', run: save },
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
        <PageHeader title="Order 2612-0148" :back="here" back-label="Orders" :facts="facts" :actions="actions" v-bind="steady">
          <template #status><Badge :variant="badges[step][0]">{{ badges[step][1] }}</Badge></template>
        </PageHeader>
        <Card title="Items"><ul class="lines"><li v-for="line in lines" :key="line.item"><span>{{ line.item }}</span><span>{{ line.amount }} × {{ euros(line.price) }}</span></li></ul></Card>
        <Card title="Delivery"><p>Am Kai 4, 28217 Bremen. Ring at the gate, the crane is free from 7:00.</p></Card>
        <Card title="History">
          <p>Jana Behrens entered the order on {{ formatDateTime('2026-12-27T16:20', locale) }}.</p>
          <p v-for="(what, at) in past" :key="at">You {{ what }}.</p>
        </Card>
        <Card title="Notes"><p>Leave the pallet in the dry.</p></Card>
      </Page>
    </div>
  </section>
  <section>
    <h2>A list, with its views</h2>
    <div class="paper">
      <Page>
        <PageHeader title="Orders" :actions="listActions">
          <template #tabs><Tabs :items="tabs" :model-value="view" label="Orders" /></template>
        </PageHeader>
        <Table :columns="columns" :rows="rows" row-key="number" />
      </Page>
    </div>
  </section>
  <section>
    <h2>Three levels down, with a long name</h2>
    <div class="paper">
      <Page>
        <PageHeader title="Frame contract for ropes, fenders and deck equipment, second amendment" :subtitle="`${contract || 'Runs until'} ${formatDate('2028-12-31', locale)}`" :trail="trail" :actions="amend" />
      </Page>
    </div>
  </section>
  <section>
    <h2>As narrow as it gets: what has no room is in the menu</h2>
    <div class="sizes">
      <div v-for="width in ['40rem', '28rem', '20rem']" :key="width" class="paper" :style="{ maxWidth: width }">
        <Page><PageHeader title="Lindqvist Boats" :subtitle="news[width] ?? 'Customer since 2019'" :back="here" back-label="Customers" :actions="customer(width)" /></Page>
      </div>
    </div>
  </section>
  <section>
    <h2>The record is on its way</h2>
    <div class="paper">
      <Page>
        <PageHeader title="Order" loading :back="here" back-label="Orders" :facts="facts.map(({ label }) => ({ label }))" :actions="actions.map((action) => ({ ...action, disabled: true }))" />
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
  <section>
    <h2>A switch beside the action, and over it where both have no room in one line</h2>
    <div class="sizes">
      <div v-for="width in ['20.5rem', '100%']" :key="width" class="paper" :style="{ width, maxWidth: '100%' }">
        <Page><PageHeader title="Repairs" :subtitle="received[width] ?? '14 in the workshop'" :actions="[{ label: 'Take in a bike', icon: 'plus', primary: true, action: 'createRepair', run: () => { received[width] = '15 in the workshop' } }]"><template #actions><SegmentedControl v-model="whose" :options="[{ value: 'all', label: 'Everybody' }, { value: 'mine', label: 'Mine' }]" label="Whose repairs" /></template></PageHeader></Page>
      </div>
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
