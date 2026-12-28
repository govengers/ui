<script setup lang="ts">
import { computed, reactive, ref, useTemplateRef, watch } from 'vue'
import Button from '../Button/Button.vue'
import Checkbox from '../Checkbox/Checkbox.vue'
import Input from '../Input/Input.vue'
import MoneyInput from '../MoneyInput/MoneyInput.vue'
import NumberField from '../NumberField/NumberField.vue'
import Textarea from '../Textarea/Textarea.vue'
import { useRefusal } from './field'
import Field from './Field.vue'

const customer = reactive({ company: 'Seidel & Thoma Architekten', vat: 'DE27614', email: 'rechnung@seidel-thoma.example', order: '' })
const vatError = computed(() => {
  const vat = customer.vat.replace(/[\s.-]/g, '').toUpperCase()
  if (customer.vat.trim() === '' || /^DE\d{9}$/.test(vat)) return undefined
  if (/^DE\d*$/.test(vat)) return `A German VAT number has nine digits after DE. This one has ${vat.length - 2}.`
  if (vat.startsWith('DE')) return 'After DE come nine digits and nothing else.'
  return /^[A-Z]{2}[A-Z\d]{2,12}$/.test(vat) ? undefined : 'It begins with the two letters of the country, as in DE 276 145 903.'
})
// A rule of the page that holds the form back: the control has to know it, too.
const vat = useTemplateRef('vat')
useRefusal(() => vat.value?.input, () => vatError.value)
const saved = ref('')
watch(customer, () => (saved.value = ''))
const checked = 'NO 984 661 185 MVA'
const bill = reactive({ number: 'RE-2026-4471', vat: checked })
const twice = computed(() => (bill.number.trim() === 'RE-2026-4471' ? 'Fjordtakst Trelast sent a bill with this number on 12 November.' : undefined))
const settings = reactive({ company: 'Kranich Werkstatt', reply: 'buchhaltung@kranich.example', days: 14 as number | null })
const password = ref('')
const link = ref(false)
const taken = '104220'
const number = ref(taken)
const channels = ref<string[]>(['email'])
const delivery = ref('Gate 3 is closed until Friday, please use the yard entrance on Feldstrasse. The crane needs 4.20 m of clearance, so park the truck behind the scaffold.')
</script>

<template>
  <section>
    <h2>Billing details of a customer</h2>
    <form class="stack" @submit.prevent="saved = customer.company">
      <Field label="Company" required><Input v-model="customer.company" name="company" /></Field>
      <Field label="VAT number" hint="On their letterhead or their last invoice." :error="vatError" required><Input ref="vat" v-model="customer.vat" name="vat" /></Field>
      <Field label="Invoices go to" required><Input v-model="customer.email" type="email" name="email" /></Field>
      <Field label="Their order number" optional><Input v-model="customer.order" name="order" placeholder="PO-2026-118" /></Field>
      <div class="actions">
        <Button type="submit" variant="primary" data-action="saveBilling">Save billing details</Button>
        <span v-if="saved" role="status">Saved for {{ saved }}.</span>
      </div>
    </form>
  </section>

  <section>
    <h2>Sending a truck</h2>
    <div class="stack">
      <Field label="Note for the driver" hint="Printed on the delivery note.">
        <Textarea v-model="delivery" name="driverNote" :limit="140" :rows="3" />
      </Field>
    </div>
  </section>

  <section>
    <h2>Entering a bill of a supplier</h2>
    <div class="grid">
      <Field label="Bill number" :warning="twice"><Input v-model="bill.number" name="billNumber" /></Field>
      <Field label="VAT number of the supplier" :success="bill.vat === checked ? 'Confirmed by the register today at 09:12.' : undefined"><Input v-model="bill.vat" name="supplierVat" /></Field>
    </div>
  </section>

  <section>
    <h2>Settings of a company</h2>
    <div class="rows">
      <Field label="Company" hint="As it stands on your invoices." row required><Input v-model="settings.company" name="companyName" /></Field>
      <Field label="Replies go to" hint="Customers who answer an invoice reach this address." row required><Input v-model="settings.reply" type="email" name="replyTo" /></Field>
      <Field label="Days to pay" hint="Printed on new invoices. The ones already sent stay as they are." row><NumberField v-model="settings.days" name="daysToPay" :min="0" :max="90" unit="days" /></Field>
    </div>
  </section>

  <section>
    <h2>Being told about late deliveries</h2>
    <Field label="Tell me by" group required hint="You can change this later in your profile." :error="channels.length === 0 ? 'Choose at least one.' : undefined">
      <Checkbox v-model="channels" value="email" label="Email, once a day" name="channels" />
      <Checkbox v-model="channels" value="sms" label="Text message, at once" name="channels" />
    </Field>
  </section>

  <section>
    <h2>Signing in</h2>
    <div class="stack">
      <Field label="Password" required>
        <Input v-model="password" type="password" name="password" autocomplete="current-password" />
        <template #aside><button type="button" class="link" @click="link = true">Forgot password?</button></template>
      </Field>
      <p class="said" role="status">{{ link ? 'We sent a link to buchhaltung@kranich.example. It works for 30 minutes.' : '' }}</p>
    </div>
  </section>

  <section>
    <h2>Opening a customer account</h2>
    <div class="grid">
      <Field label="Customer number" :error="number === taken ? 'already exists' : undefined" hint="Six digits."><Input v-model="number" name="customerNumber" inputmode="numeric" pattern="\d{6}" title="A customer number has six digits." /></Field>
      <Field label="Created by" hint="On 4 November, with the first order."><Input model-value="Ines Halvorsen" name="createdBy" readonly /></Field>
      <Field label="Credit limit" hint="Set by accounting."><MoneyInput :model-value="1250000" name="creditLimit" disabled /></Field>
    </div>
  </section>
</template>

<style scoped>
.stack { display: flex; flex-direction: column; gap: var(--ui-space-4); max-width: 28rem; }
.rows { display: grid; gap: var(--ui-space-5); max-width: 48rem; }
.actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(14rem, 100%), 1fr)); gap: var(--ui-space-5); align-items: start; max-width: 48rem; }
.said { color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
/* It is there before it has a word, so that it is read out; until then it takes no room. */
.said:empty { margin-block-start: calc(-1 * var(--ui-space-4)); }
.link { padding: 0; background: none; border: 0; color: var(--ui-link); font: inherit; text-decoration: underline 1px; text-underline-offset: 0.15em; }
</style>
