<script setup lang="ts">
import { computed, ref } from 'vue'
import LineItems, { sumLines, type Line, type LineOption, type Tax } from './LineItems.vue'
import Button from '../../Button/Button.vue'
import Input from '../../Input/Input.vue'
import Field from '../../Field/Field.vue'
import { formatCurrency } from '../../format'
import type { OptionSearch } from '../../OptionList/options'
import { useSubmit } from '../../submit'
import Toast from '../../Toast/Toast.vue'
import { provideUndo } from '../../undo'

// Once, in the root of the application: what is deleted or pasted can be taken back.
provideUndo()

// A printer's invoice: free words, books at the reduced rate.
const units = [{ value: 'pcs', label: 'pcs' }, { value: 'h', label: 'h' }, { value: 'flat', label: 'flat' }]
const taxes: Tax[] = [{ value: 'reduced', label: '7 %', rate: 7, note: 'Books, brochures' }, { value: 'full', label: '19 %', rate: 19, note: 'Everything else' }]
const invoice = ref<Line[]>([
  { id: 'programme', text: 'Programme spring 2027, 64 pages', quantity: 1500, unit: 'pcs', price: 184, tax: 'reduced' },
  { id: 'posters', text: 'Season posters A2, two colours', quantity: 800, unit: 'pcs', price: 170, tax: 'full' },
  { id: 'proof', text: 'Proof on the press with the artist', quantity: 2.5, unit: 'h', price: 8640, tax: 'full' },
])

// A quote for a workshop: from the catalogue, or in one's own words; a line may cost less, the whole too.
const catalogue: LineOption[] = [
  { value: 'LB-1500', label: 'Lift bench 1500 x 750', hint: 'LB-1500', unit: 'pcs', price: 128400, tax: 'full' },
  { value: 'LB-2000', label: 'Lift bench 2000 x 800', hint: 'LB-2000', unit: 'pcs', price: 148600, tax: 'full' },
  { value: 'DU-4', label: 'Drawer unit, 4 drawers', hint: 'DU-4', unit: 'pcs', price: 18900, tax: 'full' },
  { value: 'DU-6', label: 'Drawer unit, 6 drawers', hint: 'DU-6', unit: 'pcs', price: 24450, tax: 'full' },
  { value: 'PS-6', label: 'Power strip, 6 sockets', hint: 'PS-6', unit: 'pcs', price: 4850, tax: 'full' },
  { value: 'CB-2', label: 'Control box for two columns', hint: 'CB-2', unit: 'pcs', price: 21230, tax: 'full' },
  { value: 'AS', label: 'Assembly on site', hint: 'AS', unit: 'h', price: 6800, tax: 'full' },
]
const quote = ref<Line[]>([
  { id: 'q1', kind: 'text', text: 'Hall 2, assembly line' },
  { id: 'q2', item: 'LB-2000', text: 'Lift bench 2000 x 800, worktop in beech, edges oiled', quantity: 6, unit: 'pcs', price: 148600, tax: 'full' },
  { id: 'q3', item: 'DU-4', text: 'Drawer unit, 4 drawers', quantity: 6, unit: 'pcs', price: 18900, discount: 10, tax: 'full' },
  { id: 'q4', kind: 'discount', text: 'Regular customer since 2019', discount: 3 },
  { id: 'q5', item: 'AS', text: 'Assembly on site, two people', quantity: 12.5, unit: 'h', price: 6800, tax: 'full' },
])

// A sales order: only what is in the catalogue, asked from the server; its number is known there.
const order = ref<Line[]>([
  { id: 'o1', item: 'LB-1500', text: 'Lift bench 1500 x 750', quantity: 8, price: 128400 },
  { id: 'o2', item: 'DU-4', text: 'Drawer unit, 4 drawers', quantity: 8, price: 18900 },
])
const search: OptionSearch = async (text, signal) => {
  await new Promise((resolve) => setTimeout(resolve, 180))
  signal.throwIfAborted()
  const words = text.toLowerCase().split(/\s+/)
  const options = catalogue.filter(({ label, hint }) => words.every((word) => `${label} ${hint}`.toLowerCase().includes(word)))
  return { options, total: options.length }
}

// Issued with a customer missing, a price missing, and one the server refuses.
const customer = ref('')
const draft = ref<Line[]>([
  { id: 'd1', text: 'Wedding cards, letterpress', quantity: 120, unit: 'pcs', price: 285, tax: 'full' },
  { id: 'd2', text: 'Envelopes, lined by hand', quantity: 120, unit: 'pcs', price: null, tax: 'full' },
])
const issued = ref(false)
const { form, busy, errors } = useSubmit(async () => {
  await new Promise((resolve) => setTimeout(resolve, 400))
  const fields = Object.fromEntries(draft.value.flatMap((line, index) => ((line.quantity ?? 0) > 500 ? [[`draft.${index}.quantity`, 'at most 500 on this paper']] : [])))
  if (Object.keys(fields).length > 0) throw { status: 422, fields }
  issued.value = true
})

// Locked once it is issued: the same lines as text.
const locked = ref(true)

// A shop: prices hold the tax.
const receipt = ref<Line[]>([
  { id: 'r1', text: 'Notebook, thread-stitched, A5', quantity: 2, price: 1450, tax: 'full' },
  { id: 'r2', text: 'The Print Shop on the Harbour, 212 pages', quantity: 1, price: 2400, tax: 'reduced' },
])
const receiptTotal = computed(() => formatCurrency(sumLines(receipt.value, { taxes, gross: true }).total / 100, 'en', 'EUR'))
const empty = ref<Line[]>([])
</script>

<template>
  <section>
    <h2>Writing an invoice</h2>
    <LineItems v-model="invoice" :units="units" :taxes="taxes" label="Lines of the invoice" />
  </section>
  <section>
    <h2>A quote with articles, words of one's own and discounts</h2>
    <LineItems v-model="quote" name="quote" :items="catalogue" :units="units" :taxes="taxes" discounts :extras="['text', 'discount']" label="Lines of the quote" />
  </section>
  <section>
    <h2>An order, only from the catalogue</h2>
    <LineItems v-model="order" name="order" :search="search" items-only label="Lines of the order" />
  </section>
  <section>
    <h2>What is missing is said at its field</h2>
    <form class="form" v-bind="form">
      <Field label="Customer" :error="errors['customer']" required><Input v-model="customer" name="customer" /></Field>
      <LineItems v-model="draft" name="draft" :units="units" :taxes="taxes" :errors="errors" label="Lines of the draft" />
      <p class="end"><span v-if="issued" role="status">Issued as RE-2026-0196</span><Button type="submit" variant="primary" data-action="issueInvoice" :loading="busy">Issue invoice</Button></p>
    </form>
  </section>
  <section>
    <h2>Locked once it is issued, and as it is printed</h2>
    <LineItems v-model="quote" name="issued" :readonly="locked" :units="units" :taxes="taxes" discounts label="Lines of quote AN-2026-0088" />
    <p class="end"><Button size="sm" @click="locked = !locked">{{ locked ? 'Unlock' : 'Lock' }}</Button></p>
  </section>
  <section>
    <h2>Prices with the tax in them</h2>
    <LineItems v-model="receipt" name="receipt" gross :taxes="taxes" label="Lines of the receipt" />
    <p class="end">To pay {{ receiptTotal }}</p>
  </section>
  <section>
    <h2>The first line</h2>
    <LineItems v-model="empty" name="empty" :units="units" :taxes="taxes" label="Lines of a new invoice" />
  </section>
  <section>
    <h2>On their way</h2>
    <LineItems :model-value="[]" name="loading" loading :units="units" :taxes="taxes" label="Lines that are loading" />
    <Toast />
  </section>
</template>

<style scoped>
.form { display: grid; gap: var(--ui-space-5); }
.form > :first-child { max-width: 24rem; }
.end { display: flex; align-items: center; justify-content: flex-end; gap: var(--ui-space-4); margin-block-start: var(--ui-space-3); }
</style>
