<script setup lang="ts">
import { onMounted, ref } from 'vue'
import Button from '../Button/Button.vue'
import Dialog from '../Dialog/Dialog.vue'
import Field from '../Field/Field.vue'
import { matchOptions, type ListOption } from '../listbox'
import type { OptionResult } from '../OptionList/options'
import Combobox from './Combobox.vue'

// The order desk of a roastery: who the order is for, what is in it, who takes care of it.
const customers: ListOption[] = [
  { value: 10418, label: 'Kontorhaus Bakery', hint: 'Hamburg', group: 'Ordered this week' },
  { value: 10233, label: 'Hotel Lindenhof', hint: 'Freiburg', group: 'Ordered this week' },
  { value: 10507, label: 'Çınar Coffee House', hint: 'Köln', group: 'Ordered this week' },
  ...([
    [10102, 'Aumann & Töchter', 'Leipzig'], [10640, 'Bo Li', 'Mannheim'], [10311, 'Café Zur Alten Weberei', 'Augsburg'],
    [10288, 'Deckert Office Supply', 'Kassel'], [10575, 'Ferry Kiosk Travemünde', 'Lübeck'], [10119, 'Gasthof Drei Mohren', 'Regensburg'],
    [10462, 'Hafenküche', 'Kiel'], [10390, 'Konditorei Fassbender', 'Siegburg'], [10204, 'Marlowe & Finch Consulting', 'Frankfurt am Main'],
    [10633, 'Mühlenladen Obere Isar', 'Bad Tölz'], [10156, 'Nordend Lichtspiele', 'Berlin'], [10481, 'Pension Seeblick', 'Konstanz'],
    [10529, 'Praxis Dr. Wiśniewska-Kowalczyk', 'Görlitz'], [10347, 'Rösler Druck', 'Bremen'], [10598, 'Studio Okonkwo', 'Dortmund'],
    [10270, 'Weingut Straßer', 'Würzburg'],
  ] as const).map(([value, label, hint]) => ({ value, label, hint, group: 'All customers' })),
]
const customer = ref<number | null>(10418)
const payer = ref<number | null>(null)
const target = ref<number | null>(null)

const goods: ListOption[] = [
  ['ESP-110', 'Espresso Molo, whole bean 1 kg', '18.90 €'], ['ESP-111', 'Espresso Molo, whole bean 250 g', '5.60 €'], ['ESP-140', 'Espresso Notte, decaffeinated 1 kg', '21.40 €'],
  ['FIL-203', 'Filter Yirgacheffe, whole bean 1 kg', '27.80 €'], ['FIL-207', 'Filter Huila, ground 500 g', '13.20 €'], ['FIL-221', 'Filter House Blend, ground 500 g', '9.90 €'],
  ['PAP-004', 'Filter papers no. 4, 100 pieces', '3.45 €'], ['CUP-018', 'Paper cup 200 ml, 50 pieces', '4.75 €'], ['CLN-002', 'Machine cleaner, 10 sachets', '11.30 €'],
].map(([value, label, hint]) => ({ value: value!, label: `${value} ${label}`, hint }))
const wait = (time: number) => new Promise((done) => setTimeout(done, time))

/** Stands in for the server: 600 ms, the first five of the matches. */
async function searchGoods(text: string, signal: AbortSignal): Promise<OptionResult> {
  await wait(600)
  signal.throwIfAborted()
  const found = matchOptions(goods, text)
  return { options: found.slice(0, 5), total: found.length }
}
const article = ref<string | null>(null)

const people: ListOption[] = ['Aleksandra Wiśniewska', 'Emre Yıldız', 'Hanna Brückner', 'Jonas Okafor', 'Mira Castellanos', 'Tomasz Zieliński'].map((label, at) => ({ value: `u${at}`, label, avatar: true, hint: ['Sales', 'Roasting', 'Dispatch', 'Dispatch', 'Sales', 'Accounts'][at]! }))
const owner = ref<string | null>('u2')

const reasons = ref<ListOption[]>([{ value: 'late', label: 'Delivered late' }, { value: 'damaged', label: 'Bag torn in transit' }, { value: 'wrong', label: 'Wrong grind' }])
const reason = ref<string | null>(null)
async function addReason(text: string): Promise<ListOption> {
  await wait(700)
  if (text.length > 40) throw Object.assign(new Error('Keep a reason under 40 characters.'), { status: 422 })
  const made = { value: text.toLowerCase(), label: text }
  reasons.value.push(made)
  return made
}

const stops: ListOption[] = [
  { value: 'n', label: 'North, Tuesday' }, { value: 'e', label: 'East, Wednesday' }, { value: 's', label: 'South, Friday', disabled: true, note: 'Full until 15 January.' }, { value: 'w', label: 'West, Thursday' },
]
const tour = ref<string | null>(null)
const oldTour = ref<string | null>('T-07')
let tries = 0
async function searchTours(text: string, signal: AbortSignal): Promise<OptionResult> {
  await wait(300)
  signal.throwIfAborted()
  if (tries++ === 0) throw new TypeError('Failed to fetch')
  return { options: matchOptions(stops, text) }
}
const assigning = ref(false)
const unmoved = ref(false)
function ask() {
  target.value = null
  unmoved.value = false
  assigning.value = true
}
function move() {
  unmoved.value = target.value === null
  assigning.value = unmoved.value
}

// Open from the start, so the page shows the list. By key: a press would take the focus.
const first = ref<HTMLElement | null>(null)
onMounted(() => {
  if (matchMedia('(min-width: 48.01rem)').matches) first.value?.querySelector('input')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }))
})
</script>

<template>
  <section ref="first" class="first">
    <h2>An order for a customer</h2>
    <Field label="Customer" hint="The delivery address comes from the customer."><Combobox v-model="customer" name="customerId" :options="customers" placeholder="Name or town" /></Field>
  </section>
  <section class="narrow">
    <h2>The first article of the order</h2>
    <Field label="Article" hint="Number or name, then Tab."><Combobox v-model="article" name="article" :search="searchGoods" /></Field>
  </section>
  <section class="narrow">
    <h2>Who takes care of it</h2>
    <Field label="Taken care of by"><Combobox v-model="owner" name="ownerId" :options="people" placeholder="Nobody yet" /></Field>
  </section>
  <section class="narrow">
    <h2>A reason nobody had before</h2>
    <Field label="Reason for the return"><Combobox v-model="reason" name="reason" :options="reasons" :create="addReason" placeholder="Choose or type a new one" /></Field>
  </section>
  <section class="narrow">
    <h2>The tours do not load the first time</h2>
    <Field label="Delivery tour"><Combobox v-model="tour" name="tour" :search="searchTours" placeholder="Choose a tour" /></Field>
  </section>
  <section class="narrow">
    <h2>A tour that no longer runs</h2>
    <Field label="Delivery tour" hint="Imported from the old system."><Combobox v-model="oldTour" name="oldTour" :options="stops" /></Field>
  </section>
  <section>
    <h2>An order without a payer, and two that are fixed</h2>
    <div class="row">
      <Field label="Invoice to" :error="payer === null ? 'Choose who pays the order.' : undefined" required><Combobox v-model="payer" name="billTo" :options="customers" placeholder="Name or town" /></Field>
      <Field label="Customer"><Combobox :model-value="10233" name="posted" :options="customers" readonly /></Field>
      <Field label="Invoice to" hint="Only accounting can change it now."><Combobox :model-value="10233" name="locked" :options="customers" disabled /></Field>
    </div>
  </section>
  <section>
    <h2>In four heights, the last one for gloves</h2>
    <div class="row">
      <Combobox v-model="owner" size="sm" name="small" aria-label="Owner, small" :options="people" />
      <Combobox v-model="owner" name="middle" aria-label="Owner" :options="people" />
      <Combobox v-model="owner" size="lg" name="large" aria-label="Owner, large" :options="people" />
      <Combobox v-model="owner" size="xl" name="largest" aria-label="Owner, for gloves" :options="people" />
    </div>
  </section>
  <section>
    <h2>Moving an order, in a dialog</h2>
    <Button @click="ask">Move the order to another customer</Button>
    <Dialog v-model="assigning" size="sm" title="Move order 2612-0148">
      <Field label="New customer" :error="unmoved && target === null ? 'Choose who gets the order.' : undefined"><Combobox v-model="target" name="moveTo" :options="customers" placeholder="Name or town" /></Field>
      <template #actions><Button @click="assigning = false">Cancel</Button><Button variant="primary" data-action="moveOrder" @click="move">Move order</Button></template>
    </Dialog>
  </section>
</template>

<style scoped>
.first { max-width: 26rem; min-height: 28rem; }
.narrow { max-width: 26rem; }
.row { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(16rem, 100%), 1fr)); align-items: start; gap: var(--ui-space-4); max-width: 56rem; }
@media (max-width: 48rem) { .first { min-height: 0; } }
</style>
