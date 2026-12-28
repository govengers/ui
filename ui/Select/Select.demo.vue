<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from '../Button/Button.vue'
import Field from '../Field/Field.vue'
import type { ListOption } from '../listbox'
import Select from './Select.vue'

// How a wholesaler sends an order.
const carriers: ListOption[] = [
  { value: 'elbe', label: 'Elbe Kurier', icon: 'truck', hint: '6.90 €', note: 'Next working day, parcels up to 31 kg' },
  { value: 'nordlicht', label: 'Nordlicht Logistik', icon: 'truck', hint: '48.00 €', note: 'Pallets, two to three days' },
  { value: 'own', label: 'Our own van', icon: 'map-pin', hint: 'free', note: 'Tuesdays and Fridays, up to 40 km' },
  { value: 'pickup', label: 'Picked up', icon: 'warehouse', hint: 'free', note: 'Closed for stocktaking until 8 January', disabled: true },
]
const terms: ListOption[] = [
  { value: 'now', label: 'Paid in advance' },
  { value: 'net14', label: '14 days net', group: 'On account' }, { value: 'net30', label: '30 days net', group: 'On account' }, { value: 'cash8', label: '8 days, 2 % off', group: 'On account' },
  { value: 'card', label: 'Card', group: 'On the spot' }, { value: 'cash', label: 'Cash', group: 'On the spot' },
]
const states: ListOption[] = [
  { value: 'open', label: 'Open', icon: 'circle' }, { value: 'packed', label: 'Being packed', icon: 'circle-dot', tone: 'info' }, { value: 'held', label: 'On hold', icon: 'ban', tone: 'danger' }, { value: 'sent', label: 'Sent', icon: 'circle-check', tone: 'success' },
]
const carrier = ref<string | null>('elbe')
/** What the closed field has no room for. */
const conditions = computed(() => carriers.find(({ value }) => value === carrier.value)?.note)
const term = ref<string | null>(null)
const state = ref('packed')
const depot = ref<string | null>(null)
const coming = ref<string | null>(null)
const former = ref<string | null>('ferro')
const gone = ref<string | null>('K-07')
const missing = ref<string | null>(null)
const account = ref('4400')
const rows = ref(25)
const exported = ref('')
const save = () => (exported.value = `${rows.value} rows exported.`)
const sizes = [10, 25, 50, 100].map((value) => ({ value, label: `${value} rows` }))

const depots: ListOption[] = [{ value: 'hh', label: 'Hamburg-Billbrook' }, { value: 'le', label: 'Leipzig-Plagwitz' }, { value: 'fr', label: 'Freiburg Nord' }]
const came = ref<ListOption[]>([])
const tried = ref<'failed' | 'loading' | 'here'>('failed')
function retry() {
  tried.value = 'loading'
  setTimeout(() => { came.value = depots; tried.value = 'here' }, 1200)
}
</script>

<template>
  <section>
    <h2>How an order is sent</h2>
    <form class="form">
      <Field label="State"><Select v-model="state" name="state" :options="states" /></Field>
      <Field label="Carrier" :hint="`${conditions}. The customer is told when it leaves.`"><Select v-model="carrier" name="carrier" :options="carriers" /></Field>
      <Field label="Payment" required><Select v-model="term" name="terms" :options="terms" placeholder="Choose the terms" /></Field>
    </form>
  </section>
  <section class="narrow">
    <h2>A pick-up, if there is one</h2>
    <Field label="Pick up in" optional><Select v-model="depot" name="depot" :options="depots" none="No pick-up" /></Field>
  </section>
  <section>
    <h2>A carrier that is no longer offered</h2>
    <div class="row">
      <Field label="Carrier of order 2611-0093" :error="former === 'ferro' ? 'Ferrovia Merci stopped in November. Choose another carrier.' : undefined"><Select v-model="former" name="former" :options="carriers" :selected="{ value: 'ferro', label: 'Ferrovia Merci', icon: 'truck', note: 'Until November 2026' }" /></Field>
      <Field label="Carrier of order 2404-0017" hint="Sent in 2024, imported from the old system."><Select v-model="gone" name="gone" :options="carriers" /></Field>
    </div>
  </section>
  <section>
    <h2>The depots did not load, are on their way, or there are none yet</h2>
    <div class="row">
      <Field label="Depot"><Select v-model="coming" name="late" :options="came" :failed="tried === 'failed'" :loading="tried === 'loading'" placeholder="Choose a depot" @retry="retry" /></Field>
      <Field label="Depot"><Select model-value="hh" name="loading" :options="[]" :selected="depots[0]!" loading /></Field>
      <Field label="Depot" hint="The first one is added under Settings."><Select :model-value="null" name="none" :options="[]" placeholder="No depot yet" /></Field>
    </div>
  </section>
  <section>
    <h2>An order that cannot be sent like this</h2>
    <div class="row">
      <Field label="Payment" :error="missing ? undefined : 'Choose the terms before you send it.'"><Select v-model="missing" name="missing" :options="terms" placeholder="Choose the terms" /></Field>
      <Field label="Account"><Select v-model="account" name="account" :options="[{ value: '4400', label: '4400 Revenue from goods delivered inside the union, 19 % tax' }, { value: '4125', label: '4125 Deliveries without tax' }]" /></Field>
    </div>
  </section>
  <section>
    <h2>An order that is already on its way</h2>
    <div class="row">
      <Field label="Carrier"><Select model-value="nordlicht" name="posted" :options="carriers" readonly /></Field>
      <Field label="Payment" hint="Only accounting can change the terms now."><Select model-value="net14" name="locked" :options="terms" disabled /></Field>
    </div>
  </section>
  <section>
    <h2>How many rows, beside Export</h2>
    <div class="bar"><Select v-model="rows" size="sm" name="small" aria-label="Rows, small" :options="sizes" /><Button size="sm" @click="save">Export</Button></div>
    <div class="bar"><Select v-model="rows" name="middle" aria-label="Rows" :options="sizes" /><Button @click="save">Export</Button></div>
    <div class="bar"><Select v-model="rows" size="lg" name="large" aria-label="Rows, large" :options="sizes" /><Button size="lg" @click="save">Export</Button></div>
    <p class="said" role="status">{{ exported }}</p>
  </section>
</template>

<style scoped>
.form { display: grid; gap: var(--ui-space-4); max-width: 26rem; }
.narrow { max-width: 26rem; }
.row { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(17rem, 100%), 1fr)); align-items: start; gap: var(--ui-space-4); max-width: 60rem; }
.bar { display: flex; align-items: center; gap: var(--ui-space-2); }
.said { min-height: 1lh; margin-block-start: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.bar + .bar { margin-block-start: var(--ui-space-3); }
</style>
