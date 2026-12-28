<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatAmount } from '../amount'
import Button from '../Button/Button.vue'
import Field from '../Field/Field.vue'
import Input from '../Input/Input.vue'
import MoneyInput from './MoneyInput.vue'

// A payment of 3,000.00 that settles two invoices and part of a third.
const received = 300000
const invoices = reactive([
  { number: '2026-0183', open: 142800, paid: 142800 as number | null },
  { number: '2026-0189', open: 43430, paid: 43430 as number | null },
  { number: '2026-0191', open: 166600, paid: null as number | null },
])
const left = computed(() => received - invoices.reduce((sum, { paid }) => sum + (paid ?? 0), 0))
/** What an invoice can still take: the button offers it for an empty field, and for each while too much is given out. */
function rest({ open, paid }: { open: number; paid: number | null }): number | undefined {
  const free = Math.min(left.value + (paid ?? 0), open)
  return free > 0 && (paid === null || left.value < 0) ? free : undefined
}
/** An amount that is taken back is no rest. */
const word = (invoice: { open: number; paid: number | null }): string | undefined => (invoice.paid !== null ? 'Only' : rest(invoice) === invoice.open ? 'In full' : undefined)
const { locale } = useI18n()
const money = (cents: number): string => formatAmount(cents, locale.value)
const placed = ref('')
const refused = ref('')
watch(invoices, () => (placed.value = refused.value = ''))
function place(): void {
  if (left.value < 0) {
    refused.value = `That is ${money(-left.value)} EUR more than was received. Take it off one of the invoices.`
    return
  }
  const settled = invoices.filter(({ open, paid }) => paid === open).length
  const partly = invoices.filter(({ open, paid }) => paid && paid < open).map(({ number, open, paid }) => `${number} has ${money(open - paid!)} left to pay`)
  placed.value = [`${settled} settled`, ...partly, ...(left.value > 0 ? [`${money(left.value)} EUR wait for the next invoice`] : [])].join(', ') + '.'
}

const petrol = ref<number | null>(8925)
const refund = ref<number | null>(-4760)
const screw = ref<number | null>(125)
const yen = ref<number | null>(128000)
const centre = ref('4200 Workshop')
const limit = ref<number | null>(250000)
const holds = 128417
const transfer = ref<number | null>(190000)
const prices = reactive({ sm: 123450 as number | null, md: 123450 as number | null, lg: 123450 as number | null })
const plain = ref<number | null>(184)
</script>

<template>
  <section>
    <h2>One payment for three invoices</h2>
    <form class="payment" @submit.prevent="place">
      <div v-for="invoice in invoices" :key="invoice.number" class="line">
        <div class="invoice"><strong>{{ invoice.number }}</strong><span>{{ money(invoice.open) }} open</span></div>
        <Field :label="`Paid on ${invoice.number}`" hide-label><MoneyInput v-model="invoice.paid" :name="`paid-${invoice.number}`" :min="0" :max="invoice.open" :rest="rest(invoice)" :rest-label="word(invoice)" /></Field>
      </div>
      <dl>
        <div><dt>Received on 27 November</dt><dd>{{ money(received) }} <span>EUR</span></dd></div>
        <div class="left" aria-live="polite" aria-atomic="true" :data-over="left < 0 || undefined"><dt>{{ left < 0 ? 'More than was received' : 'Not used yet' }}</dt><dd>{{ money(Math.abs(left)) }} <span>EUR</span></dd></div>
      </dl>
      <div class="actions">
        <Button type="submit" variant="primary" data-action="placePayment">Place the payment</Button>
        <span role="status">{{ placed }}</span>
        <span class="refused" role="alert">{{ refused }}</span>
      </div>
    </form>
  </section>

  <section>
    <h2>Adding up receipts</h2>
    <div class="narrow">
      <Field label="Fuel in November" :hint="`Type 45+${money(4425)} and the field works it out.`"><MoneyInput v-model="petrol" name="fuel" inputmode="text" /></Field>
    </div>
  </section>

  <section>
    <h2>An approval limit</h2>
    <div class="grid">
      <Field label="Cost centre"><Input v-model="centre" name="costCentre" /></Field>
      <Field label="Approve without asking up to" :hint="`Between ${money(10000)} and ${money(500000)}.`"><MoneyInput v-model="limit" name="approvalLimit" :min="10000" :max="500000" align="start" /></Field>
    </div>
  </section>

  <section>
    <h2>Below zero, four decimals, another currency</h2>
    <div class="grid">
      <Field label="Credit note" :hint="`(${money(4760)}) and ${money(4760)}- are read as well.`"><MoneyInput v-model="refund" name="refund" :min="-100000000" :max="0" /></Field>
      <Field label="Price per screw" hint="Four decimals."><MoneyInput v-model="screw" name="unitPrice" :digits="4" /></Field>
      <Field label="Hotel in Osaka"><MoneyInput v-model="yen" name="hotel" currency="JPY" /></Field>
    </div>
  </section>

  <section>
    <h2>Transferring money</h2>
    <div class="grid">
      <Field label="Transfer" :hint="`The account holds ${money(holds)} EUR.`" :error="(transfer ?? 0) > holds ? `${money(transfer! - holds)} EUR more than the account holds.` : undefined"><MoneyInput v-model="transfer" name="transfer" :max="holds" /></Field>
      <Field label="Booked amount" hint="November is closed."><MoneyInput :model-value="238000" name="booked" readonly /></Field>
      <Field label="Deposit" hint="After the order is confirmed."><MoneyInput :model-value="null" name="deposit" :placeholder="money(0)" disabled /></Field>
    </div>
  </section>

  <section>
    <h2>Three sizes, and one for a column of euros</h2>
    <div class="row">
      <MoneyInput v-for="size in (['sm', 'md', 'lg'] as const)" :key="size" v-model="prices[size]" :size="size" :name="`price-${size}`" :aria-label="`Price, ${size}`" />
      <MoneyInput v-model="plain" size="sm" name="price-plain" aria-label="Price in EUR" hide-currency />
    </div>
  </section>
</template>

<style scoped>
.payment { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-2); max-width: 32rem; }
.line { display: flex; flex-wrap: wrap; gap: var(--ui-space-1) var(--ui-space-3); }
.line > :last-child { flex: 1 1 12rem; max-width: 17rem; margin-inline-start: auto; }
.invoice { display: grid; align-content: start; min-width: 7rem; font-size: var(--ui-text-sm); }
.invoice strong { font-weight: var(--ui-weight-medium); }
.invoice span { color: var(--ui-muted); }
dl { display: grid; gap: var(--ui-space-1); margin: var(--ui-space-2) 0 0; padding-block-start: var(--ui-space-3); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
dl div { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0 var(--ui-space-3); }
dt { color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
dd { display: flex; gap: var(--ui-space-2); margin: 0; margin-inline-start: auto; padding-inline-end: calc(var(--ui-control-px) + var(--ui-border-width)); }
dd span { color: var(--ui-muted); font-weight: var(--ui-weight-normal); }
.left { font-weight: var(--ui-weight-semibold); }
.left[data-over] :is(dt, dd) { color: var(--ui-danger); }
.actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); margin-block-start: var(--ui-space-2); color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.refused { color: var(--ui-danger); }
.narrow { max-width: 18rem; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(14rem, 100%), 1fr)); gap: var(--ui-space-5); align-items: start; max-width: 48rem; }
.row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); }
.row > * { width: 10rem; max-width: 100%; }
</style>
