<script setup lang="ts">
// An invoice as the customer gets it: an A4 page drawn from the row, at any width. It is the same for a
// draft while it is written, for an issued invoice and for a cancellation. Paper stays light in the dark.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { addDays, percentOf } from '../rules/money'
import { invoiceTotals, rateOf } from '../rules/posting'
import type { Invoice } from '../rules/types'
import { company } from '../seed'
import { customerOf } from '../state/derived'
import { useWords } from './words'

const props = defineProps<{ invoice: Invoice }>()
const { t } = useI18n()
const { money, date, quantity } = useWords()

const customer = computed(() => customerOf(props.invoice.customer))
const totals = computed(() => invoiceTotals(props.invoice))
const number = computed(() => props.invoice.no || t('accounting.invoices.paper.whenIssued'))
const facts = computed(() => [
  { name: t('accounting.invoices.paper.number'), value: number.value },
  { name: t('accounting.invoices.paper.date'), value: date(props.invoice.date) },
  ...(props.invoice.cancels ? [] : [{ name: t('accounting.invoices.paper.due'), value: date(props.invoice.due) }]),
])
/** What the customer has to know beside the sums. */
const notes = computed(() => {
  if (props.invoice.cancels || !customer.value) return []
  const { discount, vatId } = customer.value
  return [
    ...(vatId ? [t('accounting.invoices.paper.abroad', { id: vatId })] : []),
    ...(discount ? [t('accounting.invoices.paper.discount', { percent: discount.percent, date: date(addDays(props.invoice.date, discount.days)), amount: money(totals.value.gross - percentOf(totals.value.gross, discount.percent)) })] : []),
    t('accounting.invoices.paper.pay', { date: date(props.invoice.due) }),
  ]
})
</script>

<template>
  <div class="page">
    <article class="paper" :aria-label="t('accounting.invoices.detail.paper', { number })">
      <header class="head"><p class="name">{{ company.name }}</p><p class="from">{{ company.street }}<br>{{ company.city }}</p></header>
      <div class="to">
        <p class="address"><template v-if="customer">{{ customer.name }}<br>{{ customer.city }}</template></p>
        <dl><div v-for="fact in facts" :key="fact.name"><dt>{{ fact.name }}</dt><dd>{{ fact.value }}</dd></div></dl>
      </div>
      <p class="what">{{ t(invoice.cancels ? 'accounting.invoices.paper.cancellation' : 'accounting.invoices.paper.invoice') }}<span v-if="invoice.cancels" class="of">{{ t('accounting.invoices.paper.of', { number: invoice.cancels }) }}</span></p>
      <table>
        <thead><tr><th scope="col">{{ t('accounting.invoices.paper.text') }}</th><th scope="col">{{ t('accounting.invoices.paper.qty') }}</th><th scope="col">{{ t('accounting.invoices.paper.price') }}</th><th scope="col">{{ t('accounting.invoices.paper.net') }}</th></tr></thead>
        <tbody>
          <tr v-for="(line, index) in invoice.lines" :key="index"><td>{{ line.text }}</td><td>{{ quantity(line) }}</td><td>{{ money(line.price) }}</td><td>{{ money(Math.round(line.qty * line.price)) }}</td></tr>
        </tbody>
      </table>
      <dl class="sums">
        <div><dt>{{ t('accounting.invoices.paper.netTotal') }}</dt><dd>{{ money(totals.net) }}</dd></div>
        <div v-for="{ tax, net, vat } in totals.byTax.filter(({ vat }) => vat !== 0)" :key="tax"><dt>{{ t('accounting.invoices.paper.vat', { rate: rateOf(tax), net: money(net) }) }}</dt><dd>{{ money(vat) }}</dd></div>
        <div class="total"><dt>{{ t('accounting.invoices.paper.total') }}</dt><dd>{{ money(totals.gross) }}</dd></div>
      </dl>
      <p v-for="note in notes" :key="note" class="note">{{ note }}</p>
      <footer><p>{{ company.name }}</p><p>{{ t('accounting.invoices.paper.bank') }}</p><p>{{ t('accounting.invoices.paper.vatId', { id: company.vatId }) }}<br>{{ t('accounting.invoices.paper.taxNo', { id: company.taxNo }) }}</p></footer>
    </article>
  </div>
</template>

<style scoped>
.page { container-type: inline-size; }
/* 1.7 % of the page's width is ten points on A4: everything else is measured from it. */
.paper { color-scheme: light; box-sizing: border-box; aspect-ratio: 210 / 297; padding: 5.2em 5.4em 3em; display: flex; flex-direction: column; font-size: 1.7cqi; line-height: 1.5; background: var(--ui-surface); color: var(--ui-ink); border: var(--ui-border-width) solid var(--ui-border); }
.paper p, .paper dl, .paper dd { margin: 0; }
.head { display: flex; justify-content: space-between; align-items: end; gap: 2em; padding-block-end: 1em; border-block-end: var(--ui-border-width) solid var(--ui-ink); }
.name { font-family: var(--ui-font-display); font-size: 2em; line-height: 1.1; }
.from { text-align: end; }
.to { display: flex; justify-content: space-between; gap: 2em; margin-block: 4em 3.5em; min-height: 6em; }
.to dl div { display: grid; grid-template-columns: 6em auto; }
.to dt { color: var(--ui-muted); }
.what { font-family: var(--ui-font-display); font-size: 1.6em; line-height: 1.2; }
.of { margin-inline-start: 0.5em; color: var(--ui-muted); }
table { width: 100%; margin-block-start: 1.4em; border-collapse: collapse; }
th, td { padding: 0.5em 0 0.5em 1.5em; text-align: end; vertical-align: baseline; font-weight: inherit; white-space: nowrap; border-block-end: var(--ui-border-width) solid var(--ui-border); }
th { color: var(--ui-muted); }
:is(th, td):first-child { width: 100%; padding-inline-start: 0; text-align: start; white-space: normal; }
td, dd { font-family: var(--ui-font-figures); }
td:first-child { font-family: inherit; }
.sums { align-self: flex-end; min-width: 24em; padding-block: 0.5em 2em; }
.sums div { display: flex; justify-content: space-between; gap: 2em; padding-block: 0.2em; }
.sums dd { white-space: nowrap; }
.total { margin-block-start: 0.4em; border-block: var(--ui-border-width) solid var(--ui-ink); font-weight: var(--ui-weight-semibold); }
.note { max-width: 48em; padding-block-end: 0.6em; }
footer { margin-block-start: auto; padding-block-start: 1em; display: flex; justify-content: space-between; gap: 2em; color: var(--ui-muted); font-size: 0.85em; border-block-start: var(--ui-border-width) solid var(--ui-border); }
</style>
