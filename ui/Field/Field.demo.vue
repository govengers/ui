<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import Button from '../Button/Button.vue'
import Checkbox from '../Checkbox/Checkbox.vue'
import Input from '../Input/Input.vue'
import Textarea from '../Textarea/Textarea.vue'
import Field from './Field.vue'

const customer = reactive({ company: 'Seidel & Thoma Architekten', vat: 'DE27614', email: 'rechnung@seidel-thoma.example', order: '' })
const vatError = computed(() => {
  const digits = customer.vat.replace(/\D/g, '').length
  return /^DE/i.test(customer.vat) && digits !== 9 ? `A German VAT number has nine digits after DE. This one has ${digits}.` : undefined
})
const saved = ref('')
const password = ref('')
const channels = ref<string[]>(['email'])
const delivery = ref('Gate 3 is closed until Friday, please use the yard entrance on Feldstrasse. The crane needs 4.20 m of clearance, so park the truck behind the scaffold.')
</script>

<template>
  <section>
    <h2>Billing details of a customer</h2>
    <form class="stack" @submit.prevent="vatError || (saved = customer.company)">
      <Field label="Company" required><Input v-model="customer.company" name="company" autocomplete="organization" /></Field>
      <Field label="VAT number" hint="On their letterhead or their last invoice." :error="vatError" required><Input v-model="customer.vat" name="vat" /></Field>
      <Field label="Invoices go to" required><Input v-model="customer.email" type="email" name="email" autocomplete="email" /></Field>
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
      <Field label="Created by" hint="Comes from the first order."><Input model-value="Ines Halvorsen, 04.11.2026" name="createdBy" readonly /></Field>
      <Field label="Credit limit" hint="Set by accounting."><Input model-value="12,500.00" name="creditLimit" disabled><template #suffix>EUR</template></Input></Field>
      <Field label="Search customers" hide-label><Input type="search" name="customers" placeholder="Search customers" /></Field>
    </div>
  </section>
</template>

<style scoped>
.stack { display: flex; flex-direction: column; gap: var(--ui-space-4); max-width: 28rem; }
.actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr)); gap: var(--ui-space-5); align-items: start; max-width: 44rem; }
</style>
