<script setup lang="ts">
import { computed, ref } from 'vue'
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
import { useSubmit } from '../submit'

const { t, locale } = useI18n()
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

const stored = ref({ name: 'Lindqvist Boats', street: 'Am Kai 4', city: '28217 Bremen', contact: 'Bo Lindqvist', email: 'bo@lindqvist.example', phone: '+49 421 555 0148', days: 30 as number | null })
/** Somebody has begun: the terms are not what is kept. */
const draft = ref({ ...stored.value, days: 45 as number | null })
const changed = computed(() => JSON.stringify(draft.value) !== JSON.stringify(stored.value))
const { form, busy, submit, errors, clear } = useSubmit(async () => {
  if (!changed.value) return
  await wait(900)
  if ((draft.value.days ?? 0) > 60) throw Object.assign(new Error('the request is not valid'), { status: 400, fields: { days: 'At most 60 days, more only with an approval.' } })
  stored.value = { ...draft.value }
})
const state = computed(() => busy.value ? 'saving' as const : Object.keys(errors).length > 0 ? 'error' as const : changed.value ? 'dirty' as const : 'clean' as const)
function discard(): void {
  draft.value = { ...stored.value }
  clear()
}
const element = ref<HTMLElement | null>(null)
useShortcuts('Customer', () => [{ keys: 'mod+s', label: t('ui.save'), run: () => void submit(), inFields: true }], { scope: element })

const invoice = computed(() => [
  { key: 'supplier', label: 'Supplier', value: 'Nordkai Shipping' },
  { key: 'job', label: 'For', value: 'Three pallets, Szczecin to Bremen' },
  { key: 'due', label: 'Due', value: formatDate('2027-01-14', locale.value) },
  { key: 'amount', label: 'Amount', value: formatCurrency(1148.35, locale.value, 'EUR') },
])

const panel = ref(false)
const place = ref({ street: 'Hafenstraße 12', city: '24103 Kiel', gate: 'Gate 2, ring twice', hours: '7:00 to 15:30', contact: 'Lotte Vermeer', phone: '+49 431 555 0112' })
const before = ref({ ...place.value })
const moved = computed(() => JSON.stringify(place.value) !== JSON.stringify(before.value))
const words = { street: 'Street', city: 'City', gate: 'Gate', hours: 'Open', contact: 'Who opens', phone: 'Phone' } as const
function keep(): void {
  before.value = { ...place.value }
  panel.value = false
}
const states = ['dirty', 'saving', 'error', 'clean'] as const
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
            <Button v-if="changed" :disabled="busy" @click="discard">Discard</Button>
            <Button :variant="changed ? 'primary' : 'secondary'" type="submit" keys="mod+s" data-action="updateCustomer" :loading="busy">Save</Button>
          </ActionBar>
        </form>
      </Page>
    </div>
  </section>

  <section>
    <h2>An invoice to decide, Reject far from Approve</h2>
    <Card title="Invoice 8841">
      <DescriptionList :items="invoice" />
      <ActionBar :sticky="false">
        <template #danger><Button variant="danger-quiet" data-action="rejectInvoice">Reject</Button></template>
        <Button data-action="returnInvoice">Ask back</Button>
        <Button variant="primary" data-action="approveInvoice">Approve</Button>
      </ActionBar>
    </Card>
  </section>

  <section>
    <h2>What it says: changed, on its way, refused, nothing to save</h2>
    <div class="states">
      <ActionBar v-for="each in states" :key="each" :sticky="false" :state="each">
        <Button v-if="each !== 'clean'" :disabled="each === 'saving'">Discard</Button>
        <Button :variant="each === 'clean' ? 'secondary' : 'primary'" data-action="updateCustomer" :loading="each === 'saving'">Save</Button>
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
      <template #lead>3 of 12 places counted</template>
      <Button variant="primary" data-action="continueCount">Next place</Button>
    </ActionBar>
  </section>
</template>

<style scoped>
.frame { height: 30rem; overflow: auto; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-bg); }
.form { display: grid; gap: var(--ui-space-4); }
.fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(15rem, 100%), 1fr)); gap: var(--ui-space-4); }
.states { display: grid; gap: var(--ui-space-2); }
</style>
