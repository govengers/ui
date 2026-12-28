<script setup lang="ts">
import { computed, onMounted, reactive, ref, shallowRef } from 'vue'
import Button from '../Button/Button.vue'
import Checkbox from '../Checkbox/Checkbox.vue'
import Dialog from '../Dialog/Dialog.vue'
import Field from '../Field/Field.vue'
import Icon from '../Icon/Icon.vue'
import Input from '../Input/Input.vue'
import Select from '../Select/Select.vue'
import Table, { type TableColumn } from '../Table/Table.vue'
import { useAgentAction } from '../agent/registry'
import type { DrivePlan } from '../agent/types'
import AgentCursor from './AgentCursor.vue'

// ---- a customer list with a dialog ----
const customers = ref([
  { id: 'C-1181', name: 'Brückner Treppenbau', city: 'Kassel', terms: '14 days', monthly: false },
  { id: 'C-1176', name: 'Lindqvist Boats', city: 'Bremen', terms: '30 days', monthly: true },
  { id: 'C-1169', name: 'Osterloh & Sohn', city: 'Göttingen', terms: '14 days', monthly: false },
])
const columns: TableColumn[] = [
  { key: 'name', label: 'Name' },
  { key: 'city', label: 'City', hideOnPhone: true },
  { key: 'terms', label: 'Terms' },
  { key: 'monthly', label: 'Invoice', hideOnPhone: true },
]
const search = ref('')
const found = computed(() => customers.value.filter(({ name }) => name.toLowerCase().includes(search.value.trim().toLowerCase())))
const adding = ref(false)
const customer = reactive({ name: '', city: '', terms: null as string | null, statement: false })
const terms = ['14 days', '30 days', 'In advance'].map(label => ({ value: label, label }))

function create() {
  customers.value = [{ id: `C-${1182 + customers.value.length - 3}`, name: customer.name, city: customer.city, terms: customer.terms ?? '14 days', monthly: customer.statement }, ...customers.value]
  search.value = ''
  adding.value = false
}
function open() {
  Object.assign(customer, { name: '', city: '', terms: null, statement: false })
  adding.value = true
}
// What the page says about its actions decides where the cursor asks first.
useAgentAction({ name: 'newCustomer', description: 'Opens the form for a customer', page: 'customers.list', mutating: false }, open)
useAgentAction({ name: 'createCustomer', description: 'Creates a customer', page: 'customers.list', mutating: true }, create)

const create1: DrivePlan = {
  goal: 'Add Hartwig Metallbau from Fulda, 30 days',
  steps: [
    { kind: 'fill', target: { field: 'search' }, value: 'Hartwig', say: 'Looking whether Hartwig is a customer already' },
    { kind: 'click', target: { action: 'newCustomer' }, say: 'Not yet, so this opens a new one' },
    { kind: 'fill', target: { field: 'name' }, value: 'Hartwig Metallbau', say: 'As it stands on their letter' },
    { kind: 'fill', target: { field: 'city' }, value: 'Fulda', say: 'From the address of the letter' },
    { kind: 'fill', target: { field: 'terms' }, value: '30 days', say: 'They ask for 30 days' },
    { kind: 'fill', target: { field: 'statement' }, value: 'true', say: 'And for one invoice a month' },
    { kind: 'click', target: { action: 'createCustomer' }, say: 'This adds Hartwig Metallbau to your customers. Is everything right?' },
    { kind: 'spotlight', target: { selector: '[data-page="customers.list"] [data-key="C-1182"]' }, say: 'Hartwig Metallbau is a customer now, with the number C-1182' },
  ],
}
const plan = shallowRef<DrivePlan | null>(null)
/** A fresh copy starts it again, also while it runs; without Hartwig, or the look for him would find him. */
function play(): void {
  customers.value = customers.value.filter(({ name }) => name !== 'Hartwig Metallbau')
  search.value = ''
  adding.value = false
  plan.value = { ...create1 }
}
onMounted(play)

// ---- a step that cannot be done ----
const country = ref<string | null>('Germany')
const countries = ['Germany', 'Austria', 'Netherlands'].map(label => ({ value: label, label }))
const impossible: DrivePlan = {
  goal: 'Ship to Switzerland',
  steps: [{ kind: 'fill', target: { field: 'country' }, value: 'Switzerland', say: 'Setting the country to Switzerland' }],
}
const shipping = shallowRef<DrivePlan | null>(null)
</script>

<template>
  <section>
    <h2>Adding a customer while you watch</h2>
    <div class="page" data-page="customers.list">
      <div class="bar">
        <Input v-model="search" type="search" name="search" aria-label="Search customers" placeholder="Search customers" class="search" />
        <Button data-action="newCustomer" @click="open"><template #icon><Icon name="plus" /></template>New customer</Button>
      </div>
      <Table :columns="columns" :rows="found" row-key="id" caption="Customers">
        <template #cell-monthly="{ row }">{{ row.monthly ? 'Once a month' : 'With each order' }}</template>
        <template #empty>No customer matches "{{ search }}"</template>
      </Table>
      <p data-agent-ui><Button variant="ghost" @click="play"><template #icon><Icon name="play" /></template>Play it again</Button></p>
    </div>
    <Dialog v-model="adding" title="New customer">
      <form id="new-customer" class="form" @submit.prevent="create">
        <Field label="Name"><Input v-model="customer.name" name="name" required /></Field>
        <Field label="City"><Input v-model="customer.city" name="city" /></Field>
        <Field label="Terms of payment"><Select v-model="customer.terms" name="terms" :options="terms" placeholder="Choose" /></Field>
        <Checkbox v-model="customer.statement" name="statement" label="One invoice at the end of the month" />
      </form>
      <template #actions>
        <Button @click="adding = false">Cancel</Button>
        <Button type="submit" form="new-customer" variant="primary" data-action="createCustomer">Create customer</Button>
      </template>
    </Dialog>
    <AgentCursor :plan="plan" />
  </section>
  <section>
    <h2>A step that does not work</h2>
    <div class="bar">
      <Select v-model="country" name="country" aria-label="Country" :options="countries" class="search" />
      <Button data-agent-ui @click="shipping = { ...impossible }"><template #icon><Icon name="play" /></template>Ship to Switzerland</Button>
    </div>
    <AgentCursor :plan="shipping" />
  </section>
</template>

<style scoped>
.page { display: grid; gap: var(--ui-space-4); max-width: 56rem; }
.bar { max-width: 56rem; display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); }
.search { flex: 1 1 14rem; max-width: 20rem; margin-inline-end: auto; }
.form { display: grid; gap: var(--ui-space-4); }
</style>
