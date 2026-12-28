<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from '../Button/Button.vue'
import Card from '../Card/Card.vue'
import Checkbox from './Checkbox.vue'
import Field from '../Field/Field.vue'
import { useSubmit } from '../submit'

const papers = [
  { value: 'note', label: 'Delivery note', description: '3 positions, 412 kg' },
  { value: 'labels', label: 'Pallet labels', description: '2 pallets, printed at dock 4' },
  { value: 'customs', label: 'Customs declaration', description: 'For the ferry to Harwich' },
]
const chosen = ref(['note', 'customs'])
const all = computed(() => chosen.value.length === papers.length)
const some = computed(() => chosen.value.length > 0 && !all.value)

const terms = ref(false)
const placed = ref(false)
const { form, errors, busy } = useSubmit(async () => {
  await new Promise(done => setTimeout(done, 600))
  placed.value = true
})

const rights = ref(['orders', 'stock', 'admin'])
const refused = ref('')
/** The server keeps the last administrator. */
function change(next: boolean | (string | number)[]): void {
  refused.value = Array.isArray(next) && !next.includes('admin') ? 'Ines Halvorsen is the only administrator left.' : ''
  if (!refused.value) rights.value = next as string[]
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
        <div>
          <Checkbox label="All papers" :model-value="all" :indeterminate="some" @update:model-value="chosen = all ? [] : papers.map(paper => paper.value)" />
          <Checkbox v-for="paper in papers" :key="paper.value" v-model="chosen" name="papers" :value="paper.value" :label="paper.label" :description="paper.description" />
          <Checkbox label="Invoice" description="Goes by email on 4 January." disabled />
        </div>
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
    <h2>A change the server refuses</h2>
    <Field label="Rights of Ines Halvorsen" group :error="refused || undefined">
      <div>
        <Checkbox :model-value="rights" value="orders" label="Orders" @update:model-value="change" />
        <Checkbox :model-value="rights" value="stock" label="Stock" @update:model-value="change" />
        <Checkbox :model-value="rights" value="admin" label="Administration" @update:model-value="change" />
      </div>
    </Field>
  </section>
  <section>
    <h2>Small, in rows</h2>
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
      <Checkbox label="Off, not to be changed" disabled />
      <Checkbox label="On, not to be changed" :model-value="true" disabled />
      <Checkbox label="Some, not to be changed" indeterminate disabled />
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
