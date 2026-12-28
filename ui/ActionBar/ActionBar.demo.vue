<script setup lang="ts">
import { computed, ref } from 'vue'
import ActionBar from './ActionBar.vue'
import Button from '../Button/Button.vue'
import Card from '../Card/Card.vue'
import Field from '../Field/Field.vue'
import Input from '../Input/Input.vue'
import Page from '../Page/Page.vue'
import PageHeader from '../PageHeader/PageHeader.vue'
import Sheet from '../Sheet/Sheet.vue'
import Textarea from '../Textarea/Textarea.vue'

const stored = ref({ name: 'Lindqvist Boats', street: 'Quay 4', city: '28217 Bremen', contact: 'Bo Lindqvist', email: 'bo@lindqvist.example', terms: '30' })
const draft = ref({ ...stored.value })
const saving = ref(false)
const refused = ref(false)
const changed = computed(() => JSON.stringify(draft.value) !== JSON.stringify(stored.value))
const state = computed(() => saving.value ? 'saving' as const : refused.value && changed.value ? 'error' as const : changed.value ? 'dirty' as const : 'clean' as const)
/** 90 days are refused, everything else is kept. */
function save(): void {
  if (!changed.value) return
  saving.value = true
  refused.value = false
  setTimeout(() => {
    saving.value = false
    refused.value = draft.value.terms === '90'
    if (!refused.value) stored.value = { ...draft.value }
  }, 900)
}
function discard(): void {
  draft.value = { ...stored.value }
  refused.value = false
}

const panel = ref(false)
const notes = ref('')
const labels = { name: 'Name', street: 'Street', city: 'City', contact: 'Contact', email: 'Email', terms: 'Days to pay' }
const states = ['dirty', 'saving', 'error', 'clean'] as const
</script>

<template>
  <section>
    <h2>A customer: change something, and the bar comes until it is saved</h2>
    <div class="frame">
      <Page width="content">
        <PageHeader title="Lindqvist Boats" subtitle="Customer since 2019" />
        <form class="form" @submit.prevent="save">
          <Card title="Address">
            <div class="fields">
              <Field label="Name"><Input v-model="draft.name" name="name" /></Field>
              <Field label="Street"><Input v-model="draft.street" name="street" /></Field>
              <Field label="City"><Input v-model="draft.city" name="city" /></Field>
            </div>
          </Card>
          <Card title="Contact and terms">
            <div class="fields">
              <Field label="Contact"><Input v-model="draft.contact" name="contact" /></Field>
              <Field label="Email"><Input v-model="draft.email" name="email" type="email" /></Field>
              <Field label="Days to pay" :error="refused ? 'At most 60 days without an approval.' : undefined"><Input v-model="draft.terms" name="terms" inputmode="numeric" /></Field>
            </div>
          </Card>
          <ActionBar :state="state">
            <Button v-if="changed" :disabled="saving" @click="discard">Discard</Button>
            <Button :variant="changed ? 'primary' : 'secondary'" type="submit" data-action="updateCustomer" :loading="saving">Save</Button>
          </ActionBar>
        </form>
      </Page>
    </div>
  </section>
  <section>
    <h2>Where a form stands: changed, on its way, refused, untouched</h2>
    <div class="states">
      <ActionBar v-for="each in states" :key="each" :sticky="false" :state="each">
        <Button v-if="each !== 'clean'" :disabled="each === 'saving'">Discard</Button>
        <Button :variant="each === 'clean' ? 'secondary' : 'primary'" type="submit" data-action="updateCustomer" :loading="each === 'saving'">Save</Button>
      </ActionBar>
    </div>
  </section>
  <section>
    <h2>A decision, with the dangerous one far from the others</h2>
    <ActionBar :sticky="false">
      <template #danger><Button variant="danger" data-action="rejectInvoice">Reject</Button></template>
      <Button data-action="returnInvoice">Ask back</Button>
      <Button variant="primary" data-action="approveInvoice">Approve</Button>
    </ActionBar>
  </section>
  <section>
    <h2>In a panel: on its lower edge</h2>
    <Button @click="panel = true">Edit the address</Button>
    <Sheet v-model="panel" title="Address">
      <form class="form" @submit.prevent="save">
        <Field v-for="(label, key) in labels" :key="key" :label="label"><Input v-model="draft[key]" :name="`panel-${key}`" /></Field>
        <Field label="Notes"><Textarea v-model="notes" name="notes" :rows="12" /></Field>
        <ActionBar :state="changed ? 'dirty' : 'clean'"><Button :variant="changed ? 'primary' : 'secondary'" type="submit" data-action="updateAddress">Save</Button></ActionBar>
      </form>
    </Sheet>
  </section>
  <section>
    <h2>Words of the page's own</h2>
    <ActionBar :sticky="false">
      <template #lead>3 of 12 positions checked</template>
      <Button variant="primary" data-action="continueCount">Next position</Button>
    </ActionBar>
  </section>
</template>

<style scoped>
.frame { height: 32rem; overflow: auto; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-bg); }
.form { display: grid; gap: var(--ui-space-4); }
.fields { display: grid; gap: var(--ui-space-4); }
.states { display: grid; gap: var(--ui-space-2); }
</style>
