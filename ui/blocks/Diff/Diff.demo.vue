<script setup lang="ts">
import { reactive, ref, useTemplateRef } from 'vue'
import Button from '../../Button/Button.vue'
import Dialog from '../../Dialog/Dialog.vue'
import Field from '../../Field/Field.vue'
import SegmentedControl from '../../SegmentedControl/SegmentedControl.vue'
import Textarea from '../../Textarea/Textarea.vue'
import { quoteOf, type DiffBlock, type DiffRow } from './diff'
import Diff from './Diff.vue'
import DiffFields, { type DiffField } from './DiffFields.vue'

/** A lease before and after the talks: every clause keeps its id. */
const clause = (id: string, title: string, ...texts: string[]): DiffBlock[] => [
  { id, title, text: title, heading: true },
  ...texts.map((text, index) => ({ id: `${id}.${index + 1}`, text, title })),
]
const signed: DiffBlock[] = [
  ...clause('premises', '1 Premises', 'The landlord lets the warehouse at Hafenstraße 41 with 2,310 m² of floor space, the loading yard and eighteen parking spaces.'),
  ...clause('rent', '2 Rent', 'The monthly rent is 18,400.00 EUR plus VAT. It is due on the third working day of the month.'),
  ...clause('term', '3 Term', 'The lease begins on 01.04.2025 and ends on 31.03.2030.', 'Either party may end the lease early with twelve months’ notice to the end of a quarter.'),
  ...clause('upkeep', '4 Upkeep', 'The landlord keeps the roof, the outer walls and the gates in good repair. The tenant bears repairs inside up to 2,500.00 EUR a year.'),
  ...clause('option', '5 Option to extend', 'The tenant may extend the lease once by three years on the same terms.'),
]
const proposed: DiffBlock[] = [
  ...clause('premises', '1 Premises', 'The landlord lets the warehouse at Hafenstraße 41 with 2,310 m² of floor space, the loading yard and eighteen parking spaces.'),
  ...clause('rent', '2 Rent', 'The monthly rent is 19,136.00 EUR plus VAT. It is due on the third working day of the month.').map((block) => (block.heading ? block : { ...block, note: '+736.00 EUR a month' })),
  ...clause('term', '3 Term', 'The lease begins on 01.04.2025 and ends on 31.03.2032.', 'Either party may end the lease early with six months’ notice to the end of a quarter.'),
  ...clause('upkeep', '4 Upkeep', 'The landlord keeps the roof, the outer walls and the gates in good repair. The tenant bears repairs inside up to 2,500.00 EUR a year.'),
  ...clause('roof', '5 Solar panels', 'The landlord may put solar panels on the roof. Work on it is announced four weeks ahead and stops no delivery.'),
]
const seen = ref<readonly string[]>([])
const lease = useTemplateRef('lease')
const refusing = ref(false)
const reason = ref('')
/** The change that is open goes along, so that nobody has to say which clause is meant. */
function sendBack(): void {
  const change = lease.value?.current()
  reason.value = change ? `${quoteOf(change)}\n\n` : ''
  refusing.value = true
}

/** What an agent is told, line by line, before and after a week of answers. */
const oldInstructions = `# Order desk
Answer questions about orders, invoices and deliveries.

## Tone
Write short sentences. Use the name of the customer once.

## Refunds
Refund up to 50 EUR without asking.
Always ask for a photo of the damage.

## Deliveries
Look up the shipment before you name a date.
Say the date and the time window.
Name the carrier only when somebody asks.
Offer a new date when a delivery is late.

## Handing over
Hand over to a person when somebody is angry.`
const newInstructions = `# Order desk
Answer questions about orders, invoices and deliveries.

## Tone
Write short sentences. Use the name of the customer once.

## Refunds
Refund up to 80 EUR without asking.
Ask for a photo of the damage above 30 EUR.
Say on which day the money arrives.

## Deliveries
Look up the shipment before you name a date.
Say the date and the time window.
Name the carrier only when somebody asks.
Offer a new date when a delivery is late.

## Handing over
Hand over to a person when somebody is angry or asks twice.`
const comments = reactive<Record<number, string[]>>({ 9: ['Jana Wirth: 30 EUR is most of our glassware. Is that on purpose?'] })
const answer = (row: DiffRow): void => { (comments[row.afterLine ?? 0] ??= []).push('You: noted for the next version.') }

const invoice: DiffField[] = [
  { key: 'total', label: 'Total', before: '18,400.00 EUR', after: '19,136.00 EUR', change: '+736.00' },
  { key: 'quantity', label: 'Pallets', before: '24', after: '22', change: '−2' },
  { key: 'due', label: 'Due', before: '14.12.2026', after: '30.11.2026', change: '14 days earlier' },
  { key: 'reference', label: 'Your reference', before: null, after: 'PO 2026-1187' },
  { key: 'discount', label: 'Early payment', before: '2 % within 10 days', after: null },
  { key: 'note', label: 'Delivery note', before: 'Unload at gate 4, the ramp at gate 3 is closed until the end of November.', after: 'Unload at gate 6, the ramp at gate 3 is closed until the middle of December.' },
  { key: 'seller', label: 'Seller', before: 'Brandt Packaging', after: 'Brandt Packaging' },
  { key: 'iban', label: 'IBAN', before: 'DE02 1203 0000 0000 2020 51', after: 'DE02 1203 0000 0000 2020 51' },
  { key: 'terms', label: 'Terms', before: 'Delivered at place', after: 'Delivered at place' },
]
type State = 'loading' | 'failed' | 'same' | 'scan'
const state = ref<State>('loading')
</script>

<template>
  <section>
    <h2>Read what changed in a contract</h2>
    <Diff ref="lease" v-model:seen="seen" title="Warehouse lease" :before="signed" :after="proposed" before-label="Version 3, signed 18.02.2025" after-label="Version 4, proposed 09.12.2026">
      <template #actions><Button size="sm" @click="sendBack">Send back</Button></template>
    </Diff>
    <Dialog v-model="refusing" title="Send version 4 back">
      <Field label="What has to change" hint="The landlord reads this."><Textarea v-model="reason" name="reason" :rows="8" /></Field>
      <template #actions><Button @click="refusing = false">Cancel</Button><Button variant="primary" :disabled="reason.trim() === ''" @click="refusing = false">Send back</Button></template>
    </Dialog>
  </section>
  <section>
    <h2>Go through new instructions line by line</h2>
    <Diff title="order-desk.md" kind="lines" :before="oldInstructions" :after="newInstructions" before-label="Version 11, live" after-label="Version 12" commentable @comment="answer">
      <template #under="{ row }">
        <div v-if="comments[row.afterLine ?? 0] && row.kind !== 'same' && row.kind !== 'removed'" class="thread"><p v-for="text in comments[row.afterLine ?? 0]" :key="text">{{ text }}</p></div>
      </template>
    </Diff>
  </section>
  <section>
    <h2>Compare an invoice with its order</h2>
    <DiffFields :fields="invoice" before-label="Order" after-label="Invoice" label="Differences between the order and the invoice" />
  </section>
  <section>
    <h2>Both versions in one text</h2>
    <Diff layout="unified" title="Warehouse lease" :before="signed" :after="proposed" before-label="Version 3" after-label="Version 4" :list="false" :context="1" />
  </section>
  <section>
    <h2>In a narrow place</h2>
    <div class="narrow"><Diff title="Warehouse lease" :before="signed" :after="proposed" before-label="Version 3" after-label="Version 4" /></div>
  </section>
  <section>
    <h2>Nothing to compare yet</h2>
    <SegmentedControl v-model="state" label="State" :options="[{ value: 'loading', label: 'Loading' }, { value: 'failed', label: 'Failed' }, { value: 'same', label: 'No difference' }, { value: 'scan', label: 'A scan' }]" />
    <Diff
      class="state" title="Delivery terms" :before="state === 'scan' ? null : 'Delivered at place, unloaded by the buyer.'" after="Delivered at place, unloaded by the buyer."
      :loading="state === 'loading'" :error="state === 'failed' ? 'The server did not answer for 30 seconds.' : undefined" @retry="state = 'same'"
    >
      <template #actions><Button size="sm">Open both files</Button></template>
    </Diff>
  </section>
</template>

<style scoped>
.thread { padding: var(--ui-space-3) var(--ui-space-4); border-block: var(--ui-border-width) solid var(--ui-divider); font-size: var(--ui-text-sm); }
.narrow { max-width: 24rem; }
.state { margin-block-start: var(--ui-space-4); }
</style>
