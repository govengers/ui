<script setup lang="ts">
import { ref } from 'vue'
import Button from '../Button/Button.vue'
import Card from '../Card/Card.vue'
import Checkbox from './Checkbox.vue'
import CheckboxGroup from './CheckboxGroup.vue'
import Field from '../Field/Field.vue'
import { useSubmit } from '../submit'

const papers = [
  { value: 'note', label: 'Delivery note', description: '3 positions, 412 kg' },
  { value: 'labels', label: 'Pallet labels', description: '2 pallets, printed at dock 4' },
  { value: 'customs', label: 'Customs declaration', description: 'For the ferry to Harwich' },
  { value: 'invoice', label: 'Invoice', description: 'Goes by email on 4 January.', disabled: true },
]
const chosen = ref<(string | number)[]>(['note', 'customs'])

const terms = ref(false)
const placed = ref(false)
const { form, errors, busy } = useSubmit(async () => {
  await new Promise(done => setTimeout(done, 600))
  placed.value = true
})

const areas = [{ value: 'orders', label: 'Orders' }, { value: 'stock', label: 'Stock' }, { value: 'admin', label: 'Administration' }]
const rights = ref<(string | number)[]>(['orders', 'stock', 'admin'])
const refused = ref('')
/** The server keeps the last administrator. */
function change(next: (string | number)[]): void {
  refused.value = next.includes('admin') ? '' : 'Ines Halvorsen is the only administrator left.'
  if (!refused.value) rights.value = next
}

const late = [
  { id: 'P-4471', supplier: 'Nordkant Beschläge', days: 6 },
  { id: 'P-4488', supplier: 'Aleksandra Wiśniewska-Kowalczyk Textil', days: 2 },
  { id: 'P-4493', supplier: 'Bo Li', days: 1 },
]
const picked = ref(['P-4488'])
</script>

<template>
  <section>
    <h2>Papers for a shipment</h2>
    <Card title="Shipment 7731 to Harwich" class="card">
      <Field label="Print with it" group :error="chosen.length === 0 ? 'The driver needs at least one paper.' : undefined">
        <CheckboxGroup v-model="chosen" name="papers" all="All papers" :options="papers" />
      </Field>
      <template #footer><Button variant="primary" data-action="printPapers" :disabled="chosen.length === 0">{{ chosen.length === 1 ? 'Print 1 paper' : `Print ${chosen.length} papers` }}</Button></template>
    </Card>
  </section>
  <section>
    <h2>Accepting the terms</h2>
    <form v-bind="form" class="form">
      <Checkbox v-model="terms" name="terms" required :error="errors['terms']">I accept the <a href="https://github.com/govengers/ui">delivery terms</a> of the port</Checkbox>
      <Button type="submit" variant="primary" data-action="placeOrder" :loading="busy">{{ placed ? 'Order placed' : 'Place order' }}</Button>
    </form>
  </section>
  <section>
    <h2>A right that cannot be taken away</h2>
    <Field label="Rights of Ines Halvorsen" group :error="refused || undefined">
      <CheckboxGroup :model-value="rights" name="rights" :options="areas" @update:model-value="change" />
    </Field>
  </section>
  <section>
    <h2>Late orders, picked in their rows</h2>
    <ul class="rows">
      <li v-for="order in late" :key="order.id">
        <Checkbox v-model="picked" size="sm" :value="order.id" :label="`Order ${order.id}`" hide-label />
        <span class="id">{{ order.id }}</span><span>{{ order.supplier }}</span><span class="days">{{ order.days === 1 ? '1 day late' : `${order.days} days late` }}</span>
      </li>
    </ul>
  </section>
  <section>
    <h2>Every state</h2>
    <div class="states">
      <Checkbox label="Off" />
      <Checkbox label="On" :model-value="true" />
      <Checkbox label="Some of them" indeterminate />
      <Checkbox label="Off, locked" disabled />
      <Checkbox label="On, locked" :model-value="true" disabled />
      <Checkbox label="Some, locked" indeterminate disabled />
      <Checkbox label="Small" size="sm" :model-value="true" />
      <Checkbox label="Wrong" error="Choose the ferry first." />
    </div>
  </section>
</template>

<style scoped>
.card { max-width: 28rem; }
.form { display: grid; justify-items: start; gap: var(--ui-space-3); }
.rows { max-width: 32rem; margin: 0; padding: 0; list-style: none; }
.rows li { display: grid; grid-template-columns: auto 4rem minmax(0, 1fr) auto; gap: var(--ui-space-2); align-items: center; border-bottom: var(--ui-border-width) solid var(--ui-divider); font-size: var(--ui-text-sm); }
.id { color: var(--ui-muted); }
.days { text-align: end; }
.states { display: grid; grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr)); max-width: 48rem; }
</style>
