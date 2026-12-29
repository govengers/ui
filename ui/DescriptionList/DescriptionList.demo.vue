<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import Badge from '../Badge/Badge.vue'
import Button from '../Button/Button.vue'
import Card from '../Card/Card.vue'
import Meter from '../Meter/Meter.vue'
import DescriptionList, { type Description } from './DescriptionList.vue'

// Who was opened stands in the address, so the way back works.
const route = useRoute()
const at = (open?: string) => ({ query: { ...route.query, open } })
/** One customer for the whole page: what is changed below stands above, too. */
const customer = reactive<Record<string, string>>({ phone: '+49 421 5550 142', mail: 'orders@lindqvist.example', terms: '30', reference: '', limit: '5000', note: 'Ring at the gate, the crane is free from 7:00. In winter the second gate stays closed, and lorries over 12 t turn on the quay.' })
const facts = computed((): Description[] => [
  { key: 'number', label: 'Customer number', value: '10482', copy: true },
  { key: 'contact', label: 'Contact', value: 'Marit Lindqvist', to: at('marit') },
  { key: 'vat', label: 'VAT number', value: 'DE 298 104 773', copy: 'DE298104773' },
  { key: 'phone', label: 'Phone', value: customer['phone'], href: `tel:${customer['phone']?.replaceAll(' ', '')}` },
  { key: 'iban', label: 'IBAN', value: 'DE89 3704 0044 0532 0130 00', copy: 'DE89370400440532013000' },
  { key: 'open', label: 'Open amount', value: '€0.00' },
  { key: 'insurance', label: 'Insurance', empty: 'No certificate yet' },
  { key: 'since', label: 'Customer since', value: 'March 2019' },
  { key: 'note', label: 'Note', value: customer['note'], wide: true },
])
const marit: Description[] = [
  { key: 'job', label: 'Job', value: 'Orders and deliveries' },
  { key: 'phone', label: 'Phone', value: '+49 421 5550 143', href: 'tel:+494215550143' },
  { key: 'there', label: 'There', value: 'Monday to Thursday, 7:00 to 15:30' },
]

// A server in the page: it takes half a second and refuses some of it.
const terms = [{ value: 14, label: '14 days net' }, { value: 30, label: '30 days net' }, { value: 60, label: '60 days net' }]
const euro = new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
const changeable = (): Description[] => [
  { key: 'phone', label: 'Phone', value: customer['phone'], edit: { type: 'tel' } },
  { key: 'mail', label: 'Mail for invoices', value: customer['mail'], copy: true, edit: { type: 'email', required: true } },
  { key: 'terms', label: 'Payment', value: terms.find(term => String(term.value) === customer['terms'])?.label, edit: { value: customer['terms'], options: terms, required: true } },
  { key: 'limit', label: 'Credit limit', value: euro.format(Number(customer['limit'])), edit: { value: customer['limit'] } },
  { key: 'reference', label: 'Their reference', value: customer['reference'], empty: 'None', edit: true },
  { key: 'number', label: 'Customer number', value: '10482', copy: true },
  { key: 'note', label: 'Note', value: customer['note'], edit: { multiline: true, limit: 280 }, wide: true },
]
async function save(key: string, value: string) {
  await new Promise(resolve => setTimeout(resolve, 500))
  if (key === 'mail' && !value.endsWith('.example')) throw Object.assign(new Error('refused'), { status: 422, code: 'invalid', fields: { mail: 'This address does not take mail.' } })
  if (key === 'terms' && value === '60') throw Object.assign(new Error('refused'), { status: 422, code: 'invalid', fields: { terms: '60 days need the approval of accounting.' } })
  if (key === 'limit' && !/^\d+$/.test(value)) throw Object.assign(new Error('refused'), { status: 422, code: 'invalid', fields: { limit: 'Whole euros, without a sign.' } })
  customer[key] = value
}

const key: Description[] = [
  { key: 'total', label: 'Total', value: '€4,218.60' }, { key: 'due', label: 'Due', value: 'Jan 4' }, { key: 'delivery', label: 'Delivery', value: 'Dec 21, Quay 4' },
]
const order: Description[] = [
  { key: 'state', label: 'State', value: 'Waiting' }, { key: 'hours', label: 'Hours', value: 41 }, { key: 'owner', label: 'Looked after by', value: 'Tove Berg' }, { key: 'crane', label: 'Crane', empty: 'Not booked' },
]
const folders = [{ value: 'invoices', label: 'Finance / Supplier invoices / 2026' }, { value: 'leases', label: 'Contracts / Leases' }]
const folder = ref('invoices')
const filed = (): Description[] => [
  { key: 'type', label: 'Type', value: 'Invoice' }, { key: 'folder', label: 'Folder', value: folders.find(({ value }) => value === folder.value)?.label, edit: { value: folder.value, options: folders, required: true } }, { key: 'copy', label: 'Paper copy', empty: 'None' },
]
const names: Description[] = [
  { key: 'insurance', label: 'Rechtsschutzversicherungsgesellschaft', value: 'Vereinigte Werkstätten für Schiffsausrüstung und Maschinenbau Bremerhaven' },
  { key: 'certificate', label: 'Freistellungsbescheinigung', value: 'FB-2026-000000000000000000000000000417-BREMERHAVEN', copy: true },
]

const waiting = ref(true)
/** The number is known from the list one came from. */
const arriving = () => facts.value.slice(0, 6).map(fact => (waiting.value && fact.key !== 'number' ? { ...fact, value: undefined } : fact))
</script>

<template>
  <section>
    <h2>What we know about a customer</h2>
    <Card v-if="route.query['open'] === 'marit'" title="Marit Lindqvist" description="Lindqvist Boats">
      <template #actions><Button size="sm" :to="at()">Back to the customer</Button></template>
      <DescriptionList :items="marit" />
    </Card>
    <Card v-else title="Lindqvist Boats"><DescriptionList :items="facts" /></Card>
  </section>
  <section>
    <h2>Values that are changed where they stand</h2>
    <Card title="How we work with them"><DescriptionList :items="changeable()" :save="save" /></Card>
  </section>
  <section>
    <h2>A few key facts side by side</h2>
    <DescriptionList :items="key" :columns="3" stacked class="narrow" />
  </section>
  <section>
    <h2>More than words: a state, a figure against its plan</h2>
    <DescriptionList :items="order" :columns="1" class="narrow">
      <template #value-state><Badge variant="warning">Waiting for the city</Badge></template>
      <template #value-hours><Meter label="Hours" :value="41" :limit="160" unit="h" size="sm" show="numbers" /></template>
    </DescriptionList>
  </section>
  <section>
    <h2>In a side pane: short names stay beside their values</h2>
    <Card title="In the archive" class="panel"><DescriptionList :items="filed()" beside :columns="1" :save="async (_, value) => { folder = value }" /></Card>
  </section>
  <section>
    <h2>In a narrow panel, with long German names</h2>
    <Card title="Versicherung" class="panel" lang="de"><DescriptionList :items="names" /></Card>
  </section>
  <section>
    <h2>Values that are on their way</h2>
    <Card title="Lindqvist Boats">
      <template #actions><Button size="sm" @click="waiting = !waiting">{{ waiting ? 'Let them arrive' : 'Load again' }}</Button></template>
      <DescriptionList :items="arriving()" :loading="waiting" />
    </Card>
  </section>
</template>

<style scoped>
.narrow { max-width: 34rem; }
.panel { max-width: 20rem; }
</style>
