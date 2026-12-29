<script setup lang="ts">
// The lines of an order and what they come to, added up as on an invoice: VAT per rate on the sum
// of its lines (starter.ts adds up the same way; samples.test.ts holds the two together).
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Order } from '@/fake/api'
import { formatCountry, formatCurrency, formatNumber } from '../../../../ui/format'
import { amounts } from './orders'

const props = defineProps<{ order: Order }>()
const { t, locale } = useI18n()
const money = (value: number): string => formatCurrency(value, locale.value, props.order.currency)
/** "1 kg" stays on one line. */
const whole = (name: string): string => name.replace(/(\d) (?=\p{L}+$)/u, '$1\u00a0')
const sums = computed(() => amounts(props.order.lines ?? []))
</script>

<template>
  <div class="box">
    <table>
      <caption class="ui-visually-hidden">{{ t('starter.order.lines') }}</caption>
      <thead>
        <tr><th scope="col">{{ t('starter.order.article') }}</th><th scope="col" class="end">{{ t('starter.order.quantity') }}</th><th scope="col" class="end price">{{ t('starter.order.price') }}</th><th scope="col" class="end">{{ t('starter.order.amount') }}</th></tr>
      </thead>
      <tbody>
        <tr v-for="line in order.lines" :key="line.article">
          <th scope="row">{{ whole(line.name) }}<span class="detail">{{ line.article }}<span class="each">{{ t('starter.order.each', { price: money(line.price) }) }}</span></span></th>
          <td class="end">{{ formatNumber(line.quantity, locale) }}</td>
          <td class="end price">{{ money(line.price) }}</td>
          <td class="end">{{ money(line.quantity * line.price) }}</td>
        </tr>
      </tbody>
      <tfoot>
        <tr><td class="price" /><th scope="row" colspan="2">{{ t('starter.order.net') }}</th><td class="end">{{ money(sums.net) }}</td></tr>
        <tr v-for="tax in sums.taxes" :key="tax.rate"><td class="price" /><th scope="row" colspan="2">{{ t('starter.order.vat', { rate: tax.rate, base: money(tax.base) }) }}</th><td class="end">{{ money(tax.tax) }}</td></tr>
        <tr v-if="sums.taxes.length === 0"><td class="price" /><th scope="row" colspan="2">{{ t('starter.order.noVat', { country: formatCountry(order.country, locale) }) }}</th><td class="end">{{ money(0) }}</td></tr>
        <tr class="gross" :data-paid="(order.paidAt !== null && order.status !== 'cancelled') || undefined"><td class="price" /><th scope="row" colspan="2">{{ t(`starter.order.${order.status === 'cancelled' ? (order.paidAt === null ? 'grossCancelled' : 'grossBack') : order.status === 'draft' ? 'grossDraft' : order.paidAt === null ? 'gross' : 'grossPaid'}`) }}</th><td class="end">{{ money(sums.gross) }}</td></tr>
      </tfoot>
    </table>
  </div>
</template>

<style scoped>
/* As a Table in a Card: the head in the letters and on the ground of the look, its text on the edge of the title
   (--ui-table-inset), its lines as far as the box goes, or as far as the text in a look that wants that. */
.box { container-type: inline-size; margin-inline: calc(-1 * var(--ui-table-out)); }
table { width: 100%; border-collapse: collapse; font-size: var(--ui-text-sm); font-variant-numeric: tabular-nums; }
th { font-weight: var(--ui-weight-normal); text-align: start; }
th, td { padding: var(--ui-space-3) 0; vertical-align: baseline; }
th + *, td + * { padding-inline-start: var(--ui-space-4); }
tr > :first-child { padding-inline-start: var(--ui-table-inset); }
tr > :last-child { padding-inline-end: var(--ui-table-inset); }
@container style(--ui-table-rule-out: 0) {
  .box { margin-inline: 0; }
  tr > :first-child { padding-inline-start: 0; }
  tr > :last-child { padding-inline-end: 0; }
}
.end { text-align: end; white-space: nowrap; }
td.end { font-family: var(--ui-font-figures); }
tbody td.end, tfoot tr:not(.gross) > td.end { font-size: var(--ui-table-figure-size); }
/* The amounts stand behind the line the look has in its tables, from the first to the sum. */
@container (min-width: 30.01rem) {
  tr > .end:last-child { border-inline-start: var(--ui-table-figure-rule); }
  tr > :nth-last-child(2) { padding-inline-end: var(--ui-space-4); }
}
thead th { padding-block: var(--ui-space-2); background: var(--ui-table-head-card); border-block-end: var(--ui-border-width) solid var(--ui-table-total-ink); color: var(--ui-on-table-head); font-family: var(--ui-font-table-head); font-size: var(--ui-table-head-text); font-weight: var(--ui-table-head-weight); }
/* As low as the rows of the look's tables. */
tbody :is(th, td) { padding-block: min(var(--ui-space-3), calc((var(--ui-table-row-min) - var(--ui-text-sm) * var(--ui-leading)) / 2)); }
tbody tr { border-block-end: var(--ui-border-width) solid var(--ui-table-rule); }
.detail { margin-inline-start: var(--ui-space-2); color: var(--ui-muted); white-space: nowrap; }
.each { display: none; margin-inline-start: var(--ui-space-2); }
tfoot th { color: var(--ui-muted); text-align: end; }
tfoot :is(th, td) { padding-block: var(--ui-space-1); }
tfoot tr:first-child > * { padding-block-start: var(--ui-space-4); }
/* The sum is ruled off the way the look rules off its tables. */
.gross > * { padding-block: var(--ui-space-2); color: var(--ui-ink); font-size: var(--ui-text-lg); font-weight: var(--ui-weight-semibold); }
.gross > :is(th, .end) { border-block-start: var(--ui-table-total); border-block-end: var(--ui-table-total-end); }
tfoot tr:nth-last-child(2) > * { padding-block-end: var(--ui-space-3); }
@container (max-width: 30rem) {
  .price { display: none; }
  /* One line: it goes on under the quantity, where nothing stands. Three lines each pushed the sum out of the preview. */
  .detail { display: flex; gap: 0 var(--ui-space-2); margin-inline: 0 -4rem; }
  .each { display: inline; margin: 0; }
}
/* Letters of twice the size on a phone: the article has the line to itself, and what it comes to the next. */
@container (max-width: 17rem) {
  tr { display: grid; grid-template-columns: minmax(0, 1fr) auto; }
  .detail { flex-wrap: wrap; margin: 0; }
  :is(thead, tbody) th:first-child { grid-column: 1 / -1; padding-block-end: 0; }
  :is(thead, tbody) th:first-child + * { padding-inline-start: 0; text-align: start; }
  :is(thead, tbody) th:first-child ~ * { padding-block-start: var(--ui-space-1); }
  thead tr { border-block-end: var(--ui-border-width) solid var(--ui-border-strong); }
  thead th { border: 0; }
}
/* Paper has no ground, so the names stand on it in ink, as those of a Table do. */
@media print { thead th { background: none; color: var(--ui-muted); } }
</style>
