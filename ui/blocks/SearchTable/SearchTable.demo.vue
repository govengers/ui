<script setup lang="ts">
import { computed, defineComponent, onScopeDispose, provide, ref, type PropType } from 'vue'
import { createLivePair, type LivePair, type WebSocketLike } from '@/api/runtime'
import { livePairKey, useLiveConnection, useLivePair } from '@/api/vue'
import { calls, downloads, live, type Customer, type CustomersFilter, type CustomerStatus, type OrdersFilter, type OrderStatus } from '@/fake/api'
import { engine } from '@/fake/live'
import SearchTable from './SearchTable.vue'
import Badge from '../../Badge/Badge.vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import type { MenuItem } from '../../Menu/Menu.vue'
import type { TableColumn, TableGroup, TableKey } from '../../Table/Table.vue'
import { useColumns, type ColumnOption } from '../ColumnsPicker/columns'
import ColumnsPicker from '../ColumnsPicker/ColumnsPicker.vue'
import FacetFilter from '../FacetFilter/FacetFilter.vue'
import { toFilterDocument, type FacetClause, type FacetDefinition } from '../FacetFilter/facets'
import { formatCountry, formatCurrency, formatDate } from '../../format'

const euros = (amount: number): string => formatCurrency(amount, 'en', 'EUR')
const sum = (amounts: number[]): number => amounts.reduce((total, amount) => total + amount, 0)

// Whom a coffee roastery sells to. All but the name have a `width` for what stands in them, and the name takes the rest:
// without it the columns would stand elsewhere on every page.
const choice = useColumns<TableColumn & ColumnOption>([
  { key: 'name', label: 'Customer', sortable: true, kind: 'text', required: true },
  { key: 'contact', label: 'Contact', width: '11.5rem', optional: true },
  { key: 'email', label: 'E-mail', width: '23rem', from: 66 },
  { key: 'country', label: 'Country', sortable: true, kind: 'text', width: '8rem', phone: 'detail' },
  { key: 'status', label: 'Status', sortable: true, width: '7rem' },
  { key: 'createdAt', label: 'Customer since', sortable: 'desc', kind: 'date', width: '10rem', optional: true },
  { key: 'revenue', label: 'Revenue', sortable: 'desc', align: 'end', width: '8rem' },
])
const statusNames: Record<CustomerStatus, string> = { active: 'Active', onHold: 'On hold', churned: 'Left' }
const facets: FacetDefinition[] = [
  { key: 'status', label: 'Status', values: Object.entries(statusNames).map(([value, label]) => ({ value, label })) },
  { key: 'country', label: 'Country', labelOf: (code) => formatCountry(code, 'en') },
  { key: 'revenue', label: 'Revenue', type: 'number', unit: 'EUR', format: (value) => formatCurrency(value, 'en', 'EUR', { maximumFractionDigits: 0 }), ranges: [{ to: 1000 }, { from: 1000, to: 5000 }, { from: 5000 }] },
]
const clauses = ref<FacetClause[]>([{ key: 'country', values: ['DE', 'AT'] }])
const narrowed = computed(() => toFilterDocument(clauses.value, { facets }) as CustomersFilter)
const words = ref('')
const connection = useLiveConnection()
const rowActions = (row: Customer): MenuItem[] => [
  row.status === 'onHold'
    ? { label: 'Deliver again', icon: 'truck', action: 'updateCustomer', run: () => void connection.value.call(calls.updateCustomer, { id: row.id }, { status: 'active' }) }
    : { label: 'Put on hold', icon: 'pause', action: 'updateCustomer', run: () => void connection.value.call(calls.updateCustomer, { id: row.id }, { status: 'onHold' }) },
]
const picked = ref<TableKey[]>([])
const pair = useLivePair()
/** The server writes the file: the filter names what goes into it, all that match or the ticked ones. */
async function download(filter: CustomersFilter | undefined): Promise<void> {
  const { blob } = await pair.value.client.download(downloads.customers, { ...(filter && { filter }), format: 'csv' })
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'customers.csv' })
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href))
}

// What is still to come in, and the newest orders.
const orderColumns: TableColumn[] = [
  { key: 'customerName', label: 'Customer', sortable: true, kind: 'text' },
  { key: 'number', label: 'Order', width: '10rem' },
  { key: 'dueAt', label: 'Due', sortable: true, kind: 'date', width: '10rem' },
  { key: 'total', label: 'Net total', align: 'end', sortable: 'desc', width: '9rem' },
]
const waiting: OrdersFilter = { where: { field: 'status', op: 'eq', value: 'open' } }
const urgency: TableGroup[] = [{ key: 'late', label: 'Late' }, { key: 'due', label: 'Not due yet' }]
const orderNames: Record<OrderStatus, string> = { draft: 'Draft', open: 'Waits for payment', paid: 'To ship', shipped: 'Shipped', cancelled: 'Cancelled' }
const newestColumns: TableColumn[] = [
  { key: 'customerName', label: 'Customer' },
  { key: 'number', label: 'Order', sortable: true, width: '8rem' },
  { key: 'createdAt', label: 'Placed', sortable: 'desc', kind: 'date', width: '10rem', hideOnPhone: true },
  { key: 'status', label: 'Status', width: '12rem' },
  { key: 'total', label: 'Net total', align: 'end', sortable: 'desc', width: '9rem' },
]
const plainColumns: TableColumn[] = [{ key: 'name', label: 'Customer' }, { key: 'city', label: 'City', width: '12rem' }, { key: 'contact', label: 'Contact', width: '14rem', from: 40 }]

// The states, each on a connection of its own: one that never answers, and one that is lost after the
// first page. `billing` always answers 403 (D50), read here as if it were a list.
class Silent implements WebSocketLike {
  readyState = 0
  onopen: WebSocketLike['onopen'] = null
  onmessage: WebSocketLike['onmessage'] = null
  onclose: WebSocketLike['onclose'] = null
  onerror: WebSocketLike['onerror'] = null
  send(_data: string) {}
  close(_code?: number, _reason?: string) {}
}
function droppingSocket(): new (url: string) => WebSocketLike {
  let dropped = false
  return class extends Silent {
    constructor(url: string) {
      super()
      if (dropped) return
      const socket = new engine.WebSocket(url)
      let handler: WebSocketLike['onmessage'] = null
      Object.defineProperty(socket, 'onmessage', {
        set: (value: WebSocketLike['onmessage']) => (handler = value),
        get: () => (event: { data: unknown }) => {
          handler?.(event)
          if (!dropped && String(event.data).includes('"items"')) {
            dropped = true
            setTimeout(() => socket.close(4000), 0)
          }
        },
      })
      return socket
    }
  }
}
const pairOn = (WebSocket: new (url: string) => WebSocketLike): LivePair =>
  createLivePair({ identity: () => 'demo:ada', client: { baseURL: '/api/v1', fetch: engine.fetch }, connection: { url: 'ws://fake/api/v1/socket', WebSocket } })
const loadingPair = pairOn(Silent)
const stalePair = pairOn(droppingSocket())
onScopeDispose(() => {
  loadingPair.end()
  stalePair.end()
})
const WithPair = defineComponent({
  props: { pair: { type: Object as PropType<LivePair>, required: true } },
  setup(props, { slots }) {
    provide(livePairKey, computed(() => props.pair))
    return () => slots.default?.()
  },
})
const forbidden = live.billing as unknown as typeof live.customers
const misspelt = ref('roestwerk')
</script>

<template>
  <section>
    <h2>The customers of a coffee roastery</h2>
    <SearchTable v-model:selected="picked" v-model:search="words" :target="live.customers" :filter="narrowed" :columns="choice.shown.value" :order-by="choice.all.value" row-key="id" :page-size="6" :default-sort="{ key: 'revenue', direction: 'desc' }"
      :row-actions="rowActions" searchable search-label="Search customers" selectable select-matching caption="Customers" :noun="(n) => (n === 1 ? 'customer' : 'customers')">
      <template #toolbar><FacetFilter v-model="clauses" :facets="facets" :distinct="live['customers.distinct']" :search="words" /></template>
      <template #tools><ColumnsPicker :choice="choice" /></template>
      <template #cell-createdAt="{ row }">{{ formatDate(row.createdAt, 'en') }}</template>
      <template #cell-country="{ row }">{{ formatCountry(row.country, 'en') }}</template>
      <template #cell-status="{ row }"><Badge v-if="row.status === 'onHold'" variant="warning">{{ statusNames[row.status] }}</Badge><span v-else class="usual">{{ statusNames[row.status] }}</span></template>
      <template #cell-revenue="{ row }">{{ euros(row.revenue) }}</template>
      <template #bulk="{ selected: ticked, allMatching, filter }"><Button size="sm" data-action="exportCustomers" @click="download(allMatching ? filter : { where: { field: 'id', op: 'in', value: ticked.map(String) } })"><template #icon><Icon name="download" /></template>Export</Button></template>
    </SearchTable>
  </section>

  <section>
    <h2>What is still to come in, the late ones first</h2>
    <SearchTable :target="live.orders" :filter="waiting" :columns="orderColumns" row-key="id" :default-sort="{ key: 'dueAt', direction: 'asc' }" density="compact"
      :group-by="(order) => (order.late ? 'late' : 'due')" :groups="urgency" caption="Orders that wait for payment" :noun="(n) => (n === 1 ? 'order' : 'orders')">
      <template #cell-dueAt="{ row }">{{ row.dueAt ? formatDate(row.dueAt, 'en') : '' }}</template>
      <template #cell-total="{ row }">{{ euros(row.total) }}</template>
      <template #total-total="{ rows }">{{ euros(sum(rows.map((row) => row.total))) }}</template>
    </SearchTable>
  </section>

  <section>
    <h2>The newest orders, one page after the other</h2>
    <SearchTable :target="live.orders" :columns="newestColumns" row-key="id" mode="cursor" :page-size="4" :default-sort="{ key: 'createdAt', direction: 'desc' }" caption="Newest orders">
      <template #cell-createdAt="{ row }">{{ formatDate(row.createdAt, 'en') }}</template>
      <template #cell-status="{ row }">{{ orderNames[row.status] }}</template>
      <template #cell-total="{ row }">{{ euros(row.total) }}</template>
    </SearchTable>
  </section>

  <section>
    <h2>A search that finds nothing</h2>
    <SearchTable v-model:search="misspelt" :target="live.customers" :columns="plainColumns" row-key="id" :page-size="3" searchable search-label="Search customers" caption="Customers" />
  </section>
  <section>
    <h2>Reading for the first time</h2>
    <WithPair :pair="loadingPair"><SearchTable :target="live.customers" :columns="plainColumns" row-key="id" :page-size="3" caption="Customers" /></WithPair>
  </section>
  <section>
    <h2>The connection is lost: the last rows stay</h2>
    <WithPair :pair="stalePair"><SearchTable :target="live.customers" :columns="plainColumns" row-key="id" :page-size="3" caption="Customers" /></WithPair>
  </section>
  <section>
    <h2>Not for this person</h2>
    <SearchTable :target="forbidden" :columns="plainColumns" row-key="id" caption="Customers" />
  </section>
</template>

<style scoped>
/* In two lines there is room for the status that is not as usual only. */
@container (max-width: 34rem) { .usual { display: none; } }
</style>
