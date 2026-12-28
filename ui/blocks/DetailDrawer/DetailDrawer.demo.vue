<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLiveConnection, useLiveList } from '@/api/vue'
import { calls, live, type Customer } from '@/fake/api'
import { engine } from '@/fake/live'
import DetailDrawer from './DetailDrawer.vue'
import Badge from '../../Badge/Badge.vue'
import Button from '../../Button/Button.vue'
import DescriptionList, { type Description } from '../../DescriptionList/DescriptionList.vue'
import Table, { type TableColumn, type TableKey } from '../../Table/Table.vue'
import { formatCurrency, formatDate } from '../../format'
import { provideUndo } from '../../undo'
import SearchTable from '../SearchTable/SearchTable.vue'

const { locale } = useI18n()
const euros = (amount: number): string => formatCurrency(amount, locale.value, 'EUR')
const day = (date: string | null): string | undefined => (date === null ? undefined : formatDate(date, locale.value))

const connection = useLiveConnection()
const users = useLiveList(live.users)
/** What somebody looks up while a customer is on the phone. */
const facts = (customer: Customer): Description[] => [
  { key: 'contact', label: 'Contact', value: customer.contact, edit: true },
  { key: 'email', label: 'E-mail', value: customer.email, href: `mailto:${customer.email}`, copy: true, edit: { type: 'email', required: true } },
  { key: 'address', label: 'Address', value: `${customer.street}, ${customer.postalCode} ${customer.city}` },
  { key: 'owner', label: 'Looked after by', value: users.items.value.find(({ id }) => id === customer.owner)?.name },
  { key: 'lastOrderAt', label: 'Last order', value: day(customer.lastOrderAt), empty: 'None yet' },
  { key: 'note', label: 'Note', value: customer.note, empty: 'No note yet', edit: { multiline: true } },
]
const change = (customer: Customer, changes: Partial<Customer>) => connection.value.call(calls.updateCustomer, { id: customer.id }, changes)
const { change: turn } = provideUndo()
const hold = (customer: Customer, on: boolean) => turn({
  text: on ? `Nothing goes to ${customer.name} for now` : `${customer.name} gets its deliveries again`,
  do: () => change(customer, { status: on ? 'onHold' : 'active' }), undo: () => change(customer, { status: customer.status }),
})
const figures = (customer: Customer) => [
  { label: 'Still to pay', value: customer.waiting, format: euros, note: customer.late ? 'One order is past its date' : undefined },
  { label: 'Paid so far', value: customer.revenue, format: euros },
]

const list = useTemplateRef('list')
const open = ref<TableKey | null>(null)
// Opened on load where it stands beside the list, so that a picture shows both.
const drawer = useTemplateRef<{ beside: boolean }>('drawer')
onMounted(() => setTimeout(() => {
  if (drawer.value?.beside) open.value ??= engine.store.tables.customers.find((row) => row.name === 'Hotel Kranichhof')?.id ?? null
}, 300))
const columns: TableColumn[] = [
  { key: 'name', label: 'Customer', sortable: true, kind: 'text' },
  { key: 'city', label: 'City', from: 40 },
  { key: 'waiting', label: 'Still to pay', align: 'end', sortable: 'desc' },
]

// Quotes that are nowhere but in this list: the page has them whole, nothing is read.
interface Quote { id: string; customer: string; what: string; total: number; until: string }
const quotes: Quote[] = [
  { id: 'A-2219', customer: 'Kontor am Fleet', what: 'House blend, 40 kg a month for a year', total: 8736, until: '2027-01-15' },
  { id: 'A-2221', customer: 'Rösterei-Café Lindenhof', what: 'Two grinders on loan, service twice a year', total: 1290, until: '2027-01-08' },
  { id: 'A-2224', customer: 'Bäckerei Holm & Töchter', what: 'Filter coffee for six shops, 18 kg a week', total: 13478.4, until: '2027-01-31' },
]
const quoteColumns: TableColumn[] = [{ key: 'customer', label: 'Customer' }, { key: 'id', label: 'Quote', phone: 'detail' }, { key: 'total', label: 'Total, net', align: 'end' }]
const quote = ref<TableKey | null>(null)
const opened = computed(() => quotes.find(({ id }) => id === quote.value))

// One of a list the page has had for a while: somebody else has deleted it since.
const visits = [{ id: 'customer-gone', name: 'Hofladen Auerberg' }, ...engine.store.tables.customers.slice(0, 2)]
const visit = ref<TableKey | null>('customer-gone')
</script>

<template>
  <section>
    <h2>Going through the customers, one after the other</h2>
    <DetailDrawer ref="drawer" v-model="open" :walk="list?.walk" :item="list?.walk.row" :target="live['customers.item']" :title="(customer) => customer.name" :figures="figures" :to="(id: TableKey) => `/customers/${id}`">
      <template #list>
        <SearchTable ref="list" v-model:open="open" :target="live.customers" :columns="columns" row-key="id" :page-size="10" :default-sort="{ key: 'waiting', direction: 'desc' }" searchable search-label="Search customers" caption="Customers" :noun="(n) => (n === 1 ? 'customer' : 'customers')">
          <template #cell-waiting="{ row }">{{ euros(row.waiting) }}</template>
        </SearchTable>
      </template>
      <template #status="{ item }"><Badge v-if="item.status === 'onHold'" variant="warning">On hold</Badge></template>
      <template #default="{ item }"><DescriptionList :items="facts(item)" :record="item.id" :of="item.name" :columns="1" :save="(key, value) => change(item, { [key]: value })" /></template>
      <template #actions="{ item }">
        <Button v-if="item.status === 'onHold'" data-action="updateCustomer" @click="hold(item, false)">Deliver again</Button>
        <Button v-else data-action="updateCustomer" @click="hold(item, true)">Put on hold</Button>
      </template>
    </DetailDrawer>
  </section>
  <section>
    <h2>Beside a table of the page's own</h2>
    <DetailDrawer v-model="quote" :ids="quotes.map(({ id }) => id)" :item="opened" :title="({ customer }) => customer" :figures="({ id, total, until }) => [{ label: `Quote ${id}, net`, value: total, format: euros, note: `Holds until ${day(until)}` }]">
      <template #list>
        <Table :current="quote ?? undefined" :columns="quoteColumns" :rows="quotes" row-key="id" caption="Open quotes" @update:current="quote = $event ?? null" @row-click="quote = $event.id">
          <template #cell-total="{ row }">{{ euros(row.total) }}</template>
        </Table>
      </template>
      <template #default="{ item }"><p class="what">{{ item.what }}</p></template>
    </DetailDrawer>
  </section>
  <section>
    <h2>One that somebody deleted</h2>
    <DetailDrawer v-model="visit" :ids="visits.map(({ id }) => id)" :target="live['customers.item']" :title="visits.find(({ id }) => id === visit)?.name" gone="This customer has been deleted" inline>
      <template #default="{ item }"><DescriptionList :items="facts(item).slice(0, 3)" :columns="1" /></template>
    </DetailDrawer>
  </section>
</template>

<style scoped>
.what { margin: 0; }
</style>
