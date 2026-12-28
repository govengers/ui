<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import Button from '../Button/Button.vue'
import Checkbox from '../Checkbox/Checkbox.vue'
import Input from '../Input/Input.vue'
import MoneyInput from '../MoneyInput/MoneyInput.vue'
import NumberField from '../NumberField/NumberField.vue'
import Textarea from '../Textarea/Textarea.vue'
import Field from './Field.vue'

const customer = reactive({ company: 'Seidel & Thoma Architekten', vat: 'DE27614', email: 'rechnung@seidel-thoma.example', order: '' })
const vatError = computed(() => {
  const digits = customer.vat.replace(/\D/g, '').length
  return /^DE/i.test(customer.vat) && digits !== 9 ? `A German VAT number has nine digits after DE. This one has ${digits}.` : undefined
})
const saved = ref('')
const bill = reactive({ number: 'RE-2026-4471', vat: 'NO 984 661 185 MVA' })
const twice = computed(() => (bill.number.trim() === 'RE-2026-4471' ? 'Fjordtakst Trelast sent a bill with this number on 12 November.' : undefined))
const settings = reactive({ company: 'Kranich Werkstatt', reply: 'buchhaltung@kranich.example', days: 14 as number | null })
const password = ref('')
const channels = ref<string[]>(['email'])
const delivery = ref('Gate 3 is closed until Friday, please use the yard entrance on Feldstrasse. The crane needs 4.20 m of clearance, so park the truck behind the scaffold.')
</script>

<template>
  <section>
    <h2>Billing details of a customer</h2>
    <form class="stack" @submit.prevent="vatError || (saved = customer.company)">
      <Field label="Company" required><Input v-model="customer.company" name="company" /></Field>
      <Field label="VAT number" hint="On their letterhead or their last invoice." :error="vatError" required><Input v-model="customer.vat" name="vat" /></Field>
      <Field label="Invoices go to" required><Input v-model="customer.email" type="email" name="email" /></Field>
      <Field label="Their order number" optional><Input v-model="customer.order" name="order" placeholder="PO-2026-118" /></Field>
      <div class="actions">
        <Button type="submit" variant="primary" data-action="saveBilling">Save billing details</Button>
        <span v-if="saved" role="status">Saved for {{ saved }}.</span>
      </div>
    </form>
  </section>

  <section>
    <h2>A message with a limit</h2>
    <div class="stack">
      <Field label="Note for the driver" hint="Printed on the delivery note.">
        <Textarea v-model="delivery" name="driverNote" :limit="140" :rows="3" />
      </Field>
    </div>
  </section>

  <section>
    <h2>A warning, and a check that went well</h2>
    <div class="grid">
      <Field label="Bill number" :warning="twice"><Input v-model="bill.number" name="billNumber" /></Field>
      <Field label="VAT number of the supplier" success="Confirmed by the register today at 09:12."><Input v-model="bill.vat" name="supplierVat" /></Field>
    </div>
  </section>

  <section>
    <h2>Settings, one to a row</h2>
    <div class="rows">
      <Field label="Company" hint="As it stands on your invoices." row required><Input v-model="settings.company" name="companyName" /></Field>
      <Field label="Replies go to" hint="Customers who answer an invoice reach this address." row required><Input v-model="settings.reply" type="email" name="replyTo" /></Field>
      <Field label="Days to pay" hint="Printed on new invoices. The ones already sent stay as they are." row><NumberField v-model="settings.days" name="daysToPay" :min="0" :max="90" unit="days" /></Field>
    </div>
  </section>

  <section>
    <h2>One question with several answers</h2>
    <Field label="Tell me about late deliveries by" group required hint="You can change this later in your profile." :error="channels.length === 0 ? 'Choose at least one.' : undefined">
      <Checkbox v-model="channels" value="email" label="Email, once a day" name="channels" />
      <Checkbox v-model="channels" value="sms" label="Text message, at once" name="channels" />
    </Field>
  </section>

  <section>
    <h2>A link beside the label</h2>
    <div class="stack">
      <Field label="Password" required>
        <Input v-model="password" type="password" name="password" autocomplete="current-password" />
        <template #aside><a href="#forgot" @click.prevent>Forgot password?</a></template>
      </Field>
    </div>
  </section>

  <section>
    <h2>Refused, fixed and not available</h2>
    <div class="grid">
      <Field label="Customer number" error="already exists" hint="Six digits."><Input model-value="104220" name="customerNumber" /></Field>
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
</style>
