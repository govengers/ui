<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { formatAmount } from '../amount'
import Button from '../Button/Button.vue'
import Field from '../Field/Field.vue'
import MoneyInput from './MoneyInput.vue'

// A payment of 3,000.00 that settles two invoices and part of a third.
const received = 300000
const invoices = reactive([
  { number: '2026-0183', open: 142800, paid: 142800 as number | null },
  { number: '2026-0189', open: 43430, paid: 43430 as number | null },
  { number: '2026-0191', open: 166600, paid: null as number | null },
])
const left = computed(() => received - invoices.reduce((sum, { paid }) => sum + (paid ?? 0), 0))
const money = (cents: number): string => formatAmount(cents, 'en')

const petrol = ref<number | null>(8925)
const refund = ref<number | null>(-4760)
const screw = ref<number | null>(125)
const yen = ref<number | null>(128000)
const limit = ref<number | null>(250000)
</script>

<template>
  <section>
    <h2>One payment for three invoices</h2>
    <form class="payment" @submit.prevent>
      <div v-for="invoice in invoices" :key="invoice.number" class="line">
        <div class="invoice"><strong>{{ invoice.number }}</strong><span>{{ money(invoice.open) }} open</span></div>
        <Field :label="`Paid on ${invoice.number}`" hide-label><MoneyInput v-model="invoice.paid" :name="`paid-${invoice.number}`" :min="0" :max="invoice.open" :rest="left > 0 && invoice.paid === null ? Math.min(left, invoice.open) : undefined" /></Field>
      </div>
      <dl>
        <div><dt>Received on 27.11.2026</dt><dd>{{ money(received) }} <span>EUR</span></dd></div>
        <div class="left"><dt>Not used yet</dt><dd>{{ money(left) }} <span>EUR</span></dd></div>
      </dl>
      <div class="actions"><Button type="submit" variant="primary" data-action="placePayment">Place the payment</Button></div>
    </form>
  </section>

  <section>
    <h2>Two receipts, one entry</h2>
    <div class="narrow">
      <Field label="Fuel in November" hint="Type 45+44.25 and the field works it out."><MoneyInput v-model="petrol" name="fuel" /></Field>
    </div>
  </section>

  <section>
    <h2>Between two limits, below zero, and finer than a cent</h2>
    <div class="grid">
      <Field label="Approve without asking up to" hint="Between 100.00 and 5,000.00."><MoneyInput v-model="limit" name="approvalLimit" :min="10000" :max="500000" /></Field>
      <Field label="Credit note" hint="(47.60) and 47.60- are read as well."><MoneyInput v-model="refund" name="refund" :min="-100000000" :max="0" /></Field>
      <Field label="Price per screw" hint="Four decimals."><MoneyInput v-model="screw" name="unitPrice" :digits="4" /></Field>
      <Field label="Hotel in Osaka"><MoneyInput v-model="yen" name="hotel" currency="JPY" /></Field>
    </div>
  </section>

  <section>
    <h2>Refused, fixed and not available</h2>
    <div class="grid">
      <Field label="Transfer" error="The account holds 1,284.17 EUR."><MoneyInput :model-value="190000" name="transfer" /></Field>
      <Field label="Booked amount" hint="November is closed."><MoneyInput :model-value="238000" name="booked" readonly /></Field>
      <Field label="Deposit" hint="After the order is confirmed."><MoneyInput :model-value="null" name="deposit" placeholder="0.00" disabled /></Field>
    </div>
  </section>

  <section>
    <h2>Three sizes, and without the currency in a column of its own</h2>
    <div class="row">
      <MoneyInput v-for="size in (['sm', 'md', 'lg'] as const)" :key="size" :model-value="123450" :size="size" :name="`price-${size}`" aria-label="Price" />
      <MoneyInput :model-value="184" size="sm" name="price-plain" aria-label="Price in EUR" hide-currency />
    </div>
  </section>
</template>

<style scoped>
.payment { display: grid; gap: var(--ui-space-2); max-width: 32rem; }
.line { display: grid; grid-template-columns: minmax(7rem, 1fr) minmax(0, 17rem); gap: var(--ui-space-3); align-items: start; }
.invoice { display: grid; font-size: var(--ui-text-sm); }
.invoice strong { font-weight: var(--ui-weight-medium); }
.invoice span { color: var(--ui-muted); }
dl { display: grid; gap: var(--ui-space-1); margin: var(--ui-space-2) 0 0; padding-block-start: var(--ui-space-3); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
dl div { display: flex; justify-content: space-between; gap: var(--ui-space-3); }
dt { color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
dd { display: flex; gap: var(--ui-space-2); margin: 0; padding-inline-end: calc(var(--ui-control-px) + var(--ui-border-width)); }
dd span { color: var(--ui-muted); font-weight: var(--ui-weight-normal); }
.left { font-weight: var(--ui-weight-semibold); }
.actions { margin-block-start: var(--ui-space-2); }
.narrow { max-width: 18rem; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr)); gap: var(--ui-space-5); align-items: start; max-width: 44rem; }
.row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); }
.row > * { width: 10rem; }
</style>
