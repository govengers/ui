<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from '../Button/Button.vue'
import Card from '../Card/Card.vue'
import Checkbox from './Checkbox.vue'
import CheckboxGroup from './CheckboxGroup.vue'
import Dialog from '../Dialog/Dialog.vue'
import Field from '../Field/Field.vue'
import { useSubmit } from '../submit'

/** The server of the demo answers after a moment. */
const answer = () => new Promise(done => setTimeout(done, 600))

const papers = [
  { value: 'note', label: 'Delivery note', description: '3 items, 412 kg' },
  { value: 'labels', label: 'Pallet labels', description: '2 labels, one for each pallet' },
  { value: 'customs', label: 'Customs declaration', description: 'For the ferry to Harwich' },
  { value: 'invoice', label: 'Invoice', description: 'Goes by email on 4 January.', disabled: true },
]
const chosen = ref<(string | number)[]>(['note', 'customs'])
const printed = ref('')
/** What can be printed and is ticked: not the length of the array, which keeps what is not offered any more. */
const printable = computed(() => papers.filter(({ value, disabled }) => !disabled && chosen.value.includes(value)))
const both = new Intl.ListFormat('en')
const { form: print, errors: missing, busy: printing, done } = useSubmit(async () => {
  printed.value = ''
  if (printable.value.length === 0) throw { fields: { papers: 'The driver needs at least one paper.' } }
  await answer()
  printed.value = `Printed at dock 4: ${both.format(printable.value.map(({ label }) => label))}.`
})

const terms = ref(false)
const reading = ref(false)
const placed = ref(false)
const { form, errors, busy } = useSubmit(async () => {
  await answer()
  placed.value = true
})

const rights = ref<(string | number)[]>(['orders', 'admin'])
const areas = [
  { value: 'orders', label: 'Orders' },
  { value: 'stock', label: 'Stock' },
  { value: 'admin', label: 'Administration', description: 'She is the only administrator. Give this right to somebody else first.', disabled: true },
]

const late = [
  { id: 'P-4471', supplier: 'Nordkant Beschläge', days: 6 },
  { id: 'P-4488', supplier: 'Aleksandra Wiśniewska-Kowalczyk Textil', days: 2 },
  { id: 'P-4493', supplier: 'Bo Li', days: 1 },
]
const picked = ref<(string | number)[]>(['P-4488'])

const off = ref(false)
const on = ref(true)
const small = ref(true)
const some = ref<boolean>()
const cold = ref(false)
</script>

<template>
  <section>
    <h2>Papers for a shipment</h2>
    <form v-bind="print">
      <Card title="Shipment 7731 to Harwich" class="card">
        <Field label="Papers for the driver" group :error="missing['papers']">
          <CheckboxGroup v-model="chosen" name="papers" all="All printable papers" :options="papers" :disabled="printing" @update:model-value="printed = ''" />
        </Field>
        <template #footer>
          <p class="printed" role="status">{{ printed }}</p>
          <Button type="submit" variant="primary" data-action="printPapers" :loading="printing" :done="done">{{ printable.length > 1 ? `Print ${printable.length} papers` : printable.length === 1 ? 'Print 1 paper' : 'Print' }}</Button>
        </template>
      </Card>
    </form>
  </section>
  <section>
    <h2>Accepting the terms</h2>
    <p v-if="placed" role="status">Order 2217 is placed. It leaves the port on 7 January.</p>
    <form v-else v-bind="form" class="form">
      <Checkbox v-model="terms" name="terms" required :disabled="busy" :error="errors['terms']">I accept the <a href="#terms" @click.prevent="reading = true">delivery terms</a> of the port</Checkbox>
      <Button type="submit" variant="primary" data-action="placeOrder" :loading="busy">Place order</Button>
    </form>
    <Dialog v-model="reading" title="Delivery terms of the port" size="sm">
      <p>Goods are handed over at the gate between 06:00 and 18:00. After two days a pallet costs €14.50 a day. Damage has to be reported before the lorry leaves.</p>
    </Dialog>
  </section>
  <section>
    <h2>A right that cannot be taken away</h2>
    <Field label="Rights of Ines Halvorsen" group>
      <CheckboxGroup v-model="rights" name="rights" :options="areas" />
    </Field>
  </section>
  <section>
    <h2>Late orders, picked by their whole row</h2>
    <ul class="rows">
      <li v-for="order in late" :key="order.id" :data-picked="picked.includes(order.id) || undefined">
        <Checkbox v-model="picked" name="orders" size="sm" :value="order.id" class="row">
          <span class="line"><span class="id">{{ order.id }}</span><span>{{ order.supplier }}</span><span class="days">{{ order.days === 1 ? '1 day late' : `${order.days} days late` }}</span></span>
        </Checkbox>
      </li>
    </ul>
    <p class="count" role="status">{{ picked.length }} of {{ late.length }} picked</p>
  </section>
  <section>
    <h2>Every state</h2>
    <div class="states">
      <Checkbox v-model="off" label="Fragile" />
      <Checkbox v-model="on" label="Insured" />
      <Checkbox v-model="some" label="Weighed" :indeterminate="some === undefined" />
      <Checkbox label="Off, locked" disabled />
      <Checkbox label="On, locked" :model-value="true" disabled />
      <Checkbox label="Some, locked" indeterminate disabled />
      <Checkbox v-model="small" label="Small" size="sm" />
      <Checkbox v-model="cold" label="Send it chilled" :error="cold ? undefined : 'Frozen goods have to be sent chilled.'" />
    </div>
  </section>
</template>

<style scoped>
.card { max-width: 28rem; }
.printed { flex: 1; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.form { display: grid; justify-items: start; gap: var(--ui-space-3); }
.rows { max-width: 32rem; margin: 0; padding: 0; list-style: none; font-size: var(--ui-text-sm); }
.rows li { border-bottom: var(--ui-border-width) solid var(--ui-divider); }
@media (hover: hover) { .rows li:hover { background: var(--ui-surface-2); } }
.rows li[data-picked] { background: var(--ui-selected); }
.row { width: 100%; padding-inline: var(--ui-space-2); }
.line { display: grid; grid-template-columns: 4rem minmax(0, 1fr) auto; gap: var(--ui-space-2); }
.id { color: var(--ui-muted); }
.days { text-align: end; }
.count { margin-top: var(--ui-space-2); padding-inline: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.states { display: grid; grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr)); max-width: 48rem; }
</style>
