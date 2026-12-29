<script setup lang="ts">
// One page of the offer, drawn in points and millimetres of the paper (`--pt`, `--mm` of PagePaper).
import { greeting, money, net, offer, subject, terms, total, vat } from './offer'
import OfferTerms from './OfferTerms.vue'

defineProps<{ number: number; /** The version before had other terms. */ earlier?: boolean | undefined }>()
</script>

<template>
  <div class="offer">
    <header v-if="number === 1" class="offer__head">
      <p class="offer__house">{{ offer.from }}</p>
      <p class="offer__small">Windows and doors since 1974<br>Holm 41, 24937 Flensburg</p>
    </header>
    <header v-else class="offer__again"><span>{{ offer.from }}</span><span>Offer {{ offer.number }}</span></header>

    <template v-if="number === 1">
      <div class="offer__top">
        <address>{{ offer.to }}<br>Norderstraße 112<br>24939 Flensburg</address>
        <dl>
          <div><dt>Offer</dt><dd data-mark="number">{{ offer.number }}</dd></div>
          <div><dt>Date</dt><dd data-mark="date">{{ offer.date }}</dd></div>
          <div><dt>Valid until</dt><dd data-mark="until">{{ offer.until }}</dd></div>
        </dl>
      </div>
      <h1>{{ subject }}</h1>
      <p>{{ greeting }}</p>
      <table>
        <thead><tr><th>Work</th><th>Count</th><th>Each</th><th>EUR</th></tr></thead>
        <tbody><tr v-for="row in offer.rows" :key="row.what"><td>{{ row.what }}</td><td>{{ row.count }}</td><td>{{ money(row.each) }}</td><td>{{ money(row.count * row.each) }}</td></tr></tbody>
        <tfoot>
          <tr><td colspan="3">Net</td><td><span data-mark="net">{{ money(net) }}</span></td></tr>
          <tr><td colspan="3">Value added tax 19%</td><td><span data-mark="vat">{{ money(vat) }}</span></td></tr>
          <tr class="offer__total"><td colspan="3">Total</td><td><span data-mark="total">{{ money(total) }}</span></td></tr>
        </tfoot>
      </table>
    </template>

    <OfferTerms v-else-if="number === 2" :terms="terms(earlier).slice(0, 4)" />

    <template v-else>
      <OfferTerms :terms="terms(earlier).slice(4)" />
      <div class="offer__sign"><p>Flensburg, {{ offer.date }}<br><span class="offer__hand">Per Akselsen</span></p><p>Place, date, signature</p></div>
    </template>

    <footer><span>{{ offer.from }}, Holm 41, 24937 Flensburg</span><span>Page {{ number }} of 3</span></footer>
  </div>
</template>

<style scoped>
.offer { box-sizing: border-box; block-size: 100%; display: flex; flex-direction: column; padding: calc(18 * var(--mm)) calc(20 * var(--mm)) calc(12 * var(--mm)) calc(24 * var(--mm)); font-family: Georgia, 'Times New Roman', serif; font-size: calc(10.5 * var(--pt)); line-height: 1.5; font-variant-numeric: lining-nums; text-align: start; overflow-wrap: normal; }
.offer :deep(p) { margin: 0; text-wrap: pretty; }
.offer__head { display: flex; align-items: flex-end; justify-content: space-between; padding-block-end: calc(5 * var(--mm)); border-block-end: calc(1.5 * var(--pt)) solid currentcolor; }
.offer__house { font-size: calc(21 * var(--pt)); line-height: 1; }
.offer__small, .offer__again, .offer footer { font-size: calc(8 * var(--pt)); line-height: 1.4; }
.offer__small { text-align: end; }
.offer__again, .offer footer { display: flex; justify-content: space-between; }
.offer__again { padding-block-end: calc(3 * var(--mm)); border-block-end: calc(.5 * var(--pt)) solid currentcolor; margin-block-end: calc(5 * var(--mm)); }
.offer__top { display: flex; justify-content: space-between; align-items: flex-start; min-block-size: calc(42 * var(--mm)); padding-block-start: calc(12 * var(--mm)); }
.offer address { font-style: normal; }
.offer dl { display: grid; gap: calc(1 * var(--mm)); margin: 0; }
.offer dl > div { display: grid; grid-template-columns: calc(24 * var(--mm)) auto; }
.offer dt, .offer dd { margin: 0; }
.offer dd { justify-self: end; }
.offer h1 { margin: 0 0 calc(4 * var(--mm)); font-family: inherit; font-size: calc(16 * var(--pt)); font-weight: 400; line-height: 1.25; }
.offer :deep(h2) { margin: calc(6 * var(--mm)) 0 calc(1.5 * var(--mm)); font-family: inherit; font-size: calc(12 * var(--pt)); font-weight: 700; line-height: 1.3; }
.offer table { inline-size: 100%; margin-block-start: calc(8 * var(--mm)); border-collapse: collapse; font-size: calc(9.5 * var(--pt)); font-variant-numeric: lining-nums tabular-nums; }
.offer th { font-weight: 400; font-style: italic; }
.offer :is(td, th) { padding: calc(1.7 * var(--mm)) calc(3 * var(--mm)) calc(1.7 * var(--mm)) 0; text-align: start; vertical-align: top; }
.offer :is(td, th):not(:first-child) { text-align: end; white-space: nowrap; }
.offer :is(td, th):last-child { padding-inline-end: 0; }
.offer thead tr, .offer tbody tr { border-block-end: calc(.4 * var(--pt)) solid var(--ui-paper-line); }
.offer tfoot td { padding-block: calc(1.2 * var(--mm)); }
.offer tfoot tr:first-child td { padding-block-start: calc(3 * var(--mm)); }
.offer__total { font-size: calc(12 * var(--pt)); font-weight: 700; border-block-start: calc(1 * var(--pt)) solid currentcolor; }
.offer__sign { display: grid; grid-template-columns: 1fr 1fr; gap: calc(16 * var(--mm)); margin-block-start: calc(22 * var(--mm)); }
.offer__sign > p { display: flex; flex-direction: column; justify-content: flex-end; min-block-size: calc(18 * var(--mm)); padding-block-end: calc(1.5 * var(--mm)); border-block-end: calc(.5 * var(--pt)) solid currentcolor; }
.offer__sign > p:last-child { font-size: calc(8 * var(--pt)); border-block-end: 0; border-block-start: calc(.5 * var(--pt)) solid currentcolor; justify-content: flex-start; min-block-size: 0; align-self: end; padding-block: calc(1 * var(--mm)) 0; }
.offer__hand { font-style: italic; font-size: calc(20 * var(--pt)); line-height: 1.2; }
.offer footer { margin-block-start: auto; }
</style>
