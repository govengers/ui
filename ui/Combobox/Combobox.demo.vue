<script setup lang="ts">
import { onMounted, ref } from 'vue'
import Combobox from './Combobox.vue'
import type { ComboboxOption, ComboboxResult } from './combobox'
import Button from '../Button/Button.vue'
import Dialog from '../Dialog/Dialog.vue'
import Field from '../Field/Field.vue'

const countries = [
  ['at', 'Austria'], ['be', 'Belgium'], ['ch', 'Switzerland'], ['cz', 'Czechia'], ['de', 'Germany'], ['dk', 'Denmark'], ['ee', 'Estonia'], ['es', 'Spain'], ['fi', 'Finland'],
  ['fr', 'France'], ['gb', 'United Kingdom'], ['ie', 'Ireland'], ['it', 'Italy'], ['li', 'Liechtenstein'], ['nl', 'Netherlands'], ['no', 'Norway'], ['pl', 'Poland'], ['pt', 'Portugal'], ['se', 'Sweden'],
].map(([value, label]) => ({ value: value!, label: label!, disabled: value === 'li' }))

const first = ['Anna', 'Björn', 'Çelik', 'Dora', 'Émile', 'Fritz', 'Greta', 'Hugo', 'Ida', 'Jonas']
const last = ['Müller', 'Schmidt', 'Weiß', 'Nowak', 'Rossi', 'Dubois', 'Jensen', 'Novák', 'Larsson', 'Okafor', 'Sato', 'Lindt']
const cities = ['Berlin', 'Köln', 'Hamburg', 'Kraków']
const customers: ComboboxOption[] = last.flatMap((name, row) => first.map((given, column) => ({ value: row * 10 + column + 1, label: `${given} ${name}`, hint: cities[(row + column) % 4] })))

/** Stands in for the server: 300 ms, the first 20 of the matches. */
async function searchCustomers(text: string, signal: AbortSignal): Promise<ComboboxResult> {
  await new Promise((resolve) => setTimeout(resolve, 300))
  signal.throwIfAborted()
  const found = customers.filter((customer) => customer.label.toLowerCase().includes(text.toLowerCase()))
  return { options: found.slice(0, 20), total: found.length }
}
const offline = () => Promise.reject(new Error('offline'))

const country = ref<string | number | null>('de')
const customer = ref<string | number | null>(11)
const nothing = ref<string | number | null>(null)
const owner = ref<string | number | null>(2)
const assign = ref(false)
// Open on load, so the screenshot has the panels in it. By key: a click would focus one and close the other.
const previews = ref<HTMLElement | null>(null)
onMounted(() => previews.value?.querySelectorAll('input').forEach((input) => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }))))
</script>

<template>
  <section class="preview">
    <h2>Open on load: more than 50 rows, a failed search</h2>
    <div ref="previews" class="row">
      <Field label="Owner"><Combobox v-model="owner" name="owner" :options="customers" /></Field>
      <Field label="Project"><Combobox v-model="nothing" name="project" :search="offline" placeholder="Search projects" /></Field>
    </div>
  </section>
  <section class="stack">
    <h2>A list the page has, and a search on the server</h2>
    <Field label="Country" hint="Liechtenstein cannot be chosen.">
      <Combobox v-model="country" name="country" :options="countries" placeholder="Choose a country" />
    </Field>
    <Field label="Customer" required>
      <Combobox v-model="customer" name="customer" :search="searchCustomers" :selected="customers[10]" placeholder="Search customers" />
    </Field>
    <p class="muted">country: {{ country }} · customer: {{ customer }}</p>
  </section>
  <section>
    <h2>Error, disabled, sizes</h2>
    <div class="row">
      <Field label="Customer" error="Choose a customer to continue."><Combobox v-model="nothing" name="billing" :options="customers" placeholder="Choose a customer" /></Field>
      <Field label="Country"><Combobox model-value="fr" name="fixed" :options="countries" disabled /></Field>
      <Combobox v-model="country" size="sm" name="small" aria-label="Country, small" :options="countries" />
      <Combobox v-model="country" size="lg" name="large" aria-label="Country, large" :options="countries" />
    </div>
  </section>
  <section>
    <h2>In a dialog: the first Escape closes the list, the next one the dialog</h2>
    <Button @click="assign = true">Assign customer</Button>
    <Dialog v-model="assign" size="sm" title="Assign customer">
      <Field label="Customer"><Combobox v-model="nothing" name="assignee" :search="searchCustomers" placeholder="Search customers" /></Field>
      <template #actions><Button variant="primary" @click="assign = false">Done</Button></template>
    </Dialog>
  </section>
</template>

<style scoped>
.stack { display: flex; flex-direction: column; gap: var(--ui-space-3); max-width: 28rem; }
.row { display: grid; grid-template-columns: repeat(auto-fill, minmax(18rem, 1fr)); align-items: start; gap: var(--ui-space-4); max-width: 40rem; }
.muted { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.preview { min-height: 29rem; }
</style>
