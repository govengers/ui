<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import Button from '../Button/Button.vue'
import Card from '../Card/Card.vue'
import Field from '../Field/Field.vue'
import MoneyInput from '../MoneyInput/MoneyInput.vue'
import Banner from './Banner.vue'

const invoices = [
  { number: '2026-0417', customer: 'Halvorsen Timber', total: '€4,218.60' },
  { number: '2026-0422', customer: 'Okafor and Sons', total: '€1,960.00' },
  { number: '2026-0431', customer: 'Lindqvist Boats', total: '€742.35' },
]
const failed = ref(true)
const trying = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
function tryAgain(): void {
  trying.value = true
  timer = setTimeout(() => { trying.value = false; failed.value = false }, 900)
}
onBeforeUnmount(() => clearTimeout(timer))

// Refused for a reason that belongs to no field: the limit of the day. What is left of it can be paid.
const left = 140000
const amount = ref<number | null>(421860)
const over = ref(true)
const paid = ref('')
const euro = (cents: number) => (cents / 100).toLocaleString('en', { style: 'currency', currency: 'EUR' })
function pay(): void {
  over.value = (amount.value ?? 0) > left
  paid.value = over.value || !amount.value ? '' : `${euro(amount.value)} is on its way to Halvorsen Timber.`
}
function payPart(): void {
  amount.value = left
  pay()
}

const version = ref(3)
const exported = ref(true)
const maintenance = ref(true)
const variants = [
  { variant: 'info', title: 'December is still open', text: 'Bookings up to Dec 31 go into this period.' },
  { variant: 'success', title: 'The return was accepted', text: 'The tax office confirmed it on Dec 14 at 09:12.' },
  { variant: 'warning', title: '10 of 16 lifting columns are missing', text: 'They are expected on Jan 26. The first three benches can be built.' },
  { variant: 'danger', title: 'The payment run was stopped', text: 'The bank refused the limit of €50,000. Nothing was paid.' },
] as const
</script>

<template>
  <section>
    <h2>A list that could not be read again</h2>
    <Card title="Open invoices">
      <div class="stack">
        <Banner :open="failed" variant="danger" title="The list is not up to date">
          You see the invoices of 09:44. Payments since then are missing.
          <template #action><Button size="sm" :loading="trying" @click="tryAgain">Try again</Button></template>
        </Banner>
        <table class="rows">
          <tbody><tr v-for="each in invoices" :key="each.number"><td>{{ each.number }}</td><td>{{ each.customer }}</td><td>{{ each.total }}</td></tr></tbody>
        </table>
      </div>
    </Card>
  </section>
  <section>
    <h2>News, done, watch out, stopped</h2>
    <div class="stack">
      <Banner v-for="{ variant, title, text } in variants" :key="variant" :variant="variant" :title="title" live="off">{{ text }}</Banner>
    </div>
  </section>
  <section>
    <h2>A payment that was refused, and what is possible</h2>
    <form class="form" @submit.prevent="pay">
      <Field label="To Halvorsen Timber"><MoneyInput v-model="amount" name="amount" align="start" /></Field>
      <Banner :open="over" variant="danger" title="The limit for today is reached">
        {{ euro(left) }} are left until midnight. Pay a part now, or the whole invoice tomorrow.
        <template #action><Button size="sm" data-action="payInvoice" @click="payPart">Pay {{ euro(left) }} now</Button></template>
      </Banner>
      <Banner :open="paid !== ''" variant="success">{{ paid }}</Banner>
      <Button type="submit" variant="primary" data-action="payInvoice">Pay</Button>
    </form>
  </section>
  <section>
    <h2>Under the top bar, from edge to edge</h2>
    <div class="shell">
      <Banner v-model:open="maintenance" wide variant="warning" title="Maintenance tonight from 22:00 to 23:00" dismissible>
        Save what you are working on before. Reading works all the time.
      </Banner>
      <div class="page">
        <strong>Orders</strong>
        <p>€7,091.05 is still to come in.</p>
        <Button size="sm" :disabled="maintenance" @click="maintenance = true">Show the notice again</Button>
      </div>
    </div>
  </section>
  <section>
    <h2>One line</h2>
    <div class="stack">
      <Banner :open="version < 4" live="off">You see version 3 of 4, not the current one.<template #action><Button size="sm" @click="version = 4">Open version 4</Button></template></Banner>
      <Banner v-model:open="exported" live="off" variant="success" dismissible>Export finished: 1,284 rows.</Banner>
      <div v-if="version === 4"><Button size="sm" @click="version = 3">Back to version 3</Button></div>
    </div>
  </section>
</template>

<style scoped>
.stack { display: flex; flex-direction: column; gap: var(--ui-space-3); }
.rows { width: 100%; border-collapse: collapse; font-size: var(--ui-text-sm); }
.rows td { padding-block: var(--ui-space-2); }
.rows tr + tr td { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.rows td:last-child { text-align: end; }
.form { display: flex; flex-direction: column; align-items: stretch; gap: var(--ui-space-4); max-width: 28rem; }
.shell { overflow: hidden; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-bg); }
.page { padding: var(--ui-page-p); }
.page strong { font-size: var(--ui-text-xl); }
.page p { margin-block: var(--ui-space-1) var(--ui-space-4); color: var(--ui-muted); }
</style>
