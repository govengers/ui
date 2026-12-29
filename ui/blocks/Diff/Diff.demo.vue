<script setup lang="ts">
import { computed, nextTick, reactive, ref, useTemplateRef } from 'vue'
import after from '@/pictures/window-after.webp'
import before from '@/pictures/window-before.webp'
import Badge from '../../Badge/Badge.vue'
import Button from '../../Button/Button.vue'
import Dialog from '../../Dialog/Dialog.vue'
import Field from '../../Field/Field.vue'
import SegmentedControl from '../../SegmentedControl/SegmentedControl.vue'
import Textarea from '../../Textarea/Textarea.vue'
import ValuePicker from '../../ValuePicker/ValuePicker.vue'
import { quoteOf, type DiffBlock, type DiffChange, type DiffRow } from './diff'
import Diff from './Diff.vue'
import DiffFields, { type DiffField } from './DiffFields.vue'

/** A lease before and after the talks: every clause keeps its id. */
const clause = (id: string, title: string, ...texts: string[]): DiffBlock[] => [
  { id, title, text: title, heading: true },
  ...texts.map((text, index) => ({ id: `${id}.${index + 1}`, text, title })),
]
const signed: DiffBlock[] = [
  ...clause('premises', '1 Premises', 'The landlord lets the warehouse at Hafenstraße 41 with 2,310 m² of floor space, the loading yard and eighteen parking spaces.'),
  ...clause('rent', '2 Rent', 'The monthly rent is 18,362.50 EUR plus VAT. It is due on the third working day of the month.'),
  ...clause('term', '3 Term', 'The lease begins on Apr 1, 2025 and ends on Mar 31, 2030.', 'Either party may end the lease early with twelve months’ notice to the end of a quarter.'),
  ...clause('upkeep', '4 Upkeep', 'The landlord keeps the roof, the outer walls and the gates in good repair. The tenant bears repairs inside up to 2,500.00 EUR a year.'),
  ...clause('option', '5 Option to extend', 'The tenant may extend the lease once by three years on the same terms.'),
]
const proposed: DiffBlock[] = [
  ...clause('premises', '1 Premises', 'The landlord lets the warehouse at Hafenstraße 41 with 2,310 m² of floor space, the loading yard and eighteen parking spaces.'),
  ...clause('rent', '2 Rent', 'The monthly rent is 19,097.00 EUR plus VAT. It is due on the third working day of the month.').map((block) => (block.heading ? block : { ...block, note: '+734.50 EUR a month' })),
  ...clause('term', '3 Term', 'The lease begins on Apr 1, 2025 and ends on Mar 31, 2032.', 'Either party may end the lease early with six months’ notice to the end of a quarter.').map((block) => (block.heading ? block : { ...block, note: '2 years longer, 6 months less notice' })),
  ...clause('upkeep', '4 Upkeep', 'The landlord keeps the roof, the outer walls and the gates in good repair. The tenant bears repairs inside up to 2,500.00 EUR a year.'),
  ...clause('roof', '5 Solar panels', 'The landlord may put solar panels on the roof. Work on it is announced four weeks ahead and keeps the loading yard free.'),
]
const seen = ref<readonly string[]>([])
const lease = useTemplateRef<InstanceType<typeof Diff>>('lease')
/** What was decided, and which question is open about it. */
const decision = ref<'open' | 'accepted' | 'returned'>('open')
const asking = ref<'accept' | 'return'>()
const refused = ref<string>()
/** The button leads once every change was opened, and before that it says which was not. */
const skipped = computed((): string[] => lease.value?.unseen().map(({ title }) => title) ?? [])
/** The change that is open goes along, so that nobody has to say which clause is meant; each keeps its own draft. */
const open = ref<DiffChange>()
const whole = ref(false)
const about = computed(() => (whole.value ? undefined : open.value))
const reasons = reactive<Record<string, string>>({})
const reason = computed({ get: () => reasons[about.value?.id ?? ''] ?? '', set: (text: string) => { reasons[about.value?.id ?? ''] = text } })
function sendBack(): void {
  open.value = lease.value?.current()
  whole.value = open.value === undefined
  refused.value = undefined
  asking.value = 'return'
}
function returned(): void {
  if (reason.value.trim() === '') refused.value = 'Write what has to change.'
  else [decision.value, asking.value] = ['returned', undefined]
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
/** What was said, by the line it is about: a line that went has a number in the old version only. */
const lineOf = (row: DiffRow): string => (row.afterLine === undefined ? `old ${row.beforeLine}` : `new ${row.afterLine}`)
const comments = reactive<Record<string, { by: string; text: string }[]>>({ 'new 9': [{ by: 'Jana Wirth', text: '30 EUR is most of our glassware. Is that on purpose?' }] })
const writing = ref<string>()
const drafts = reactive<Record<string, string>>({})
const draft = computed({ get: () => drafts[writing.value ?? ''] ?? '', set: (text: string) => { drafts[writing.value ?? ''] = text } })
const lines = useTemplateRef('lines')
/** The button of the line: the focus goes back to it. */
let began: HTMLElement | null = null
function write(row: DiffRow): void {
  began = document.activeElement as HTMLElement | null
  writing.value = lineOf(row)
  void nextTick(() => lines.value?.querySelector('textarea')?.focus())
}
function say(): void {
  if (draft.value.trim() === '') return
  ;(comments[writing.value!] ??= []).push({ by: 'You', text: draft.value.trim() })
  draft.value = ''
  leave()
}
function leave(): void {
  writing.value = undefined
  void nextTick(() => began?.focus())
}

const invoice: DiffField[] = [
  { key: 'total', label: 'Total', before: '18,427.63 EUR', after: '19,162.91 EUR', change: '+735.28 (4.0 %, limit 2 %)', tone: 'danger' },
  { key: 'quantity', label: 'Pallets', before: '24', after: '22', change: '2 fewer', tone: 'warning' },
  { key: 'due', label: 'Due', before: 'Dec 14, 2026', after: 'Nov 30, 2026', change: '14 days earlier', tone: 'warning' },
  { key: 'reference', label: 'Your reference', before: null, after: 'PO 2026-1187', change: 'now given' },
  { key: 'discount', label: 'Early payment', before: '2 % within 10 days', after: null, change: 'no discount', tone: 'warning' },
  { key: 'note', label: 'Delivery note', before: 'Unload at gate 4, the ramp at gate 3 is closed until the end of November.', after: 'Unload at gate 6, the ramp at gate 3 is closed until the middle of December.', change: 'gate 6, ramp closed two weeks longer' },
  { key: 'seller', label: 'Seller', before: 'Brandt Packaging', after: 'Brandt Packaging' },
  { key: 'iban', label: 'IBAN', before: 'DE02 1203 0000 0000 2020 51', after: 'DE02 1203 0000 0000 2020 51' },
  { key: 'terms', label: 'Terms', before: 'Delivered at place', after: 'Delivered at place' },
]

/** Plain texts: which paragraph became which is found by its words. */
const returnsBefore = `Send it back within 14 days.

Glass travels in its own carton. Keep the carton until you are sure.

We pay the way back when something is broken. Otherwise you do.`
const returnsNow = `Send it back within 30 days.

Glass travels in its own carton. Keep the carton until you are sure.

We pay the way back when something is broken or wrong. Otherwise you do.

The money is with you five working days after the parcel reached us.`

/** The terms of a workshop as they are printed, in three versions: any two can lie beside each other. */
const terms: Record<number, DiffBlock[]> = {
  1: [...clause('booking', 'Booking', 'A place is booked once the fee is paid.'), ...clause('cancel', 'Cancelling', 'Up to seven days before the course the fee is paid back in full.'), ...clause('tools', 'Tools', 'Tools and clay are part of the fee. Glazes are paid by weight.')],
  2: [...clause('booking', 'Booking', 'A place is booked once the fee is paid.'), ...clause('cancel', 'Cancelling', 'Up to fourteen days before the course the fee is paid back in full.'), ...clause('tools', 'Tools', 'Tools and clay are part of the fee. Glazes are paid by weight.')],
  3: [...clause('booking', 'Booking', 'A place is booked once half of the fee is paid. The rest is due on the first day.'), ...clause('cancel', 'Cancelling', 'Up to fourteen days before the course the fee is paid back in full.', 'Somebody else may take the place at any time.'), ...clause('tools', 'Tools', 'Tools, clay and glazes are part of the fee.')],
}
const versions = [{ value: 1, label: 'Version 1, Feb 3, 2025' }, { value: 2, label: 'Version 2, Aug 19, 2025' }, { value: 3, label: 'Version 3, Dec 11, 2026' }]
const sides = reactive({ from: 2, to: 3 })
const others = (than: number): typeof versions => versions.filter(({ value }) => value !== than)

type State = 'loading' | 'failed' | 'same' | 'pictures'
const state = ref<State>('loading')
const both = ref(false)
</script>

<template>
  <section>
    <h2>Read what changed in a contract and decide</h2>
    <Diff ref="lease" v-model:seen="seen" title="Warehouse lease" :before="signed" :after="proposed" before-label="Version 3, signed Feb 18, 2025" after-label="Version 4, proposed Dec 9, 2026">
      <template #actions>
        <template v-if="decision === 'open'"><Button size="sm" @click="sendBack">Send back</Button><Button size="sm" :variant="skipped.length === 0 ? 'primary' : 'secondary'" @click="asking = 'accept'">Accept version 4</Button></template>
        <template v-else><Badge :variant="decision === 'accepted' ? 'success' : 'warning'">{{ decision === 'accepted' ? 'Accepted' : 'Sent back' }}</Badge><Button size="sm" variant="ghost" @click="decision = 'open'">Undo</Button></template>
      </template>
    </Diff>
    <Dialog :model-value="asking === 'accept'" title="Accept version 4?" @update:model-value="asking = undefined">
      <p v-if="skipped.length > 0">Not opened yet: {{ skipped.join(', ') }}.</p>
      <p v-else>You have opened all of the changes. The landlord gets your yes today.</p>
      <template #actions><Button @click="asking = undefined">Cancel</Button><Button variant="primary" @click="decision = 'accepted'; asking = undefined">Accept version 4</Button></template>
    </Dialog>
    <Dialog :model-value="asking === 'return'" title="Send version 4 back" @update:model-value="asking = undefined">
      <div class="return">
        <SegmentedControl v-if="open" :model-value="whole ? 'whole' : 'change'" label="What it is about" :options="[{ value: 'change', label: open.title }, { value: 'whole', label: 'The whole version' }]" @update:model-value="value => { whole = value === 'whole' }" />
        <blockquote v-if="about">{{ quoteOf(about).replaceAll('\n> ', '\n') }}</blockquote>
        <Field label="What has to change" hint="The landlord reads this." :error="refused"><Textarea v-model="reason" name="reason" :rows="4" @update:model-value="refused = undefined" /></Field>
      </div>
      <template #actions><Button @click="asking = undefined">Cancel</Button><Button variant="primary" @click="returned">Send back</Button></template>
    </Dialog>
  </section>
  <section ref="lines">
    <h2>Go through new instructions line by line</h2>
    <Diff title="order-desk.md" kind="lines" :before="oldInstructions" :after="newInstructions" before-label="Version 11, live" after-label="Version 12" commentable @comment="write">
      <template #under="{ row }">
        <div v-if="comments[lineOf(row)] || writing === lineOf(row)" class="thread">
          <p v-for="({ by, text }, index) in comments[lineOf(row)] ?? []" :key="index"><strong>{{ by }}</strong> {{ text }}</p>
          <form v-if="writing === lineOf(row)" @submit.prevent="say">
            <Field label="Comment" hide-label><Textarea v-model="draft" name="comment" :rows="2" placeholder="What should change here?" @keydown.esc="leave" /></Field>
            <div class="buttons"><Button type="submit" size="sm" variant="primary">Comment</Button><Button size="sm" @click="leave">Cancel</Button></div>
          </form>
        </div>
      </template>
    </Diff>
  </section>
  <section>
    <h2>Lay any two printed versions beside each other</h2>
    <Diff paper class="terms" :before="terms[sides.from]!" :after="terms[sides.to]!">
      <template #beforeLabel="{ narrow }"><ValuePicker v-model="sides.from" outline name="from" label="Older version" :options="others(sides.to)"><template v-if="narrow" #value="{ options }">{{ options[0]?.label.split(',')[0] }}</template></ValuePicker></template>
      <template #afterLabel="{ narrow }"><ValuePicker v-model="sides.to" outline name="to" label="Newer version" :options="others(sides.from)"><template v-if="narrow" #value="{ options }">{{ options[0]?.label.split(',')[0] }}</template></ValuePicker></template>
    </Diff>
  </section>
  <section>
    <h2>Compare an invoice with its order</h2>
    <DiffFields :fields="invoice" before-label="Order" after-label="Invoice" label="Differences between the order and the invoice" />
  </section>
  <section>
    <h2>In a narrow place, from plain text</h2>
    <div class="narrow"><Diff title="Returns" :before="returnsBefore" :after="returnsNow" before-label="Now" after-label="From Jan 1, 2027" /></div>
  </section>
  <section>
    <h2>Nothing to compare yet</h2>
    <SegmentedControl v-model="state" label="State" :options="[{ value: 'loading', label: 'Loading' }, { value: 'failed', label: 'Failed' }, { value: 'same', label: 'No difference' }, { value: 'pictures', label: 'Two pictures' }]" />
    <Diff
      class="state" :title="state === 'pictures' ? 'Front window, 14 Kings Road' : 'Delivery terms'" :before="state === 'pictures' ? null : 'Delivered at place, unloaded by the buyer.'" :after="state === 'pictures' ? null : 'Delivered at place, unloaded by the buyer.'"
      :loading="state === 'loading'" :error="state === 'failed' ? 'The server did not answer for 30 seconds.' : undefined" @retry="state = 'same'"
    >
      <template v-if="state === 'pictures'" #actions><Button size="sm" @click="both = true">Open both files</Button></template>
    </Diff>
    <Dialog v-model="both" size="xl" title="Front window, 14 Kings Road">
      <div class="both">
        <figure><img :src="before" width="1200" height="800" alt="White sash window, the paint flaking, one pane cracked"><figcaption>Mar 3, 2026</figcaption></figure>
        <figure><img :src="after" width="1200" height="800" alt="The same opening with a new dark green sash window"><figcaption>May 21, 2026</figcaption></figure>
      </div>
    </Dialog>
  </section>
</template>

<style scoped>
.terms { --ui-font-diff: Georgia, "Times New Roman", serif; }
.thread { display: grid; gap: var(--ui-space-2); padding: var(--ui-space-3) var(--ui-space-4); border-block: var(--ui-border-width) solid var(--ui-divider); font-size: var(--ui-text-sm); }
.thread form { display: grid; gap: var(--ui-space-2); max-width: var(--ui-measure); }
.return { display: grid; gap: var(--ui-space-4); }
.return blockquote { margin: 0; padding: var(--ui-space-3) var(--ui-space-4); border-radius: var(--ui-radius-control); background: var(--ui-surface-2); color: var(--ui-ink-2); font-size: var(--ui-text-sm); white-space: pre-line; }
.buttons { display: flex; gap: var(--ui-space-2); }
.narrow { max-width: 24rem; }
.state { margin-block-start: var(--ui-space-4); }
.both { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr)); gap: var(--ui-space-4); }
.both figure { margin: 0; }
.both img { width: 100%; height: auto; border-radius: var(--ui-radius-control); }
.both figcaption { margin-block-start: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>
