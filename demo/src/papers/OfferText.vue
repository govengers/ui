<script setup lang="ts">
// The whole offer as running text, for somebody who reads it on a phone: every price and every term of its three pages.
import { greeting, money, net, offer, subject, terms, total, vat } from './offer'
import OfferTerms from './OfferTerms.vue'

defineProps<{ earlier?: boolean | undefined }>()
</script>

<template>
  <h3>{{ subject }}</h3>
  <p>{{ offer.from }}, offer <span data-mark="number">{{ offer.number }}</span> of <span data-mark="date">{{ offer.date }}</span>, valid until <span data-mark="until">{{ offer.until }}</span>.</p>
  <p>{{ greeting }}</p>
  <table>
    <thead><tr><th scope="col">Work</th><th scope="col">EUR</th></tr></thead>
    <tbody>
      <tr v-for="row in offer.rows" :key="row.what"><th scope="row">{{ row.what }}<small>{{ row.count }} × {{ money(row.each) }}</small></th><td>{{ money(row.count * row.each) }}</td></tr>
    </tbody>
    <tfoot>
      <tr><th scope="row">Net</th><td><span data-mark="net">{{ money(net) }}</span></td></tr>
      <tr><th scope="row">Value added tax 19%</th><td><span data-mark="vat">{{ money(vat) }}</span></td></tr>
      <tr><th scope="row">Total</th><td><span data-mark="total">{{ money(total) }}</span></td></tr>
    </tfoot>
  </table>
  <OfferTerms :terms="terms(earlier)" heading="h3" />
</template>

<style scoped>
table { inline-size: 100%; margin-block-start: var(--ui-space-5); border-collapse: collapse; font-variant-numeric: lining-nums tabular-nums; }
:is(th, td) { padding: var(--ui-space-2) 0; font-weight: inherit; text-align: start; vertical-align: baseline; }
:is(th, td):last-child { padding-inline-start: var(--ui-space-4); text-align: end; }
thead th { color: var(--ui-muted); font-size: var(--ui-text-sm); }
tr { border-block-end: 1px solid var(--ui-divider); }
small { display: block; color: var(--ui-muted); font-size: var(--ui-text-sm); }
tfoot tr:last-child { border-block-end: 0; font-weight: var(--ui-weight-semibold); }
</style>
