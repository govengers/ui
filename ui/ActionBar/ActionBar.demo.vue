<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import ActionBar from './ActionBar.vue'
import Button from '../Button/Button.vue'
import Card from '../Card/Card.vue'
import DescriptionList from '../DescriptionList/DescriptionList.vue'
import Field from '../Field/Field.vue'
import Input from '../Input/Input.vue'
import NumberField from '../NumberField/NumberField.vue'
import Page from '../Page/Page.vue'
import PageHeader from '../PageHeader/PageHeader.vue'
import Sheet from '../Sheet/Sheet.vue'
import { formatCurrency, formatDate } from '../format'
import { useShortcuts } from '../shortcuts'
import { useSteady } from '../steady'
import { useSubmit } from '../submit'

const { t, locale } = useI18n()
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

const stored = ref({ name: 'Lindqvist Boats', street: 'Am Kai 4', city: '28217 Bremen', contact: 'Bo Lindqvist', email: 'bo@lindqvist.example', phone: '+49 421 555 0148', days: 30 as number | null })
/** Somebody has begun: the terms are not what is kept. */
const draft = ref({ ...stored.value, days: 45 as number | null })
const changed = computed(() => JSON.stringify(draft.value) !== JSON.stringify(stored.value))
const { form, busy, errors, clear } = useSubmit(async () => {
  if (!changed.value) return
  // What is typed while it is on its way was not sent: it stays a change.
  const sent = { ...draft.value }
  await wait(900)
  if ((sent.days ?? 0) > 60) throw Object.assign(new Error('the request is not valid'), { status: 400, fields: { days: 'At most 60 days, more only with an approval.' } })
  stored.value = sent
})
/** What was discarded can be had back for eight seconds: so long the bar stays where it is, and says so. */
const discarded = ref<typeof stored.value>()
const dropped = computed(() => (Object.keys(stored.value) as (keyof typeof stored.value)[]).filter(field => discarded.value && discarded.value[field] !== stored.value[field]).length)
const state = computed(() => busy.value ? 'saving' as const : Object.keys(errors).length > 0 ? 'error' as const : changed.value || discarded.value ? 'dirty' as const : 'clean' as const)
let offer: ReturnType<typeof setTimeout> | undefined
function discard(): void {
  discarded.value = { ...draft.value }
  draft.value = { ...stored.value }
  clear()
  clearTimeout(offer)
  offer = setTimeout(() => { discarded.value = undefined }, 8000)
}
function takeBack(): void {
  draft.value = { ...discarded.value! }
  discarded.value = undefined
}
const element = ref<HTMLFormElement | null>(null)
// As a press on Save does it, with what the browser checks.
useShortcuts('Customer', () => [{ keys: 'mod+s', label: t('ui.save'), run: () => element.value?.requestSubmit(), inFields: true }], { scope: element })

// What waits for a decision, one after the other.
const invoices = [
  { number: '8841', supplier: 'Nordkai Shipping', job: 'Three pallets, Szczecin to Bremen', due: '2027-01-14', amount: 1148.35 },
  { number: '8843', supplier: 'Brandt Fittings', job: 'Shackles and cleats for hall 3', due: '2027-01-18', amount: 2306.9 },
  { number: '8846', supplier: 'Vermeer Paints', job: 'Varnish, twelve cans', due: '2027-01-21', amount: 418.6 },
]
const decided = ref<string[]>([])
const invoice = computed(() => invoices[decided.value.length])
const about = computed(() => !invoice.value ? [] : [
  { key: 'supplier', label: 'Supplier', value: invoice.value.supplier },
  { key: 'job', label: 'For', value: invoice.value.job },
  { key: 'due', label: 'Due', value: formatDate(invoice.value.due, locale.value) },
  { key: 'amount', label: 'Amount', value: formatCurrency(invoice.value.amount, locale.value, 'EUR') },
])
/** Which decision is on its way: until it is there, no second one, and none for the next invoice. */
const going = ref('')
async function decide(what: string): Promise<void> {
  if (going.value || !invoice.value) return
  going.value = what
  await wait(500)
  decided.value = [...decided.value, `${invoice.value.number} ${what}`]
  going.value = ''
}
function undo(): void { decided.value = decided.value.slice(0, -1) }
/** The same Buttons are about another invoice now: a second press is not meant for it. */
const steady = useSteady(() => invoice.value?.number)
/** Read out, as the invoice changes above the Buttons. */
const nextUp = computed(() => decided.value.length > 0 && invoice.value ? `Next is ${invoice.value.number}, ${invoice.value.supplier}, ${formatCurrency(invoice.value.amount, locale.value, 'EUR')}` : '')

const panel = ref(false)
const place = ref({ street: 'Hafenstraße 12', city: '24103 Kiel', gate: 'Gate 2, ring twice', hours: '7:00 to 15:30', contact: 'Lotte Vermeer', phone: '+49 431 555 0112' })
const before = ref({ ...place.value })
const moved = computed(() => JSON.stringify(place.value) !== JSON.stringify(before.value))
const words = { street: 'Street', city: 'City', gate: 'Gate', hours: 'Open', contact: 'Who opens', phone: 'Phone' } as const
function keep(): void {
  before.value = { ...place.value }
  panel.value = false
}
const states = reactive<{ state: 'dirty' | 'saving' | 'error' | 'clean' }[]>([{ state: 'dirty' }, { state: 'saving' }, { state: 'error' }, { state: 'clean' }])
/** Save with nothing to save says so. */
const nothing = ref(false)
async function save(row: (typeof states)[number]): Promise<void> {
  if (row.state === 'clean') {
    nothing.value = true
    return void setTimeout(() => { nothing.value = false }, 2000)
  }
  row.state = 'saving'
  await wait(900)
  row.state = 'clean'
}
const counted = ref(3)
</script>

<template>
  <section>
    <h2>A customer with something to save</h2>
    <div class="frame">
      <Page width="content">
        <PageHeader title="Lindqvist Boats" subtitle="Customer since 2019" />
        <form ref="element" class="form" v-bind="form">
          <Card title="Contact and terms">
            <div class="fields">
              <Field label="Contact"><Input v-model="draft.contact" name="contact" /></Field>
              <Field label="Days to pay" :error="errors['days']"><NumberField v-model="draft.days" name="days" :min="0" /></Field>
              <Field label="Email"><Input v-model="draft.email" name="email" type="email" /></Field>
              <Field label="Phone"><Input v-model="draft.phone" name="phone" type="tel" /></Field>
            </div>
          </Card>
          <Card title="Address">
            <div class="fields">
              <Field label="Name"><Input v-model="draft.name" name="name" required /></Field>
              <Field label="Street"><Input v-model="draft.street" name="street" /></Field>
              <Field label="City"><Input v-model="draft.city" name="city" /></Field>
            </div>
          </Card>
          <ActionBar :state="state">
            <template v-if="discarded && !changed" #lead>{{ t('ui.formDiscarded', { n: dropped }, dropped) }}</template>
            <Button v-if="changed" :disabled="busy" @click="discard">Discard</Button>
            <Button v-else-if="discarded" @click="takeBack">Undo discard</Button>
            <Button :variant="changed ? 'primary' : 'secondary'" type="submit" keys="mod+s" data-action="updateCustomer" :loading="busy">Save</Button>
          </ActionBar>
        </form>
      </Page>
    </div>
  </section>

  <section>
    <h2>An invoice to decide, Reject far from Approve</h2>
    <Card :title="invoice ? `Invoice ${invoice.number}` : 'All three are decided'">
      <DescriptionList v-if="invoice" :items="about" />
      <ul v-else class="decided"><li v-for="one in decided" :key="one">{{ one }}</li></ul>
      <p class="ui-visually-hidden" role="status">{{ nextUp }}</p>
      <ActionBar :sticky="false" v-bind="steady">
        <template v-if="invoice" #danger><Button variant="danger-quiet" data-action="rejectInvoice" :disabled="!!going" :loading="going === 'rejected'" @click="decide('rejected')">Reject</Button></template>
        <template #lead><span v-if="invoice && decided.length > 0" class="last">{{ decided.at(-1) }}<Button variant="ghost" size="sm" :disabled="!!going" @click="undo">Undo</Button></span></template>
        <template v-if="invoice">
          <Button data-action="returnInvoice" :disabled="!!going" :loading="going === 'sent back'" @click="decide('sent back')">Send back</Button>
          <Button variant="primary" data-action="approveInvoice" :disabled="!!going" :loading="going === 'approved'" @click="decide('approved')">Approve</Button>
        </template>
        <Button v-else @click="decided = []">Decide them again</Button>
      </ActionBar>
    </Card>
  </section>

  <section>
    <h2>What it says: changed, on its way, refused, nothing to save</h2>
    <div class="states">
      <ActionBar v-for="(row, at) in states" :key="at" :sticky="false" :state="row.state">
        <template v-if="row.state === 'error'" #lead>Not saved: the phone number has a letter in it.</template>
        <template v-else-if="row.state === 'clean' && nothing" #lead>{{ t('ui.formNothing') }}</template>
        <Button v-if="row.state !== 'clean'" :disabled="row.state === 'saving'" @click="row.state = 'clean'">Discard</Button>
        <Button :variant="row.state === 'clean' ? 'secondary' : 'primary'" data-action="updateCustomer" :loading="row.state === 'saving'" @click="save(row)">Save</Button>
      </ActionBar>
    </div>
  </section>

  <section>
    <h2>In a panel, on its lower edge</h2>
    <Button @click="panel = true">Change where it is delivered</Button>
    <Sheet v-model="panel" title="Where it is delivered">
      <form class="form" @submit.prevent="keep">
        <Field v-for="(label, key) in words" :key="key" :label="label"><Input v-model="place[key]" :name="`panel-${key}`" /></Field>
        <ActionBar :state="moved ? 'dirty' : 'clean'"><Button :variant="moved ? 'primary' : 'secondary'" type="submit" data-action="updateAddress">Save</Button></ActionBar>
      </form>
    </Sheet>
  </section>

  <section>
    <h2>Words of the page's own</h2>
    <ActionBar :sticky="false">
      <template #lead>{{ counted }} of 12 places counted</template>
      <Button variant="primary" data-action="continueCount" @click="counted = counted % 12 + 1">{{ counted < 12 ? 'Next place' : 'Count again' }}</Button>
    </ActionBar>
  </section>
</template>

<style scoped>
.frame { height: 30rem; overflow: auto; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-bg); }
.form { display: grid; gap: var(--ui-space-4); }
.fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(15rem, 100%), 1fr)); gap: var(--ui-space-4); }
.last { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 0 var(--ui-space-2); }
.decided { margin: 0; padding: 0; list-style: none; }
.states { display: grid; gap: var(--ui-space-2); }
</style>
