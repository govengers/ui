<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import DetailForm from './DetailForm.vue'
import FormRow from './FormRow.vue'
import FormSection from './FormSection.vue'
import Button from '../../Button/Button.vue'
import Dialog from '../../Dialog/Dialog.vue'
import Field from '../../Field/Field.vue'
import Input from '../../Input/Input.vue'
import Select from '../../Select/Select.vue'
import Textarea from '../../Textarea/Textarea.vue'
import { countryOptions, formatCountry, formatDate } from '../../format'
import { useLiveForm } from '../LiveForm/liveForm'
import { useSubmit } from '../../submit'
import { useLiveConnection } from '@/api/vue'
import { calls, live, type Customer, type UpdateCustomer } from '@/fake/api'
import { engine } from '@/fake/live'

const { locale } = useI18n()
const countries = ['AT', 'CH', 'DE', 'ES', 'FR', 'GB', 'IT', 'NL', 'SE']

/** Nothing here asks before leaving: the page changes the records by itself (the DetailPage demo asks). `act`: what somebody did to the record once it was there. */
function edit(id: string, pick: (customer: Customer) => UpdateCustomer, act?: (fields: UpdateCustomer) => void) {
  const form = useLiveForm({ target: live['customers.item'], params: { id }, call: calls.updateCustomer, pick, by: () => 'Mirela Popescu', leaveGuard: false })
  let there = false
  watch(form.item, (item) => {
    if (!item || there) return
    there = true
    act?.(form.fields)
  }, { immediate: true })
  return form
}

const address = edit('cus-004', ({ name, street, postalCode, city, country }) => ({ name, street, postalCode, city, country }), (fields) => (fields.street = 'Neubaugasse 64, 2. Hof'))

const refused = edit('cus-007', ({ name, contact, email }) => ({ name, contact, email }), (fields) => {
  Object.assign(fields, { name: '', email: 'bestellung@' })
  setTimeout(() => {
    // As after a press on Save, but the focus stays with whoever is somewhere else on the page.
    const part = document.querySelector<HTMLElement>('.refused')
    if (part) part.inert = true
    part?.querySelector('form')?.checkValidity()
    setTimeout(() => { if (part) part.inert = false }, 100)
  }, 100)
})

const both = edit('cus-010', ({ contact, country }) => ({ contact, country }), (fields) => {
  fields.country = 'AT'
  setTimeout(() => engine.store.update('customers', 'cus-010', { country: 'DE' }), 300)
})

const whole = edit('cus-005', ({ name, contact, email, street, postalCode, city, country, note }) => ({ name, contact, email, street, postalCode, city, country, note }))
const since = computed(() => (whole.item.value ? `Customer since ${formatDate(whole.item.value.createdAt, locale.value)}` : undefined))

/** What it is called on the server, not what stands in the field. */
const called = computed(() => whole.item.value?.name)
const connection = useLiveConnection()
const asking = ref(false)
const deleted = ref<string>()
const remove = useSubmit(async () => {
  const name = called.value
  await connection.value.call(calls.deleteCustomer, { id: 'cus-005' }, undefined)
  asking.value = false
  deleted.value = name
})

const slow = { ...edit('cus-002', ({ name, email }) => ({ name, email })), loading: computed(() => true), item: shallowRef(undefined) }
const missing = edit('cus-missing', ({ name }) => ({ name }))
</script>

<template>
  <section class="narrow">
    <h2>A customer has moved</h2>
    <DetailForm :form="address" title="Delivery address" action="updateCustomer">
      <template #default="{ fields, errors }">
        <Field label="Name" :error="errors['name']" required><Input v-model="fields.name" name="name" autocomplete="organization" /></Field>
        <Field label="Street" :error="errors['street']"><Input v-model="fields.street" name="street" autocomplete="street-address" /></Field>
        <FormRow split="7rem 1fr">
          <Field label="Postal code" :error="errors['postalCode']"><Input v-model="fields.postalCode" name="postalCode" autocomplete="postal-code" /></Field>
          <Field label="Town" :error="errors['city']"><Input v-model="fields.city" name="city" autocomplete="address-level2" /></Field>
        </FormRow>
        <Field label="Country" :error="errors['country']" required><Select v-model="fields.country" name="country" autocomplete="country" :options="countryOptions(countries, locale, fields.country)" /></Field>
      </template>
    </DetailForm>
  </section>

  <section class="narrow refused">
    <h2>Two fields are wrong</h2>
    <DetailForm :form="refused" title="Contact" action="updateCustomer" :sticky="false">
      <template #default="{ fields, errors }">
        <Field label="Name" :error="errors['name']" required><Input v-model="fields.name" name="name" autocomplete="organization" /></Field>
        <Field label="Contact person" :error="errors['contact']"><Input v-model="fields.contact" name="contact" autocomplete="name" /></Field>
        <Field label="Email for orders" :error="errors['email']" required><Input v-model="fields.email" type="email" name="email" autocomplete="email" /></Field>
      </template>
    </DetailForm>
  </section>

  <section class="narrow">
    <h2>A colleague has changed the same field</h2>
    <DetailForm :form="both" title="Contact" action="updateCustomer" :sticky="false" :show="{ country: (code: string) => formatCountry(code, locale) }">
      <template #default="{ fields, errors }">
        <Field label="Contact person" :error="errors['contact']"><Input v-model="fields.contact" name="contact" autocomplete="name" /></Field>
        <Field label="Country" :error="errors['country']" required><Select v-model="fields.country" name="country" autocomplete="country" :options="countryOptions(countries, locale, fields.country)" /></Field>
      </template>
    </DetailForm>
  </section>

  <section class="wide">
    <h2>A longer form in parts</h2>
    <p v-if="deleted" role="status">{{ deleted }} is deleted, with its orders.</p>
    <DetailForm v-else :form="whole" :title="called ?? 'Customer'" :description="since" action="updateCustomer">
      <template #default="{ fields, errors }">
        <FormSection title="Contact" description="Who we call when an order cannot leave.">
          <Field label="Name" :error="errors['name']" required><Input v-model="fields.name" name="name" autocomplete="organization" /></Field>
          <Field label="Contact person" :error="errors['contact']"><Input v-model="fields.contact" name="contact" autocomplete="name" /></Field>
          <Field label="Email for orders" :error="errors['email']" required><Input v-model="fields.email" type="email" name="email" autocomplete="email" /></Field>
        </FormSection>
        <FormSection title="Delivery address" description="Printed on every parcel.">
          <Field label="Street" :error="errors['street']"><Input v-model="fields.street" name="street" autocomplete="street-address" /></Field>
          <FormRow split="7rem 1fr">
            <Field label="Postal code" :error="errors['postalCode']"><Input v-model="fields.postalCode" name="postalCode" autocomplete="postal-code" /></Field>
            <Field label="Town" :error="errors['city']"><Input v-model="fields.city" name="city" autocomplete="address-level2" /></Field>
          </FormRow>
          <Field label="Country" :error="errors['country']" required><Select v-model="fields.country" name="country" autocomplete="country" :options="countryOptions(countries, locale, fields.country)" /></Field>
        </FormSection>
        <FormSection title="Note" description="Only the team reads it.">
          <Field label="Note for the team" hide-label :error="errors['note']"><Textarea v-model="fields.note" name="note" :rows="3" :limit="200" placeholder="What the team should know" /></Field>
        </FormSection>
      </template>
      <template #danger><Button variant="danger-quiet" @click="asking = true">Delete</Button></template>
    </DetailForm>
    <Dialog v-model="asking" variant="danger" size="sm" :title="`Delete ${called}?`" description="Their orders go with them. This cannot be undone." :busy="remove.busy.value" :error="remove.error.value">
      <template #actions="{ close }">
        <Button @click="close">Cancel</Button>
        <Button variant="danger" data-action="deleteCustomer" :loading="remove.busy.value" @click="remove.submit">Delete customer</Button>
      </template>
    </Dialog>
  </section>

  <section class="narrow">
    <h2>Still loading</h2>
    <DetailForm :form="slow" title="Contact" action="updateCustomer" :rows="2" />
  </section>

  <section class="narrow">
    <h2>Deleted in the meantime</h2>
    <DetailForm :form="missing" title="Contact" action="updateCustomer" />
  </section>
</template>

<style scoped>
.narrow { max-width: 34rem; }
.wide { max-width: 56rem; }
</style>
