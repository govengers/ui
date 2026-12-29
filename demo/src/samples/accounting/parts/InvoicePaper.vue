<script setup lang="ts">
// One page of an invoice as the customer gets it: our letterhead, their address where the window of the
// envelope is, the lines, the sums and what the law wants to be on it. Drawn from the row, in millimetres of
// the paper, so it is right for a draft while it is written, for an issued invoice and for a
// cancellation. It stands on a PagePaper; how many pages there are says `useInvoicePages`.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useChanged } from '../../../../../ui/changed'
import { lineSum } from '../rules/money'
import { rateOf } from '../rules/posting'
import type { Invoice } from '../rules/types'
import { company } from '../seed'
import { useInvoicePages } from './invoicePages'
import { useWords } from './words'

const props = withDefaults(defineProps<{ invoice: Invoice; number?: number }>(), { number: 1 })
const { t } = useI18n()
const { money, date, quantity, country } = useWords()
const say = (key: string, named: Record<string, string | number> = {}): string => t(`accounting.invoices.paper.${key}`, named)

const { customer, totals, pages } = useInvoicePages(() => props.invoice)
const page = computed(() => pages.value[props.number - 1] ?? pages.value[0]!)
const lines = computed(() => page.value.rows.map((row) => ({ ...props.invoice.lines[row.at]!, ...row })))
/** The lines, or one of them, go on over the page. */
const carriedOn = computed(() => (page.value.sums ? 0 : pages.value[props.number]?.carried ?? 0))

/** The number is written into its place once it is there. */
const { changed } = useChanged(() => props.invoice.no)
const facts = computed(() => [
  { name: say('number'), value: props.invoice.no || say('whenIssued'), waits: props.invoice.no === '', fresh: changed.value },
  { name: say('date'), value: date(props.invoice.date), mark: 'date' },
  ...(props.invoice.cancels ? [{ name: say('cancels'), value: props.invoice.cancels }] : [
    { name: say('delivered'), value: date(props.invoice.delivered ?? props.invoice.date), mark: 'delivered' },
    { name: say('due'), value: date(props.invoice.due), mark: 'due' },
  ]),
  ...(customer.value?.vatId ? [{ name: say('yourVatId'), value: customer.value.vatId }] : []),
])
</script>

<template>
  <div class="invoice" :data-page-number="number">
    <template v-if="number === 1">
      <header class="head">
        <p class="house">{{ company.name }}</p>
        <p class="craft">{{ say('craft') }}</p>
      </header>
      <p class="sender">{{ company.name }}, {{ company.street }}, {{ company.city }}</p>
      <p class="address" data-mark="customer" :data-empty="!customer || undefined">
        <template v-if="customer">{{ customer.name }}<br>{{ customer.street }}<br>{{ customer.zip }} {{ customer.city }}<template v-if="customer.country"><br>{{ country(customer.country) }}</template></template>
        <template v-else>{{ say('noCustomer') }}</template>
      </p>
      <dl class="facts"><div v-for="fact in facts" :key="fact.name"><dt>{{ fact.name }}</dt><dd :key="String(fact.waits)" :data-mark="fact.mark" :data-waits="fact.waits || undefined" :data-fresh="fact.fresh || undefined">{{ fact.value }}</dd></div></dl>
      <p class="what">{{ say(invoice.cancels ? 'cancellation' : 'invoice') }} <span v-if="invoice.no">{{ invoice.no }}</span></p>
    </template>
    <header v-else class="again"><span>{{ company.name }}</span><span>{{ say(invoice.cancels ? 'cancellation' : 'invoice') }} {{ invoice.no }}</span></header>

    <table v-if="lines.length > 0 || page.carried !== 0 || number === 1">
      <thead><tr><th>{{ say('no') }}</th><th>{{ say('text') }}</th><th>{{ say('qty') }}</th><th>{{ say('price') }}</th><th>{{ say('tax') }}</th><th>{{ say('net') }}</th></tr></thead>
      <tbody>
        <tr v-if="page.carried !== 0" class="carried"><td /><td colspan="4">{{ say('carried') }}</td><td>{{ money(page.carried) }}</td></tr>
        <template v-for="line in lines" :key="line.at">
          <tr v-if="line.goesOn"><td /><td colspan="5">{{ line.text }}</td></tr>
          <tr v-else :data-mark="`line-${line.at}`"><td>{{ line.at + 1 }}</td><td>{{ line.text }}</td><td>{{ line.qty === 0 ? '' : quantity(line) }}</td><td>{{ line.price === 0 ? '' : money(line.price) }}</td><td>{{ line.tax && `${rateOf(line.tax)} %` }}</td><td>{{ line.qty * line.price === 0 ? '' : money(lineSum(line)) }}</td></tr>
        </template>
        <tr v-if="invoice.lines.length === 0" class="none"><td /><td colspan="5">{{ say('noLines') }}</td></tr>
        <tr v-if="carriedOn !== 0" class="carried"><td /><td colspan="4">{{ say('carry') }}</td><td>{{ money(carriedOn) }}</td></tr>
      </tbody>
    </table>

    <dl v-if="page.sums" class="sums">
      <div><dt>{{ say('netTotal') }}</dt><dd>{{ money(totals.net) }}</dd></div>
      <div v-for="{ tax, net, vat } in totals.byTax" :key="tax"><dt>{{ say('vat', { rate: rateOf(tax), net: money(net) }) }}</dt><dd>{{ money(vat) }}</dd></div>
      <div class="total" data-mark="total"><dt>{{ say('total') }}</dt><dd>{{ money(totals.gross) }}</dd></div>
    </dl>
    <p v-for="note in page.notes" :key="note.at" class="note" :data-mark="invoice.note && note.at === 0 && page.sums ? 'note' : undefined">{{ note.text }}</p>

    <i v-if="number === 1" class="fold" /><i v-if="number === 1" class="fold" data-second />
    <footer>
      <p>{{ company.name }}<br>{{ company.street }}<br>{{ company.city }}</p>
      <p>{{ company.mail }}<br>{{ company.web }}</p>
      <p>{{ say('iban') }}<br>{{ company.iban }}</p>
      <p>{{ company.register }}<br>{{ say('head') }}<br>{{ say('ids', { vat: company.vatId, tax: company.taxNo }) }}</p>
      <p v-if="pages.length > 1" class="count">{{ say('page', { n: number, of: pages.length }) }}</p>
    </footer>
  </div>
</template>

<style scoped>
/* A letter by DIN 5008: the address where the window is, the fold marks at a third and two thirds. */
.invoice { --_line: calc(0.5 * var(--pt)) solid; box-sizing: border-box; position: relative; block-size: 100%; display: flex; flex-direction: column; padding: calc(14 * var(--mm)) calc(20 * var(--mm)) calc(34 * var(--mm)) calc(24 * var(--mm)); font-family: var(--ui-font-sans); font-size: calc(9.5 * var(--pt)); line-height: 1.45; text-align: start; font-variant-numeric: lining-nums; }
.invoice :is(p, dl, dd) { margin: 0; }
.head { display: flex; align-items: baseline; justify-content: space-between; padding-block-end: calc(2.4 * var(--mm)); border-block-end: calc(1.6 * var(--pt)) solid; }
/* The second, thin rule of a printer's double one. */
.head { position: relative; }
.head::after { content: ""; position: absolute; inset: calc(100% + 3 * var(--pt)) 0 auto; border-block-end: var(--_line); }
.house { font-family: var(--ui-font-display); font-size: calc(20 * var(--pt)); line-height: 1.1; }
.craft { font-size: calc(8.5 * var(--pt)); }
.sender, .address, .facts { position: absolute; }
.sender { inset: calc(45 * var(--mm)) auto auto calc(24 * var(--mm)); font-size: calc(6.5 * var(--pt)); border-block-end: var(--_line); }
.address { inset: calc(51 * var(--mm)) auto auto calc(24 * var(--mm)); inline-size: calc(78 * var(--mm)); font-size: calc(10.5 * var(--pt)); }
.facts { inset: calc(45 * var(--mm)) calc(20 * var(--mm)) auto auto; inline-size: calc(62 * var(--mm)); }
.facts > div { display: flex; justify-content: space-between; gap: calc(4 * var(--mm)); padding-block: calc(0.4 * var(--mm)); }
[data-waits], [data-empty], .none, .fold { opacity: 0.55; }
[data-fresh] { animation: write var(--ui-duration-slow) var(--ui-ease-out) backwards; }
@keyframes write { from { opacity: 0; } }
.what { margin-block-start: calc(70 * var(--mm)) !important; font-family: var(--ui-font-display); font-size: calc(15 * var(--pt)); line-height: 1.2; }
.again { display: flex; justify-content: space-between; margin-block-end: calc(5 * var(--mm)); padding-block-end: calc(2 * var(--mm)); border-block-end: var(--_line); font-size: calc(8.5 * var(--pt)); }
table { inline-size: 100%; margin-block-start: calc(5 * var(--mm)); border-collapse: collapse; }
:is(th, td) { padding: calc(1.3 * var(--mm)) 0 calc(1.3 * var(--mm)) calc(4 * var(--mm)); border-block-end: var(--_line) var(--ui-paper-line); font-weight: inherit; text-align: end; vertical-align: baseline; white-space: nowrap; }
th { border-block-end: var(--_line); }
:is(th, td):first-child { padding-inline-start: 0; text-align: start; }
:is(th, td):nth-child(2) { inline-size: 100%; text-align: start; white-space: pre-line; overflow-wrap: anywhere; }
td:nth-child(n + 3), dd, .carried td { font-family: var(--ui-font-figures); }
.sums { align-self: flex-end; inline-size: calc(82 * var(--mm)); padding-block: calc(2 * var(--mm)) calc(7 * var(--mm)); }
.sums > div { display: flex; justify-content: space-between; padding-block: calc(0.7 * var(--mm)); }
.sums > .total { margin-block-start: calc(1.2 * var(--mm)); padding-block: calc(1.4 * var(--mm)); border-block-start: var(--_line); border-block-end: calc(2.4 * var(--pt)) double; font-size: calc(11 * var(--pt)); font-weight: var(--ui-weight-semibold); }
.note { max-inline-size: calc(150 * var(--mm)); padding-block-end: calc(1.8 * var(--mm)); white-space: pre-line; }
.fold { position: absolute; inset: calc(105 * var(--mm)) auto auto calc(5 * var(--mm)); inline-size: calc(4 * var(--mm)); border-block-start: var(--_line); }
.fold[data-second] { inset-block-start: calc(210 * var(--mm)); }
footer { position: absolute; inset: auto calc(20 * var(--mm)) calc(10 * var(--mm)) calc(24 * var(--mm)); display: flex; justify-content: space-between; gap: calc(5 * var(--mm)); padding-block-start: calc(2 * var(--mm)); border-block-start: var(--_line); font-size: calc(6.6 * var(--pt)); line-height: 1.5; white-space: nowrap; }
.count { position: absolute; inset: auto 0 calc(100% + 1.5 * var(--mm)) auto; font-size: calc(8 * var(--pt)); }
</style>
