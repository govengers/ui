<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import Button from './Button.vue'
import Card from '../Card/Card.vue'
import Dialog from '../Dialog/Dialog.vue'
import Field from '../Field/Field.vue'
import Icon from '../Icon/Icon.vue'
import Input from '../Input/Input.vue'
import SegmentedControl from '../SegmentedControl/SegmentedControl.vue'
import { rememberFocus } from '../focus'
import { useShortcuts } from '../shortcuts'
import { useSubmit } from '../submit'

/** The server needs a moment. */
const answer = (ms = 900) => new Promise((resolve) => setTimeout(resolve, ms))

// The bill: one main action, the others quieter, the dangerous one apart. While one decision runs, the
// others wait; once it is made, there is nothing to press twice.
const lines = [['3,000 sheets Munken Pure, 120 g', '1,486.80'], ['4,000 envelopes C5', '331.01'], ['Freight', '43.00'], ['VAT 19%', '353.55']]
const total = useId()
const watching = ref(false)
const open = 'Delivered on Dec 18, 2026, due on Jan 8, 2027.'
const state = ref(open)
const decided = ref(false)
/** The Buttons of the other state come: the focus goes to the first of them. */
async function settle(what: boolean, says: string) {
  const back = rememberFocus()
  state.value = says
  decided.value = what
  await nextTick()
  back()
}
const { submit: approve, busy: deciding } = useSubmit(async () => {
  await answer()
  await settle(true, 'Approved. It is paid on Jan 7, 2027.')
})

const invoice = ref('Invoice 2026-0199 to Bo Li Keramik, €386.75')

const asking = ref(false)
const gone = ref(false)
function remove() {
  gone.value = true
  asking.value = false
}

// The delivery address: Enter in the field submits as well, and only once. What the line says is about
// the address that was sent, so it goes as soon as another one stands in the field.
const quay = ref('Quay 4, gate B')
const known = ref('')
const address = useSubmit(async () => {
  const sent = quay.value
  known.value = ''
  await answer(1200)
  known.value = sent
})
// The carrier answers the second time only.
let tries = 0
const ordered = ref(false)
const pickup = useSubmit(async () => {
  ordered.value = false
  await answer()
  if (tries++ % 2 === 0) throw new TypeError('Failed to fetch')
  ordered.value = true
})

// The same three by hand, to look at one moment as long as one likes; a press goes through all of them.
type Phase = 'rest' | 'runs' | 'done'
const phases: { value: Phase; label: string }[] = [{ value: 'rest', label: 'At rest' }, { value: 'runs', label: 'It runs' }, { value: 'done', label: 'It went through' }]
const phase = ref<Phase>('rest')
let step: ReturnType<typeof setTimeout> | undefined
function run() {
  clearTimeout(step)
  phase.value = 'runs'
  step = setTimeout(() => { phase.value = 'done'; step = setTimeout(() => { phase.value = 'rest' }, 1500) }, 1400)
}
onBeforeUnmount(() => clearTimeout(step))
/** Chosen by hand it stays. */
const chosen = computed({ get: () => phase.value, set: (value: Phase) => { clearTimeout(step); phase.value = value } })

const text = ref<string[]>(['Bold'])
const mine = ref(true)
function toggle(name: string) {
  text.value = text.value.includes(name) ? text.value.filter((each) => each !== name) : [...text.value, name]
}
const tools = [{ name: 'Bold', icon: 'letter-b', keys: 'mod+b' }, { name: 'Italic', icon: 'italic', keys: 'mod+i' }, { name: 'List', icon: 'list', keys: 'mod+shift+l' }] as const
useShortcuts('Text', [...tools.map(({ name, keys }) => ({ label: name, keys, run: () => toggle(name) })), { label: 'Only mine', keys: 'm' as const, run: () => { mine.value = !mine.value } }], { scope: () => document.body })

const stock = ['Fender, navy', 'Fender, white', 'Fender rope, 8 mm', 'Mooring line, 14 mm', 'Boat hook, 2 m']
const words = ref('Fender')
const found = ref('')
function find() {
  const hits = stock.filter((name) => name.toLowerCase().includes(words.value.trim().toLowerCase()))
  found.value = hits.length === 0 ? `No article for "${words.value}"` : hits.join('; ')
}
watch(words, () => { found.value = '' })

const delivery = ref('')
</script>

<template>
  <section>
    <h2>One main action, the others quieter</h2>
    <div class="row">
      <Button variant="primary" data-action="sendInvoice" @click="invoice = 'Invoice 2026-0199 has gone out to Bo Li Keramik.'"><template #icon><Icon name="send" /></template>Send invoice</Button>
      <Button data-action="saveDraft" @click="invoice = 'Invoice 2026-0199 is kept as a draft.'">Save draft</Button>
      <Button variant="ghost" @click="invoice = 'Invoice 2026-0199 stays as it was.'">Cancel</Button>
    </div>
    <p class="muted under" role="status">{{ invoice }}</p>
  </section>
  <section>
    <h2>A bill to approve</h2>
    <Card class="bill">
      <template #header><h3>Bill 88214, Weserpapier GmbH</h3></template>
      <template #actions>
        <Button variant="ghost" label="Tell me when it is paid" :aria-pressed="watching" @click="watching = !watching"><template #icon><Icon name="bell" /></template></Button>
      </template>
      <p :id="total" class="amount">€2,214.36</p>
      <p class="muted" role="status">{{ state }}</p>
      <dl class="lines"><div v-for="[what, amount] in lines" :key="what"><dt>{{ what }}</dt><dd>{{ amount }}</dd></div></dl>
      <template #footer>
        <div v-if="!decided" class="foot">
          <Button variant="primary" data-action="approveBill" :aria-describedby="total" :loading="deciding" @click="approve">Approve</Button>
          <Button data-action="askSupplier" :disabled="deciding" @click="state = 'Weserpapier has been asked for the delivery note.'"><template #icon><Icon name="message-square" /></template>Ask the supplier</Button>
          <Button variant="danger-quiet" class="far" data-action="rejectBill" :disabled="deciding" @click="settle(true, 'Rejected. Weserpapier has been told.')">Reject</Button>
        </div>
        <div v-else class="foot"><Button data-action="reopenBill" @click="settle(false, open)"><template #icon><Icon name="undo-2" /></template>Take it back</Button></div>
      </template>
    </Card>
  </section>
  <section>
    <h2>Deleting: quiet on the page, loud where it is confirmed</h2>
    <div class="row">
      <Button v-if="!gone" variant="danger-quiet" @click="asking = true"><template #icon><Icon name="trash" /></template>Delete customer</Button>
      <Button v-else variant="ghost" @click="gone = false">Show the example again</Button>
      <span class="muted" role="status">{{ gone ? 'Lindqvist Boats is deleted.' : 'Lindqvist Boats, 14 orders' }}</span>
    </div>
    <Dialog v-model="asking" title="Delete Lindqvist Boats?">
      <p>Its 14 orders stay in the archive. The customer cannot be brought back.</p>
      <template #actions>
        <Button @click="asking = false">Keep it</Button>
        <Button variant="danger" data-action="deleteCustomer" @click="remove">Delete customer</Button>
      </template>
    </Dialog>
  </section>
  <section>
    <h2>A call that goes through, and one that fails</h2>
    <form class="row row--field" v-bind="address.form">
      <Field label="Deliver to" :error="address.errors['quay']"><Input v-model="quay" name="quay" required /></Field>
      <Button type="submit" variant="primary" data-action="updateAddress" :loading="address.busy.value" :done="address.done.value && known === quay">Save address</Button>
      <span class="muted beside" role="status">{{ known && known === quay ? 'The driver has it.' : '' }}</span>
    </form>
    <div class="row">
      <Button data-action="orderPickup" :loading="pickup.busy.value" :done="pickup.done.value" @click="pickup.submit"><template #icon><Icon name="truck" /></template>Order the pickup</Button>
      <span class="error" role="alert">{{ pickup.error.value }}</span>
      <span class="muted" role="status">{{ ordered ? 'The carrier comes today between 15:00 and 17:00.' : '' }}</span>
    </div>
  </section>
  <section>
    <h2>A call, moment by moment</h2>
    <SegmentedControl v-model="chosen" label="Moment of the call" :options="phases" />
    <div class="row under">
      <Button variant="primary" :loading="phase === 'runs'" :done="phase === 'done'" @click="run">Send invoice</Button>
      <Button :loading="phase === 'runs'" :done="phase === 'done'" @click="run"><template #icon><Icon name="download" /></template>Export</Button>
      <Button variant="ghost" label="Read again" :loading="phase === 'runs'" :done="phase === 'done'" @click="run"><template #icon><Icon name="refresh-cw" /></template></Button>
    </div>
  </section>
  <section>
    <h2>On and off, and the key that does the same</h2>
    <p class="note" :data-look="text.join(' ')">Meet the crane at gate B</p>
    <div class="row">
      <div class="tools" role="group" aria-label="Text">
        <Button v-for="{ name, icon, keys } in tools" :key="name" variant="ghost" size="sm" :label="name" :keys="keys" :aria-pressed="text.includes(name)" @click="toggle(name)"><template #icon><Icon :name="icon" /></template></Button>
      </div>
      <Button size="sm" keys="m" :aria-pressed="mine" @click="mine = !mine"><template #icon><Icon name="user" /></template>Only mine</Button>
      <span class="muted">{{ mine ? '3 of 14 jobs' : '14 jobs' }}</span>
    </div>
  </section>
  <section>
    <h2>Not now, and why</h2>
    <div class="row">
      <Button variant="primary" disabled reason="November is filed. Use a date from Dec 1, 2026." data-action="issueInvoice">Issue invoice</Button>
      <Button disabled reason="Only the person who wrote it can take it back."><template #icon><Icon name="undo-2" /></template>Take back</Button>
    </div>
  </section>
  <section>
    <h2>Three sizes, each as high as its field</h2>
    <form v-for="size in (['sm', 'md', 'lg'] as const)" :key="size" class="row row--one" @submit.prevent="find">
      <Input v-model="words" class="search" :size="size" :name="`search-${size}`" aria-label="Search articles" />
      <Button type="submit" :size="size" variant="primary"><template #icon><Icon name="search" /></template>Find</Button>
      <Button :size="size" label="Empty the field" :disabled="words === ''" @click="words = ''"><template #icon><Icon name="x" /></template></Button>
    </form>
    <p class="muted under" role="status">{{ found }}</p>
  </section>
  <section>
    <h2>A link in the same form, where the press leads to another page</h2>
    <div class="row">
      <Button to="/pages/ListPage"><template #icon><Icon name="chevron-left" /></template>All customers</Button>
      <Button href="https://ec.europa.eu/taxation_customs/vies/" variant="ghost" target="_blank" rel="noopener">Check the VAT number<template #trailing><Icon name="external-link" /></template></Button>
    </div>
  </section>
  <section>
    <h2>The full width of a narrow place, with a long name</h2>
    <div class="narrow">
      <Button block variant="primary" data-action="confirmDelivery" @click="delivery = 'Received at 09:14, 48 parts.'">Confirm delivery</Button>
      <Button block data-action="reportDamage" @click="delivery = 'Reported. The replacement comes on Jan 4, 2027.'">Report damaged goods and ask for a replacement delivery</Button>
      <p class="muted" role="status">{{ delivery }}</p>
    </div>
  </section>
</template>

<style scoped>
.bill { max-width: 34rem; }
.bill h3 { font-size: var(--ui-text-lg); }
.bill p { margin: 0; }
.amount { font-size: var(--ui-text-2xl); font-weight: var(--ui-weight-semibold); }
.lines { display: grid; gap: var(--ui-space-1); margin: var(--ui-space-4) 0 0; font-size: var(--ui-text-sm); }
.lines div { display: flex; justify-content: space-between; gap: var(--ui-space-4); }
.lines dd { margin: 0; }
.muted { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.row, .foot { display: flex; flex-wrap: wrap; gap: var(--ui-space-3); align-items: center; }
.row + .row { margin-block-start: var(--ui-space-3); }
/* On one line with the field, under the line of its label: a message under the field moves neither. */
.row--field { align-items: start; }
.row--field > button { margin-block-start: calc(var(--ui-text-sm) * var(--ui-leading) + var(--ui-space-1)); }
.row--field > .beside { align-self: end; }
/* A line that says nothing yet is there for a screen reader, and takes no place. */
.row > :is([role="status"], [role="alert"]):empty { position: absolute; }
.row--one { flex-wrap: nowrap; }
.search { flex: 0 1 14rem; min-width: 0; }
.beside { line-height: var(--ui-control-h); }
.error { flex: 1 1 14rem; color: var(--ui-danger); font-size: var(--ui-text-sm); }
.foot { width: 100%; }
.far { margin-inline-start: auto; }
.tools { display: flex; gap: var(--ui-space-1); }
.under { margin: var(--ui-space-3) 0 0; }
.note { margin: 0 0 var(--ui-space-3); }
.note[data-look~="Bold"] { font-weight: var(--ui-weight-semibold); }
.note[data-look~="Italic"] { font-style: italic; }
.note[data-look~="List"] { display: list-item; margin-inline-start: var(--ui-space-5); }
.narrow p { margin: 0; min-height: 1lh; }
.narrow { display: grid; gap: var(--ui-space-2); max-width: 18rem; }
/* A phone: the main action has a line of its own, the other two share the next one. */
@media (width < 30rem) {
  .foot > * { flex: auto; }
  .foot > :first-child:not(:only-child) { flex-basis: 100%; }
}
</style>
