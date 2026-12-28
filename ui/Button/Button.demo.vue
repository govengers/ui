<script setup lang="ts">
import { nextTick, ref, useTemplateRef, watch } from 'vue'
import Button from './Button.vue'
import Card from '../Card/Card.vue'
import Dialog from '../Dialog/Dialog.vue'
import Field from '../Field/Field.vue'
import Icon from '../Icon/Icon.vue'
import Input from '../Input/Input.vue'
import { rememberFocus } from '../focus'
import { useShortcuts } from '../shortcuts'
import { useSubmit } from '../submit'

/** The server needs a moment. */
const answer = (ms = 900) => new Promise((resolve) => setTimeout(resolve, ms))

// The bill: one main action, the others quieter, the dangerous one apart. Once it is decided, there is
// nothing to press twice.
const lines = [['3.000 sheets Munken Pure, 120 g', '1.486,80'], ['4.000 envelopes C5', '331,01'], ['Freight', '43,00'], ['VAT 19 %', '353,55']]
const watching = ref(false)
const open = 'Delivered on 18.12.2026, due on 08.01.2027.'
const state = ref(open)
const decided = ref(false)
const { submit: approve, busy, done } = useSubmit(async () => {
  await answer()
  state.value = 'Approved. It is paid on 07.01.2027.'
})
/** The Buttons of the other state come: the focus goes to the first of them. */
async function settle(what: boolean, says = state.value) {
  const back = rememberFocus()
  state.value = says
  decided.value = what
  await nextTick()
  back()
}
watch(done, (shown) => { if (!shown && state.value !== open) void settle(true) })

// The delivery address: Enter in the field submits as well, and only once.
const quay = ref('Quay 4, gate B')
const saved = ref('')
const address = useSubmit(async () => {
  saved.value = ''
  await answer(1200)
  saved.value = 'The driver has it.'
})
// The carrier answers the second time only.
let tries = 0
const pickup = useSubmit(async () => {
  await answer()
  if (tries++ % 2 === 0) throw new TypeError('Failed to fetch')
})

const text = ref<string[]>(['Bold'])
const mine = ref(true)
function toggle(name: string) {
  text.value = text.value.includes(name) ? text.value.filter((each) => each !== name) : [...text.value, name]
}
const tools = [{ name: 'Bold', icon: 'letter-b', keys: 'mod+b' }, { name: 'Italic', icon: 'italic', keys: 'mod+i' }, { name: 'List', icon: 'list', keys: 'mod+shift+l' }] as const
useShortcuts('Text', [...tools.map(({ name, keys }) => ({ label: name, keys, run: () => toggle(name) })), { label: 'Only mine', keys: 'm' as const, run: () => { mine.value = !mine.value } }], { scope: useTemplateRef<HTMLElement>('toolbar') })

const asking = ref(false)
</script>

<template>
  <section>
    <h2>A bill to approve</h2>
    <Card class="bill">
      <template #header><h3>Bill 88214, Weserpapier GmbH</h3></template>
      <template #actions>
        <Button variant="ghost" label="Tell me when it is paid" :aria-pressed="watching" @click="watching = !watching"><template #icon><Icon name="bell" /></template></Button>
        <Button variant="ghost" label="Print"><template #icon><Icon name="printer" /></template></Button>
      </template>
      <p class="amount">2.214,36 €</p>
      <p class="muted" role="status">{{ state }}</p>
      <dl class="lines"><div v-for="[what, amount] in lines" :key="what"><dt>{{ what }}</dt><dd>{{ amount }}</dd></div></dl>
      <template #footer>
        <div v-if="!decided" class="foot">
          <Button variant="primary" data-action="approveBill" :loading="busy" :done="done" @click="approve">Approve</Button>
          <Button data-action="askSupplier" @click="state = 'Weserpapier has been asked for the delivery note.'"><template #icon><Icon name="message-square" /></template>Ask the supplier</Button>
          <Button variant="danger-quiet" class="far" data-action="rejectBill" @click="settle(true, 'Rejected. Weserpapier has been told.')">Reject</Button>
        </div>
        <div v-else class="foot"><Button data-action="reopenBill" @click="settle(false, open)"><template #icon><Icon name="undo-2" /></template>Take it back</Button></div>
      </template>
    </Card>
  </section>
  <section>
    <h2>One main action, the others quieter</h2>
    <div class="row">
      <Button variant="primary" data-action="sendInvoice"><template #icon><Icon name="send" /></template>Send invoice</Button>
      <Button data-action="saveDraft">Save draft</Button>
      <Button variant="ghost">Cancel</Button>
    </div>
  </section>
  <section>
    <h2>Deleting: quiet on the page, loud where it is confirmed</h2>
    <Button variant="danger-quiet" @click="asking = true"><template #icon><Icon name="trash" /></template>Delete customer</Button>
    <Dialog v-model="asking" title="Delete Lindqvist Boats?">
      <p>Its 14 orders stay in the archive.</p>
      <template #footer>
        <Button @click="asking = false">Keep</Button>
        <Button variant="danger" data-action="deleteCustomer" @click="asking = false">Delete customer</Button>
      </template>
    </Dialog>
  </section>
  <section>
    <h2>While it works, when it went through, and when it failed</h2>
    <form class="row row--end" v-bind="address.form">
      <Field label="Deliver to" :error="address.errors['quay']"><Input v-model="quay" name="quay" required /></Field>
      <Button type="submit" variant="primary" data-action="updateAddress" :loading="address.busy.value" :done="address.done.value">Save address</Button>
      <span class="muted beside" role="status">{{ saved }}</span>
    </form>
    <div class="row">
      <Button data-action="orderPickup" :loading="pickup.busy.value" :done="pickup.done.value" @click="pickup.submit"><template #icon><Icon name="truck" /></template>Order the pickup</Button>
      <span class="error" role="alert">{{ pickup.error.value }}</span>
    </div>
    <div class="row">
      <Button variant="primary" loading>Send invoice</Button>
      <Button loading><template #icon><Icon name="download" /></template>Export</Button>
      <Button variant="ghost" label="Read again" loading><template #icon><Icon name="refresh-cw" /></template></Button>
    </div>
    <div class="row">
      <Button variant="primary" done>Send invoice</Button>
      <Button done><template #icon><Icon name="download" /></template>Export</Button>
      <Button variant="ghost" label="Read again" done><template #icon><Icon name="refresh-cw" /></template></Button>
    </div>
  </section>
  <section>
    <h2>On and off, and the key that does the same</h2>
    <div ref="toolbar" class="row">
      <div class="tools" role="group" aria-label="Text">
        <Button v-for="{ name, icon, keys } in tools" :key="name" variant="ghost" size="sm" :label="name" :keys="keys" :aria-pressed="text.includes(name)" @click="toggle(name)"><template #icon><Icon :name="icon" /></template></Button>
      </div>
      <Button size="sm" keys="m" :aria-pressed="mine" @click="mine = !mine"><template #icon><Icon name="user" /></template>Only mine</Button>
    </div>
  </section>
  <section>
    <h2>Not now, and why</h2>
    <div class="row">
      <Button variant="primary" disabled reason="November is filed. Use a date from 01.12.2026." data-action="issueInvoice">Issue invoice</Button>
      <Button disabled reason="Only the person who wrote it can take it back."><template #icon><Icon name="undo-2" /></template>Take back</Button>
      <Button disabled>Print labels</Button>
    </div>
  </section>
  <section>
    <h2>Three sizes, each as high as its field</h2>
    <div v-for="size in (['sm', 'md', 'lg'] as const)" :key="size" class="row row--one">
      <Input class="search" :size="size" model-value="Fender, navy" :name="`search-${size}`" aria-label="Search articles" />
      <Button :size="size" variant="primary"><template #icon><Icon name="search" /></template>Find</Button>
      <Button :size="size" label="More filters"><template #icon><Icon name="sliders-horizontal" /></template></Button>
    </div>
  </section>
  <section>
    <h2>A link in the same form, where the press leads to another page</h2>
    <div class="row">
      <Button :to="{ query: {} }"><template #icon><Icon name="chevron-left" /></template>All orders</Button>
      <Button href="https://github.com/govengers/ui" variant="ghost" target="_blank" rel="noopener">Terms of carriage<template #trailing><Icon name="external-link" /></template></Button>
    </div>
  </section>
  <section>
    <h2>The full width of a narrow place, with a long name</h2>
    <div class="narrow">
      <Button block variant="primary" data-action="confirmDelivery">Confirm delivery</Button>
      <Button block>Report damaged goods and ask for a replacement delivery</Button>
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
.row--end { align-items: end; }
.row--one { flex-wrap: nowrap; }
.search { flex: 0 1 14rem; min-width: 0; }
.beside { line-height: var(--ui-control-h); }
.error { flex: 1 1 14rem; color: var(--ui-danger); font-size: var(--ui-text-sm); }
.foot { width: 100%; }
.far { margin-inline-start: auto; }
.tools { display: flex; gap: var(--ui-space-1); }
.narrow { display: grid; gap: var(--ui-space-2); max-width: 18rem; }
/* A phone: the main action has a line of its own, the other two share the next one. */
@media (width < 30rem) {
  .foot > * { flex: auto; }
  .foot > :first-child:not(:only-child) { flex-basis: 100%; }
}
</style>
