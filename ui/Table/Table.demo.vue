<script setup lang="ts">
import { computed, onScopeDispose, ref, watch } from 'vue'
import Table, { type TableColumn, type TableKey, type TableSort } from './Table.vue'
import Button from '../Button/Button.vue'
import EmptyState from '../EmptyState/EmptyState.vue'
import Field from '../Field/Field.vue'
import Icon from '../Icon/Icon.vue'
import Input from '../Input/Input.vue'
import Menu from '../Menu/Menu.vue'
import NumberField from '../NumberField/NumberField.vue'
import PaneHead from '../Panes/PaneHead.vue'
import Panes, { type PaneName } from '../Panes/Panes.vue'
import Select from '../Select/Select.vue'
import Toast from '../Toast/Toast.vue'
import { own } from '../changed'
import { formatDate, formatNumber } from '../format'
import { provideUndo } from '../undo'

const money = (amount: number): string => formatNumber(amount, 'en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const day = (iso: string): string => formatDate(iso, 'en')
const sum = (amounts: number[]): number => amounts.reduce((total, amount) => total + amount, 0)
const { change } = provideUndo()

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
  { key: 'id', label: 'Number', width: '8rem', from: 46, phone: 'detail' },
  { key: 'due', label: 'Due', width: '14rem' },
  { key: 'open', label: 'Open, EUR', align: 'end', width: '9rem' },
]
const search = ref('')
const found = computed(() => owed.value.filter((invoice) => `${invoice.text} ${invoice.customer} ${invoice.id}`.toLowerCase().includes(search.value.trim().toLowerCase())))
const ticked = ref<TableKey[]>([])
/** Of all that are ticked, the ones a search hides, too: they are paid as well. Customer by customer: the credit of one pays no invoice of another. */
const accounts = computed(() => {
  const chosen = owed.value.filter((invoice) => ticked.value.includes(invoice.id))
  return [...new Set(chosen.map((invoice) => invoice.customer))].map((customer) => sum(chosen.filter((invoice) => invoice.customer === customer).map((invoice) => invoice.open)))
})
const comesIn = computed(() => sum(accounts.value.filter((amount) => amount > 0)))
const goesBack = computed(() => -sum(accounts.value.filter((amount) => amount < 0)))
const act = computed(() => (goesBack.value === 0 ? 'payment' : comesIn.value === 0 ? 'refund' : 'payment and refund'))
const amounts = computed(() => [comesIn.value || !goesBack.value ? `EUR ${money(comesIn.value)}` : '', goesBack.value ? `EUR ${money(goesBack.value)} back` : ''].filter(Boolean).join(', '))
const folded = ref<TableKey[]>(['Clinic am Stadtpark'])
/** What a search finds is there to be seen, and afterwards the groups are as they were. */
const foldedFound = ref<TableKey[]>([])
watch(search, () => { foldedFound.value = [] })
const foldedNow = computed({ get: () => (search.value ? foldedFound.value : folded.value), set: (keys) => { (search.value ? foldedFound : folded).value = keys } })
function settle(paid: TableKey[]): void {
  void change({
    text: `${act.value[0]!.toUpperCase()}${act.value.slice(1)} recorded, ${amounts.value}`,
    do: () => {
      const before = owed.value
      owed.value = before.filter((invoice) => !paid.includes(invoice.id))
      ticked.value = []
      return before
    },
    undo: (before) => { owed.value = before },
  })
}

// Repair requests of a housing company, read one after the other.
interface Request { id: string; text: string; from: string; since: string; words: string }
const requests: Request[] = [
  { id: 'R-418', text: 'Water stain in the bathroom', from: 'Aleksandra Wiśniewska-Kowalczyk', since: '2027-01-14', words: 'It grew overnight and now drips every few minutes. The flat above mine has been empty since December. I am home after 16:00, the caretaker has a key.' },
  { id: 'R-417', text: 'Lift stops at floor 3', from: 'Bo Li', since: '2027-01-14', words: 'Twice this morning, both times on the way down. The doors open after about a minute.' },
  { id: 'R-415', text: 'Radiator in the hall stays cold', from: 'Tomasz Wrona', since: '2027-01-13', words: 'Bled it twice. The pipe is warm up to the valve.' },
  { id: 'R-412', text: 'Front door closer slams', from: 'Imke Harms', since: '2027-01-11', words: 'Loud enough to wake the children on the ground floor. A quarter turn at the screw helped for a day.' },
  { id: 'R-409', text: 'Cellar light flickers', from: 'Rafael Okoye', since: '2027-01-09', words: 'Third lamp from the stairs. The bulb is new.' },
]
const requestColumns: TableColumn[] = [
  { key: 'text', label: 'Request', wrap: true },
  { key: 'from', label: 'From', wrap: true },
  { key: 'since', label: 'Since', kind: 'date', align: 'end', width: '7.5rem' },
]
const reading = ref<TableKey>('R-418')
const request = computed(() => requests.find((each) => each.id === reading.value)!)
const pane = ref<PaneName>('list')

// The bank account of the laundry in the first half of January.
interface Entry { id: number; date: string; text: string; amount: number; balance: number; parts?: [string, number][] }
const entries: Entry[] = [
  { id: 1, date: '2027-01-04', text: 'Stadtwerke, electricity in December', amount: -386.4, balance: 12093.75 },
  { id: 2, date: '2027-01-05', text: 'Hotel Nordlicht, invoice 2026-0888', amount: 2914.3, balance: 15008.05 },
  { id: 3, date: '2027-01-07', text: 'Wages of the weekly helpers', amount: -1842, balance: 13166.05, parts: [['Aylin Demir', -640], ['Chidi Okafor', -618.5], ['Maja Lind', -583.5]] },
  { id: 4, date: '2027-01-08', text: 'Collective transfer, four invoices', amount: 5067.85, balance: 18233.9, parts: [['2026-0871 Clinic am Stadtpark', 1204], ['2026-0879 Clinic am Stadtpark', 986.35], ['2026-0882 Hotel Nordlicht', 2065.1], ['2026-0890 Café Süd', 812.4]] },
  { id: 5, date: '2027-01-11', text: 'Lease of the van, January', amount: -429, balance: 17804.9 },
  { id: 6, date: '2027-01-12', text: 'Refund for damaged tablecloths', amount: -96.2, balance: 17708.7 },
]
const entryColumns: TableColumn[] = [
  { key: 'date', label: 'Date', width: '8rem', phone: 'detail' },
  { key: 'text', label: 'Text', phone: 'title' },
  { key: 'amount', label: 'Amount, EUR', align: 'end', width: '9rem', phone: 'figure', unit: 'EUR' },
  { key: 'balance', label: 'Balance', align: 'end', width: '9rem', phone: 'detail' },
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
  { key: 'cost', label: 'Line cost, EUR', align: 'end', width: '9rem', unit: 'EUR' },
]
const openParts = ref<TableKey[]>(['FR-20'])

// An order to be sent off: who delivers and how many, changed where it stands.
interface Line { id: string; name: string; supplier: string; quantity: number; price: number }
const order = ref<Line[]>([
  { id: 'DT-5', name: 'Detergent, 20 kg', supplier: 'Chemie Brandt', quantity: 12, price: 38.9 },
  { id: 'SF-2', name: 'Softener, 10 l', supplier: 'Chemie Brandt', quantity: 6, price: 21.45 },
  { id: 'LB-9', name: 'Laundry bags, grey', supplier: 'Textil Moreno', quantity: 150, price: 2.18 },
])
const orderColumns: TableColumn[] = [
  { key: 'name', label: 'Article' },
  { key: 'supplier', label: 'Supplier', edit: true, width: '14rem' },
  { key: 'quantity', label: 'Quantity', edit: true, align: 'end', width: '8rem' },
  { key: 'price', label: 'Unit price, EUR', align: 'end', width: '10rem' },
  { key: 'total', label: 'Total, EUR', align: 'end', width: '9rem', unit: 'EUR' },
]
/** What stands in a field and cannot be ordered, nothing or a zero: it stays there, the Field says why it cannot be, and there is no sum. */
const typed = ref<Record<string, number | null>>({})
function count(line: Line, quantity: number | null): void {
  if (quantity !== null && Number.isInteger(quantity) && quantity >= 1) {
    line.quantity = quantity
    delete typed.value[line.id]
  } else typed.value[line.id] = quantity
}
const costOf = (line: Line): number => (line.id in typed.value ? NaN : line.quantity * line.price)
const cost = (amount: number): string => (Number.isNaN(amount) ? '–' : money(amount))
const suppliers = ['Chemie Brandt', 'Nordwash Supply', 'Textil Moreno'].map((name) => ({ value: name, label: name }))

// Drawings of a metal workshop, known by their outline sooner than by their number.
interface Drawing { id: string; name: string; changed: string; outline: string }
const drawings: Drawing[] = [
  { id: 'Z-104', name: 'Angle bracket', changed: '2027-01-12', outline: 'M20 20h18v62h62v18H20zM29 32v1M29 60v1M56 91h1M86 91h1' },
  { id: 'Z-098', name: 'Base plate', changed: '2027-01-08', outline: 'M18 26h84v68H18zM32 40h1M88 40h1M32 80h1M88 80h1M60 46a14 14 0 1 0 .1 0' },
  { id: 'Z-091', name: 'Hook for the rail', changed: '2026-12-17', outline: 'M34 18h18v44a10 10 0 0 0 20 0V50h18v14a28 28 0 0 1-56 0z' },
  { id: 'Z-087', name: 'Hinge, left', changed: '2026-12-02', outline: 'M16 24h38v72H16zM66 24h38v72H66zM54 24h12v18H54zM54 78h12v18H54zM30 40h1M30 80h1M90 40h1M90 80h1' },
  { id: 'Z-080', name: 'Spacer ring', changed: '2026-11-19', outline: 'M60 20a40 40 0 1 0 .1 0M60 42a18 18 0 1 0 .1 0' },
]
const drawingColumns: TableColumn[] = [{ key: 'name', label: 'Drawing', sortable: true, kind: 'text' }, { key: 'id', label: 'Number' }, { key: 'changed', label: 'Changed', sortable: 'desc', kind: 'date' }]
const drawingSort = ref<TableSort | null>({ key: 'changed', direction: 'desc' })
const sortedDrawings = computed(() => {
  const { key, direction } = drawingSort.value ?? { key: 'changed', direction: 'desc' }
  return [...drawings].sort((a, b) => (direction === 'asc' ? 1 : -1) * (key === 'name' ? a.name.localeCompare(b.name) : a.changed.localeCompare(b.changed)))
})
const drawing = ref<TableKey | null>('Z-104')
const tickedDrawings = ref<TableKey[]>([])

// Turnover of eight branches in 2026, in thousands of euros.
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
interface Branch { name: string; months: (number | null)[] }
const branches: Branch[] = [
  { name: 'Hamburg Altona', months: [84, 79, 91, 88, 97, 103, 112, 118, 101, 95, 92, 121] },
  { name: 'Hamburg Wandsbek', months: [61, 58, 66, 64, 71, 70, 74, 77, 69, 68, 63, 82] },
  { name: 'Bremen Neustadt', months: [47, 45, 52, 49, 55, 58, 61, 60, 54, 51, 50, 67] },
  { name: 'Kiel', months: [38, 36, 41, 43, 52, 66, 81, 84, 57, 42, 39, 45] },
  { name: 'Lübeck', months: [35, 33, 37, 40, 48, 59, 72, 75, 51, 39, 36, 44] },
  { name: 'Hannover Linden', months: [72, 70, 78, 74, 80, 79, 76, 73, 81, 83, 79, 98] },
  { name: 'Oldenburg', months: [29, 28, 31, 30, 34, 35, 33, 32, 34, 33, 31, 40] },
  { name: 'Osnabrück, opened in May', months: [null, null, null, null, 12, 19, 23, 24, 26, 28, 27, 36] },
]
const monthColumns: TableColumn[] = [
  { key: 'name', label: 'Branch', sortable: true, kind: 'text', wrap: true },
  { key: 'year', label: 'Year', align: 'end', sortable: 'desc' },
  ...months.map((month): TableColumn => ({ key: month, label: month, align: 'end', sortable: 'desc' })),
]
const branchSort = ref<TableSort | null>({ key: 'year', direction: 'desc' })
const yearOf = (branch: Branch): number => sum(branch.months.map((turnover) => turnover ?? 0))
const sortedBranches = computed(() => {
  const { key, direction } = branchSort.value ?? { key: 'year', direction: 'desc' }
  const turn = direction === 'asc' ? 1 : -1
  // A month before a branch opened is no small turnover: it stands last, whichever way round.
  const figure = (branch: Branch): number => (key === 'year' ? yearOf(branch) : branch.months[months.indexOf(key)] ?? turn * Infinity)
  return [...branches].sort((a, b) => (key === 'name' ? turn * a.name.localeCompare(b.name) : figure(a) === figure(b) ? 0 : turn * (figure(a) - figure(b))))
})
const cell = (month: string): `cell-${string}` => `cell-${month}`
const total = (month: string): `total-${string}` => `total-${month}`

// Orders of a joinery on a phone, or in a drawer, in euros.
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
  void change({
    text: ids.length === 1 ? `Order ${ids[0]} cancelled` : `${ids.length} orders cancelled`,
    do: () => {
      const before = orders.value
      orders.value = before.filter((each) => !ids.includes(each.id))
      tickedOrders.value = tickedOrders.value.filter((id) => !ids.includes(id))
      return before
    },
    undo: (before) => { orders.value = before },
  })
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
  { key: 'pieces', label: 'Pieces', align: 'end', width: '8rem', unit: 'pcs' },
]
/** One read that takes its time; it is not begun twice, and nothing comes of it once the page has gone. */
function useRead(answer?: () => void) {
  const busy = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  onScopeDispose(() => clearTimeout(timer))
  function read(): void {
    if (busy.value) return
    busy.value = true
    timer = setTimeout(() => { busy.value = false; answer?.() }, 1600)
  }
  return { busy, read }
}
const again = useRead()
const booked = ref<Receipt[]>([])
const refused = ref({ rows: [] as Receipt[], error: 'Could not load the deliveries. The warehouse system does not answer.' as string | undefined })
const refusedRead = useRead(() => { refused.value = { rows: receipts, error: undefined } })
const older = ref<string | undefined>('No connection. These rows are from 10:20.')
const olderRead = useRead(() => { older.value = undefined })
</script>

<template>
  <section>
    <h2>What customers owe on 15 January 2027</h2>
    <Table v-model:selected="ticked" v-model:folded="foldedNow" :columns="invoiceColumns" :rows="found" row-key="id" group-by="customer" :row-name="(row) => `${row.text}, ${row.id}`" selectable caption="Open invoices">
      <template #toolbar><Input v-model="search" class="search" type="search" name="search" placeholder="Search invoices" aria-label="Search invoices"><template #prefix><Icon name="search" /></template></Input></template>
      <template #cell-due="{ row }"><span v-if="row.due"><span class="narrow">Due </span>{{ day(row.due) }}</span><span v-if="row.late" class="late">{{ row.late }} days late</span></template>
      <template #cell-open="{ row }">{{ money(row.open) }}</template>
      <template #total-text>{{ search ? 'Found, EUR' : 'Total, EUR' }}</template>
      <template #total-open="{ rows }">{{ money(sum(rows.map((row) => row.open))) }}</template>
      <template #selection="{ words }">{{ words }}, {{ amounts }}</template>
      <template #bulk="{ selected }"><Button size="sm" variant="primary" :data-action="act === 'refund' ? 'recordRefund' : 'recordPayment'" @click="settle(selected)"><template #icon><Icon name="check" /></template>Record {{ act }}</Button></template>
      <template #empty>
        <EmptyState v-if="search" :query="search"><template #action><Button @click="search = ''">Clear search</Button></template></EmptyState>
        <EmptyState v-else kind="all-clear" title="Everything is paid" description="An invoice stands here until its payment is recorded." />
      </template>
    </Table>
  </section>

  <section>
    <h2>Beside a pane: repair requests, read one after the other</h2>
    <div class="frame">
      <Panes v-model="pane" :list="{ label: 'Requests', size: 40, min: 32, max: 48, bare: true }" :main="{ label: 'Request', min: 20, of: String(reading) }">
        <template #list>
          <Table :current="reading" :columns="requestColumns" :rows="requests" row-key="id" frameless height="100%" caption="Repair requests" @update:current="reading = $event!; pane = 'main'" @row-click="pane = 'main'">
            <template #cell-since="{ row }">{{ day(row.since) }}</template>
          </Table>
        </template>
        <template #main>
          <PaneHead :title="request.text" :subtitle="`${request.from}, ${request.id}`" :level="3" />
          <p class="words">{{ request.words }}</p>
        </template>
      </Panes>
    </div>
  </section>

  <section>
    <h2>Rows that open: a bank account in January, in euros</h2>
    <Table v-model:opened="split" :columns="entryColumns" :rows="entries" row-key="id" :has-detail="(row) => row.parts !== undefined" caption="Bank account, 4 to 12 January 2027">
      <template #cell-date="{ row }">{{ day(row.date) }}</template>
      <template #cell-amount="{ row }">{{ money(row.amount) }}</template>
      <template #cell-balance="{ row }">{{ money(row.balance) }}</template>
      <template #total-date>Net movement</template>
      <template #total-amount="{ rows }">{{ money(sum(rows.map((row) => row.amount))) }}</template>
      <template #detail="{ row }">
        <dl class="parts"><template v-for="[name, amount] in row.parts" :key="name"><dt>{{ name }}</dt><dd>{{ money(amount) }}</dd></template></dl>
      </template>
    </Table>
  </section>

  <section>
    <h2>Rows under rows: what goes into one workbench</h2>
    <Table v-model:opened="openParts" :columns="partColumns" :rows="bench" row-key="id" :children="(part) => part.parts" caption="Parts of workbench HD-2000">
      <template #cell-cost="{ row }">{{ money(row.cost) }}</template>
      <template #total-name>One workbench, EUR</template>
      <template #total-cost="{ rows }">{{ money(sum(rows.map((row) => row.cost))) }}</template>
    </Table>
  </section>

  <section>
    <h2>Cells to edit: an order before it goes out</h2>
    <Table :columns="orderColumns" :rows="order" row-key="id" caption="Order 2027-018">
      <template #cell-supplier="{ row }"><Select v-model="row.supplier" :name="`supplier-${row.id}`" :options="suppliers" :aria-label="`Supplier of ${row.name}`" /></template>
      <template #cell-quantity="{ row }"><Field :label="`Quantity of ${row.name}`" hide-label required><NumberField :model-value="row.id in typed ? typed[row.id] : row.quantity" :name="`quantity-${row.id}`" :min="1" :buttons="false" block @update:model-value="count(row, $event)" /></Field></template>
      <template #cell-price="{ row }">{{ money(row.price) }}</template>
      <template #cell-total="{ row }">{{ cost(costOf(row)) }}</template>
      <template #total-name>Total, EUR</template>
      <template #total-total="{ rows }">{{ cost(sum(rows.map(costOf))) }}</template>
    </Table>
  </section>

  <section>
    <h2>Columns that stay: turnover of eight branches in 2026, in thousands of euros</h2>
    <Table v-model:sort="branchSort" :columns="monthColumns" :rows="sortedBranches" row-key="name" density="compact" narrow="columns" resizable caption="Turnover by branch, 2026, thousand EUR">
      <template #cell-year="{ row }"><strong>{{ formatNumber(yearOf(row), 'en') }}</strong></template>
      <template v-for="(month, index) in months" :key="month" #[cell(month)]="{ row }">{{ row.months[index] ?? '' }}</template>
      <template #total-name="{ rows }">All {{ rows.length }} branches</template>
      <template v-for="(month, index) in months" :key="month" #[total(month)]="{ rows }">{{ sum(rows.map((row) => row.months[index] ?? 0)) }}</template>
      <template #total-year="{ rows }">{{ formatNumber(sum(rows.map(yearOf)), 'en') }}</template>
    </Table>
  </section>

  <section>
    <h2>Tiles: for what is known by its looks</h2>
    <Table v-model:sort="drawingSort" v-model:selected="tickedDrawings" v-model:current="drawing" :columns="drawingColumns" :rows="sortedDrawings" row-key="id" selectable caption="Drawings">
      <template #tile="{ row }"><svg class="drawing" viewBox="0 0 120 120" aria-hidden="true"><path :d="row.outline" /></svg></template>
      <template #cell-changed="{ row }">{{ day(row.changed) }}</template>
    </Table>
  </section>

  <section>
    <h2>In a drawer: sales orders, in euros</h2>
    <div class="phone">
      <Table v-model:sort="orderSort" v-model:selected="tickedOrders" :columns="orderListColumns" :rows="sortedOrders" row-key="id" :row-name="(row) => `${row.customer}, ${row.id}`" selectable caption="Sales orders">
        <template #cell-total="{ row }">{{ money(row.total) }}</template>
        <template #cell-promised="{ row }"><span class="narrow">Promised </span>{{ day(row.promised) }}</template>
        <template #cell-state="{ row }"><span :class="{ warn: row.state.endsWith('late') }">{{ row.state }}</span></template>
        <template #actions="{ row }"><Menu :label="`Actions for ${row.customer}, ${row.id}`" :items="[{ label: 'Cancel order', icon: 'ban', danger: true, action: 'cancelOrders', run: () => cancelOrders([row.id]) }]" /></template>
        <template #bulk="{ selected }"><Button size="sm" data-action="cancelOrders" @click="cancelOrders(selected)">{{ selected.length === 1 ? 'Cancel order' : `Cancel ${selected.length} orders` }}</Button></template>
        <template #empty><EmptyState kind="all-clear" title="No orders" description="An order stands here until it is delivered or cancelled." /></template>
      </Table>
    </div>
  </section>

  <section>
    <h2>Deliveries of today, still loading</h2>
    <Table :columns="receiptColumns" :rows="[]" row-key="id" loading :loading-rows="3" caption="Goods received" />
  </section>
  <section>
    <h2>Refreshing the deliveries</h2>
    <Table :columns="receiptColumns" :rows="receipts" row-key="id" :loading="again.busy.value" caption="Goods received"><template #toolbar><Button :loading="again.busy.value" @click="again.read"><template #icon><Icon name="refresh-cw" /></template>Refresh</Button></template></Table>
  </section>
  <section>
    <h2>No deliveries yet</h2>
    <Table :columns="receiptColumns" :rows="booked" row-key="id" caption="Goods received">
      <template #empty><EmptyState kind="first-use" title="Nothing came in today" description="A delivery stands here as soon as somebody at the gate books it."><template #action><Button variant="primary" data-action="bookDelivery" @click="own(() => { booked = [receipts[0]!] })">Book a delivery</Button></template></EmptyState></template>
    </Table>
  </section>
  <section>
    <h2>Deliveries that did not load</h2>
    <div class="stack">
      <Table :columns="receiptColumns" :rows="refused.rows" row-key="id" :error="refused.error" :loading="refusedRead.busy.value" caption="Goods received at the main gate" @retry="refusedRead.read" />
      <Table :columns="receiptColumns" :rows="receipts" row-key="id" :error="older" :loading="olderRead.busy.value" caption="Goods received at the yard gate" @retry="olderRead.read" />
    </div>
    <Toast />
  </section>
</template>

<style scoped>
.search { max-width: 20rem; }
.late { display: inline-block; margin-inline-start: var(--ui-space-2); color: var(--ui-danger); white-space: nowrap; }
.warn { color: var(--ui-danger); }
.frame { height: 20rem; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: clip; }
.words { max-width: 36rem; }
.parts { display: grid; grid-template-columns: minmax(0, 1fr) max-content; gap: var(--ui-space-1) var(--ui-space-5); margin: 0; }
.parts dd { margin: 0; text-align: end; }
.phone { max-width: 24rem; }
/* Its rows take two lines there: all five of them. */
@media (max-width: 40rem) { .frame { height: 21.5rem; } }
.drawing { display: block; width: 100%; border: var(--ui-border-width) solid var(--ui-divider); border-radius: var(--ui-radius-sm); background: var(--ui-surface); color: var(--ui-ink-2); }
.drawing path { fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.stack { display: grid; gap: var(--ui-space-6); }
@container (max-width: 34rem) { .search { max-width: none; } }
/* The parts stand in the columns of the text and of the amount; a word that a narrow row needs in place of the name of its column. */
@container (min-width: 34.01rem) { .parts { margin-inline: calc(8rem + var(--ui-space-2)) calc(9rem + var(--ui-space-3) - var(--ui-table-inset)); } .narrow { display: none; } }
</style>
