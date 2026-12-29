<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import Button from '../Button/Button.vue'
import Card from '../Card/Card.vue'
import Field from '../Field/Field.vue'
import { useKeptFocus } from '../focus'
import MoneyInput from '../MoneyInput/MoneyInput.vue'
import Banner from './Banner.vue'

const invoices = [
  { number: '2026-0417', customer: 'Halvorsen Timber', total: '€4,218.60' },
  { number: '2026-0422', customer: 'Okafor and Sons', total: '€1,960.00' },
  { number: '2026-0431', customer: 'Lindqvist Boats', total: '€742.35' },
]
const failed = ref(true)
/** One of them was paid since 09:44. */
const listed = computed(() => (failed.value ? invoices : invoices.filter(({ number }) => number !== '2026-0422')))
const trying = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
function tryAgain(): void {
  trying.value = true
  timer = setTimeout(() => { trying.value = false; failed.value = false }, 900)
}
onBeforeUnmount(() => clearTimeout(timer))

// Refused for a reason that belongs to no field: the limit of the day. What is left of it can be paid.
const euro = (cents: number) => (cents / 100).toLocaleString('en', { style: 'currency', currency: 'EUR' })
const due = ref(421860)
const left = ref(140000)
const amount = ref<number | null>(due.value)
/** There is something to pay, and the limit leaves something for it. */
const open = computed(() => due.value > 0 && left.value > 0)
/** How often this amount was refused. The second time says something new, or the press would look lost. */
const refused = ref(1)
const paid = ref(0)
const wrong = ref('')
const paying = ref(false)
// Once the limit is used up, "Pay" goes, and with it what had the focus.
useKeptFocus(useTemplateRef<HTMLElement>('form'))
let bank: ReturnType<typeof setTimeout> | undefined
// Another amount was not refused.
watch(amount, () => { refused.value = 0; wrong.value = '' })
function pay(): void {
  const cents = amount.value ?? 0
  if (cents <= 0 || cents > due.value) return void (wrong.value = `From €0.01 to ${euro(due.value)}`)
  if (paying.value) return
  paying.value = true
  bank = setTimeout(() => {
    paying.value = false
    paid.value = 0
    if (cents > left.value) return void (refused.value += 1)
    left.value -= cents
    due.value -= cents
    paid.value = cents
    amount.value = due.value || null
  }, 700)
}
onBeforeUnmount(() => clearTimeout(bank))

const version = ref(3)
const exported = ref(true)
const maintenance = ref(true)
const variants = [
  { variant: 'info', title: 'December is still open', text: 'Bookings up to Dec 31 go into this period.' },
  { variant: 'success', title: 'The return was accepted', text: 'The tax office confirmed it on Dec 14 at 09:12.' },
  { variant: 'warning', title: '10 of 16 lifting columns are missing', text: 'They are expected on Jan 26. The first three benches can be built.' },
  { variant: 'danger', title: 'The payment run was stopped', text: 'The bank refused the limit of €50,000. Nothing was paid. Raise it there, then start the run again.' },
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
          <tbody><tr v-for="each in listed" :key="each.number"><td>{{ each.number }}</td><td>{{ each.customer }}</td><td>{{ each.total }}</td></tr></tbody>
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
    <form ref="form" class="form" novalidate @submit.prevent="pay">
      <Field v-if="open" label="To Halvorsen Timber" :error="wrong"><MoneyInput v-model="amount" name="amount" align="start" :readonly="paying" /></Field>
      <Banner :open="refused > 0" variant="danger" :title="refused === 1 ? 'This is more than you can pay today' : 'This is still more than you can pay today'">
        <!-- Refused once more with the same words: they are new for whoever hears them. -->
        <span :key="refused">{{ euro(left) }} are left of the limit until midnight. Pay a part now, or the whole amount tomorrow.</span>
        <template #action><Button size="sm" :disabled="paying" @click="amount = left">Use {{ euro(left) }}</Button></template>
      </Banner>
      <Banner :open="paid > 0" variant="success">{{ euro(paid) }} is on its way to Halvorsen Timber. {{ due === 0 ? 'Nothing is open any more.' : open ? `${euro(due)} is still open.` : `${euro(due)} is still open, and can be paid from tomorrow.` }}</Banner>
      <Button v-if="open" type="submit" variant="primary" data-action="payInvoice" :loading="paying">Pay</Button>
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
