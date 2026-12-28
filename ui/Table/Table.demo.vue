<script setup lang="ts">
import { computed, ref } from 'vue'
import Table, { type TableColumn, type TableKey, type TableSort } from './Table.vue'
import Button from '../Button/Button.vue'
import EmptyState from '../EmptyState/EmptyState.vue'
import Icon from '../Icon/Icon.vue'
import Input from '../Input/Input.vue'
import Menu from '../Menu/Menu.vue'
import NumberField from '../NumberField/NumberField.vue'
import ValuePicker from '../ValuePicker/ValuePicker.vue'
import { formatDate, formatNumber } from '../format'

const money = (amount: number): string => formatNumber(amount, 'en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const day = (iso: string): string => formatDate(iso, 'en')
const sum = (amounts: number[]): number => amounts.reduce((total, amount) => total + amount, 0)

// What a laundry is owed on 15 January 2027, and by whom.
interface Invoice { id: string; customer: string; text: string; due?: string; late?: number; open: number }
const owed = ref<Invoice[]>([
  { id: '2026-0917', customer: 'Hotel Nordlicht', text: 'Linen and towels, December', due: '2027-01-08', late: 7, open: 1842.6 },
  { id: '2026-0931', customer: 'Hotel Nordlicht', text: 'Bed linen, 40 sets', due: '2027-01-20', open: 3958.4 },
  { id: '2026-0944', customer: 'Hotel Nordlicht', text: 'Credit for 12 missing towels', open: -118.8 },
  { id: '2026-0902', customer: 'Weiss & Karlsson Architects', text: 'Studio cleaning, November', due: '2026-12-30', late: 16, open: 486.2 },
  { id: '2027-0011', customer: 'Weiss & Karlsson Architects', text: 'Studio cleaning, December', due: '2027-02-10', open: 512.9 },
  { id: '2026-0958', customer: 'Clinic am Stadtpark', text: 'Work clothes for the wards, third delivery', due: '2027-01-25', open: 7215.75 },
  { id: '2026-0961', customer: 'Clinic am Stadtpark', text: 'Drying cabinets, January to March', due: '2027-01-28', open: 1287.3 },
  { id: '2027-0014', customer: 'Clinic am Stadtpark', text: 'Express service on 2 January', due: '2027-02-01', open: 342.55 },
])
const invoiceColumns: TableColumn[] = [
  { key: 'text', label: 'Invoice' },
  { key: 'id', label: 'Number', width: '8rem', from: 46 },
  { key: 'due', label: 'Due', width: '14rem' },
  { key: 'open', label: 'Open, EUR', align: 'end', width: '9rem' },
]
const search = ref('')
const found = computed(() => owed.value.filter((invoice) => `${invoice.text} ${invoice.customer} ${invoice.id}`.toLowerCase().includes(search.value.trim().toLowerCase())))
const ticked = ref<TableKey[]>([])
const folded = ref<TableKey[]>(['Clinic am Stadtpark'])
function recordPayment(): void {
  owed.value = owed.value.filter((invoice) => !ticked.value.includes(invoice.id))
  ticked.value = []
}

// Repair requests of a housing company, read one after the other.
interface Request { id: string; text: string; from: string; since: string; words: string }
const requests: Request[] = [
  { id: 'R-418', text: 'Water stain on the bathroom ceiling', from: 'Aleksandra Wiśniewska-Kowalczyk', since: '2027-01-14', words: 'It grew overnight and now drips every few minutes. The flat above mine has been empty since December. I am home after 16:00, the caretaker has a key.' },
  { id: 'R-417', text: 'Lift stops at floor 3', from: 'Bo Li', since: '2027-01-14', words: 'Twice this morning, both times on the way down. The doors open after about a minute.' },
  { id: 'R-415', text: 'Radiator in the hall stays cold', from: 'Tomasz Wrona', since: '2027-01-13', words: 'Bled it twice. The pipe is warm up to the valve.' },
  { id: 'R-412', text: 'Front door closer slams', from: 'Imke Harms', since: '2027-01-11', words: 'Loud enough to wake the children on the ground floor. A quarter turn at the screw helped for a day.' },
  { id: 'R-409', text: 'Cellar light flickers', from: 'Rafael Okoye', since: '2027-01-09', words: 'Third lamp from the stairs. The bulb is new.' },
]
const requestColumns: TableColumn[] = [
  { key: 'text', label: 'Request' },
  { key: 'from', label: 'From' },
  { key: 'since', label: 'Since', align: 'end', width: '7.5rem' },
]
const reading = ref<TableKey | null>('R-418')
const request = computed(() => requests.find((each) => each.id === reading.value))

// The bank account of the laundry in the first half of January.
interface Entry { id: number; date: string; text: string; out?: number; in?: number; balance: number; parts?: [string, number][] }
const entries: Entry[] = [
  { id: 1, date: '2027-01-04', text: 'Stadtwerke, electricity in December', out: 386.4, balance: 12093.75 },
  { id: 2, date: '2027-01-05', text: 'Hotel Nordlicht, invoice 2026-0888', in: 2914.3, balance: 15008.05 },
  { id: 3, date: '2027-01-07', text: 'Wages of the weekly helpers', out: 1842, balance: 13166.05, parts: [['Aylin Demir', 640], ['Chidi Okafor', 618.5], ['Maja Lind', 583.5]] },
  { id: 4, date: '2027-01-08', text: 'Collective transfer, four invoices', in: 5067.85, balance: 18233.9, parts: [['2026-0871 Clinic am Stadtpark', 1204], ['2026-0879 Clinic am Stadtpark', 986.35], ['2026-0882 Hotel Nordlicht', 2065.1], ['2026-0890 Café Süd', 812.4]] },
  { id: 5, date: '2027-01-11', text: 'Lease of the van, January', out: 429, balance: 17804.9 },
  { id: 6, date: '2027-01-12', text: 'Refund for damaged tablecloths', out: 96.2, balance: 17708.7 },
]
const entryColumns: TableColumn[] = [
  { key: 'date', label: 'Date', width: '8rem', phone: 'detail' },
  { key: 'text', label: 'Text', phone: 'title' },
  { key: 'out', label: 'Out', align: 'end' },
  { key: 'in', label: 'In', align: 'end' },
  { key: 'balance', label: 'Balance', align: 'end' },
]
const split = ref<TableKey[]>([4])

// What goes into one workbench, level by level.
interface Part { id: string; name: string; quantity: string; cost: number; parts?: Part[] }
const bench: Part[] = [
  { id: 'FR-20', name: 'Frame, welded', quantity: '1', cost: 214.6, parts: [
    { id: 'TB-60', name: 'Square tube 60 x 60 x 3', quantity: '4.0 m', cost: 47.4 },
    { id: 'CB-12', name: 'Cross beam', quantity: '2', cost: 76.4 },
    { id: 'SV-07', name: 'Welding and powder coat', quantity: '1', cost: 90.8 },
  ] },
  { id: 'WT-40', name: 'Worktop, beech 40 mm', quantity: '2.0 m²', cost: 179 },
  { id: 'LU-02', name: 'Lifting unit, electric', quantity: '1', cost: 187.3, parts: [
    { id: 'MO-24', name: 'Motor 24 V', quantity: '2', cost: 123.5 },
    { id: 'CT-03', name: 'Control box', quantity: '1', cost: 44.9 },
    { id: 'HS-01', name: 'Hand switch', quantity: '1', cost: 18.9 },
  ] },
  { id: 'SC-11', name: 'Screws and feet', quantity: '1 set', cost: 31.58 },
]
const partColumns: TableColumn[] = [
  { key: 'name', label: 'Part' },
  { key: 'id', label: 'Number', width: '8rem' },
  { key: 'quantity', label: 'Quantity', align: 'end', width: '8rem' },
  { key: 'cost', label: 'Cost, EUR', align: 'end', width: '9rem' },
]
const openParts = ref<TableKey[]>(['FR-20'])

// An order to be sent off: who delivers and how many, changed where it stands.
interface Line { id: string; name: string; supplier: string; quantity: number | null; price: number }
const order = ref<Line[]>([
  { id: 'DT-5', name: 'Detergent, 20 kg', supplier: 'Chemie Brandt', quantity: 12, price: 38.9 },
  { id: 'SF-2', name: 'Softener, 10 l', supplier: 'Chemie Brandt', quantity: 6, price: 21.45 },
  { id: 'LB-9', name: 'Laundry bags, grey', supplier: 'Textil Moreno', quantity: 150, price: 2.18 },
])
const orderColumns: TableColumn[] = [
  { key: 'name', label: 'Article' },
  { key: 'supplier', label: 'Supplier', width: '13rem' },
  { key: 'quantity', label: 'Quantity', edit: true, align: 'end', width: '8rem' },
  { key: 'price', label: 'Price, EUR', align: 'end' },
  { key: 'total', label: 'Total, EUR', align: 'end', width: '9rem' },
]
const costOf = (line: Line): number => (line.quantity ?? 0) * line.price
const suppliers = ['Chemie Brandt', 'Nordwash Supply', 'Textil Moreno'].map((name) => ({ value: name, label: name }))

// Turnover of eight branches in 2026, in thousands of euros.
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
interface Branch { name: string; months: number[] }
const branches: Branch[] = [
  { name: 'Hamburg Altona', months: [84, 79, 91, 88, 97, 103, 112, 118, 101, 95, 92, 121] },
  { name: 'Hamburg Wandsbek', months: [61, 58, 66, 64, 71, 70, 74, 77, 69, 68, 63, 82] },
  { name: 'Bremen Neustadt', months: [47, 45, 52, 49, 55, 58, 61, 60, 54, 51, 50, 67] },
  { name: 'Kiel', months: [38, 36, 41, 43, 52, 66, 81, 84, 57, 42, 39, 45] },
  { name: 'Lübeck', months: [35, 33, 37, 40, 48, 59, 72, 75, 51, 39, 36, 44] },
  { name: 'Hannover Linden', months: [72, 70, 78, 74, 80, 79, 76, 73, 81, 83, 79, 98] },
  { name: 'Oldenburg', months: [29, 28, 31, 30, 34, 35, 33, 32, 34, 33, 31, 40] },
  { name: 'Osnabrück, opened in May', months: [0, 0, 0, 0, 12, 19, 23, 24, 26, 28, 27, 36] },
]
const monthColumns: TableColumn[] = [
  { key: 'name', label: 'Branch', sortable: true, kind: 'text' },
  ...months.map((month): TableColumn => ({ key: month, label: month, align: 'end', hideOnPhone: true })),
  { key: 'year', label: 'Year', align: 'end', sortable: 'desc' },
]
const branchSort = ref<TableSort | null>({ key: 'year', direction: 'desc' })
const sortedBranches = computed(() => {
  const { key, direction } = branchSort.value ?? { key: 'year', direction: 'desc' }
  const turn = direction === 'asc' ? 1 : -1
  return [...branches].sort((a, b) => turn * (key === 'name' ? a.name.localeCompare(b.name) : sum(a.months) - sum(b.months)))
})
const cell = (month: string): `cell-${string}` => `cell-${month}`
const total = (month: string): `total-${string}` => `total-${month}`

// Orders of a joinery on a phone, or in a drawer.
interface Order { id: string; customer: string; promised: string; state: string; total: number }
const orders = ref<Order[]>([
  { id: 'SO-4141', customer: 'Riverside School', promised: '2027-01-08', state: '7 days late', total: 7168 },
  { id: 'SO-4152', customer: 'Aleksandra Wiśniewska-Kowalczyk', promised: '2027-01-19', state: 'In production', total: 1284.5 },
  { id: 'SO-4149', customer: 'Bo Li', promised: '2027-01-22', state: 'Ready', total: 349 },
  { id: 'SO-4155', customer: 'Lindqvist Boats', promised: '2027-02-03', state: 'Waits for oak', total: 12930.75 },
])
const orderListColumns: TableColumn[] = [
  { key: 'customer', label: 'Customer', sortable: true, kind: 'text' },
  { key: 'id', label: 'Order' },
  { key: 'state', label: 'State' },
  { key: 'promised', label: 'Promised', sortable: true, kind: 'date', hideOnPhone: true },
  { key: 'total', label: 'Total', align: 'end', sortable: 'desc' },
]
const orderSort = ref<TableSort | null>({ key: 'total', direction: 'desc' })
const sortedOrders = computed(() => {
  const { key, direction } = orderSort.value ?? { key: 'total', direction: 'desc' }
  const turn = direction === 'asc' ? 1 : -1
  return [...orders.value].sort((a, b) => turn * (key === 'total' ? a.total - b.total : String(a[key as keyof Order]).localeCompare(String(b[key as keyof Order]))))
})
const tickedOrders = ref<TableKey[]>([])
function cancelOrders(ids: TableKey[]): void {
  orders.value = orders.value.filter((each) => !ids.includes(each.id))
  tickedOrders.value = []
}

// Goods that came in today, as a server answers for them.
interface Receipt { id: string; supplier: string; pieces: number; at: string }
const receipts: Receipt[] = [
  { id: 'WE-2207', supplier: 'Chemie Brandt', pieces: 18, at: '07:40' },
  { id: 'WE-2208', supplier: 'Textil Moreno', pieces: 950, at: '09:15' },
  { id: 'WE-2209', supplier: 'Papierkontor Eider', pieces: 64, at: '10:05' },
]
const receiptColumns: TableColumn[] = [
  { key: 'supplier', label: 'Supplier' },
  { key: 'id', label: 'Receipt', width: '10rem' },
  { key: 'at', label: 'Time', width: '8rem' },
  { key: 'pieces', label: 'Pieces', align: 'end', width: '8rem' },
]
const busy = ref(false)
function read(): void {
  busy.value = true
  setTimeout(() => { busy.value = false }, 2500)
}
</script>

<template>
  <section>
    <h2>What customers owe, one group each</h2>
    <Table v-model:selected="ticked" v-model:folded="folded" :columns="invoiceColumns" :rows="found" row-key="id" group-by="customer" selectable caption="Open invoices">
      <template #toolbar><Input v-model="search" class="search" type="search" name="search" placeholder="Search invoices" aria-label="Search invoices"><template #prefix><Icon name="search" /></template></Input></template>
      <template #cell-due="{ row }"><span v-if="row.due">{{ day(row.due) }}</span><span v-if="row.late" class="late">{{ row.late }} days late</span></template>
      <template #cell-open="{ row }">{{ money(row.open) }}</template>
      <template #total-open="{ rows }">{{ money(sum(rows.map((row) => row.open))) }}</template>
      <template #selection="{ rows, words }">{{ words }}, EUR {{ money(sum(rows.map((row) => row.open))) }}</template>
      <template #bulk><Button size="sm" variant="primary" data-action="recordPayment" @click="recordPayment"><template #icon><Icon name="check" /></template>Record payment</Button></template>
    </Table>
  </section>

  <section>
    <h2>Reading requests one after the other</h2>
    <div class="beside">
      <Table v-model:current="reading" :columns="requestColumns" :rows="requests" row-key="id" caption="Repair requests">
        <template #cell-since="{ row }">{{ day(row.since) }}</template>
      </Table>
      <article v-if="request" class="request" aria-live="polite">
        <h3>{{ request.text }}</h3>
        <p class="quiet">{{ request.from }}, {{ request.id }}</p>
        <p>{{ request.words }}</p>
      </article>
    </div>
  </section>

  <section>
    <h2>A bank account whose entries open into their parts</h2>
    <Table v-model:opened="split" :columns="entryColumns" :rows="entries" row-key="id" :has-detail="(row) => row.parts !== undefined" caption="Bank account, January 2027">
      <template #cell-date="{ row }">{{ day(row.date) }}</template>
      <template #cell-out="{ row }">{{ row.out === undefined ? '' : money(row.out) }}</template>
      <template #cell-in="{ row }">{{ row.in === undefined ? '' : money(row.in) }}</template>
      <template #cell-balance="{ row }">{{ money(row.balance) }}</template>
      <template #total-out="{ rows }">{{ money(sum(rows.map((row) => row.out ?? 0))) }}</template>
      <template #total-in="{ rows }">{{ money(sum(rows.map((row) => row.in ?? 0))) }}</template>
      <template #total-balance="{ rows }">{{ money(rows.at(-1)!.balance) }}</template>
      <template #detail="{ row }">
        <dl class="parts"><template v-for="[name, amount] in row.parts" :key="name"><dt>{{ name }}</dt><dd>{{ money(amount) }}</dd></template></dl>
      </template>
    </Table>
  </section>

  <section>
    <h2>A parts list, level by level</h2>
    <Table v-model:opened="openParts" :columns="partColumns" :rows="bench" row-key="id" :children="(part) => part.parts" caption="Parts of workbench HD-2000">
      <template #cell-cost="{ row }">{{ money(row.cost) }}</template>
      <template #total-cost="{ rows }">{{ money(sum(rows.map((row) => row.cost))) }}</template>
    </Table>
  </section>

  <section>
    <h2>Changing an order where it stands</h2>
    <Table :columns="orderColumns" :rows="order" row-key="id" caption="Order 2027-018">
      <template #cell-supplier="{ row }"><ValuePicker v-model="row.supplier" :label="`Supplier of ${row.name}`" :options="suppliers" /></template>
      <template #cell-quantity="{ row }"><NumberField v-model="row.quantity" :min="0" :buttons="false" block :aria-label="`Quantity of ${row.name}`" /></template>
      <template #cell-price="{ row }">{{ money(row.price) }}</template>
      <template #cell-total="{ row }">{{ money(costOf(row)) }}</template>
      <template #total-total="{ rows }">{{ money(sum(rows.map(costOf))) }}</template>
    </Table>
  </section>

  <section>
    <h2>More columns than room: the names stay, a column can be made wider</h2>
    <Table v-model:sort="branchSort" :columns="monthColumns" :rows="sortedBranches" row-key="name" density="compact" height="20rem" resizable caption="Turnover by branch, 2026, thousand EUR">
      <template v-for="(month, index) in months" :key="month" #[cell(month)]="{ row }">{{ row.months[index] || '' }}</template>
      <template #cell-year="{ row }">{{ formatNumber(sum(row.months), 'en') }}</template>
      <template v-for="(month, index) in months" :key="month" #[total(month)]="{ rows }">{{ sum(rows.map((row) => row.months[index]!)) }}</template>
      <template #total-year="{ rows }">{{ formatNumber(sum(rows.flatMap((row) => row.months)), 'en') }}</template>
    </Table>
  </section>

  <section>
    <h2>Two lines per row on a phone or in a drawer</h2>
    <div class="phone">
      <Table v-model:sort="orderSort" v-model:selected="tickedOrders" :columns="orderListColumns" :rows="sortedOrders" row-key="id" selectable caption="Sales orders">
        <template #cell-total="{ row }">{{ money(row.total) }}</template>
        <template #cell-state="{ row }"><span :class="{ warn: row.state.endsWith('late') }">{{ row.state }}</span></template>
        <template #actions="{ row }"><Menu :label="`Actions for ${row.customer}`" :items="[{ label: 'Cancel order', icon: 'ban', danger: true, run: () => cancelOrders([row.id]) }]" /></template>
        <template #bulk="{ selected }"><Button size="sm" @click="cancelOrders(selected)">Cancel orders</Button></template>
      </Table>
    </div>
  </section>

  <section>
    <h2>Reading for the first time</h2>
    <Table :columns="receiptColumns" :rows="[]" row-key="id" loading :loading-rows="3" caption="Goods received" />
  </section>
  <section>
    <h2>Reading again: the rows stay until the new ones are there</h2>
    <Table :columns="receiptColumns" :rows="receipts" row-key="id" :loading="busy" caption="Goods received"><template #toolbar><Button @click="read"><template #icon><Icon name="refresh-cw" /></template>Read again</Button></template></Table>
  </section>
  <section>
    <h2>Nothing there yet</h2>
    <Table :columns="receiptColumns" :rows="[]" row-key="id" caption="Goods received"><template #empty><EmptyState icon="truck" title="Nothing came in today" description="A delivery stands here as soon as somebody at the gate books it." /></template></Table>
  </section>
  <section>
    <h2>A read that failed, without rows and with those from before</h2>
    <div class="stack">
      <Table :columns="receiptColumns" :rows="[]" row-key="id" error="The goods received could not be loaded." :loading="busy" caption="Goods received" @retry="read" />
      <Table :columns="receiptColumns" :rows="receipts" row-key="id" error="No connection. These rows are from 10:20." :loading="busy" caption="Goods received" @retry="read" />
    </div>
  </section>
</template>

<style scoped>
.search { max-width: 20rem; }
.late { display: inline-block; margin-inline-start: var(--ui-space-2); color: var(--ui-danger); white-space: nowrap; }
.warn { color: var(--ui-danger); }
.quiet { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.beside { display: grid; grid-template-columns: minmax(0, 1fr) 18rem; gap: var(--ui-space-6); align-items: start; }
@media (max-width: 60rem) { .beside { grid-template-columns: minmax(0, 1fr); } }
.request { display: grid; gap: var(--ui-space-2); }
.request h3 { font-size: var(--ui-text-lg); }
.parts { display: grid; grid-template-columns: minmax(0, max-content) max-content; gap: var(--ui-space-1) var(--ui-space-5); margin: 0; }
.parts dd { margin: 0; text-align: end; }
.phone { max-width: 24rem; }
.stack { display: grid; gap: var(--ui-space-6); }
</style>
