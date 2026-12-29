<script setup lang="ts">
// A bill as a form: a name in every box, as a carrier, a utility or a telephone company prints it.
import { computed } from 'vue'
import type { Bill } from '../../rules/types'
import { company } from '../../seed'
import { printed } from './print'

const props = defineProps<{ bill: Bill }>()
const paper = computed(() => printed(props.bill))
</script>

<template>
  <div class="form" :lang="paper.head.lang" :data-head="paper.head.head" :data-face="paper.head.face" :style="{ '--ink': paper.head.ink }">
    <header><p class="name"><span data-mark="supplier">{{ paper.head.name }}</span></p><p class="trade">{{ paper.head.trade }}<br>{{ paper.head.address.join(', ') }}</p></header>
    <address>{{ company.name }}<br>{{ company.street }}<br>{{ company.city }}</address>

    <dl class="boxes">
      <div class="wide"><dt>{{ paper.words.no }}</dt><dd><span data-mark="no">{{ paper.no }}</span></dd></div>
      <div><dt>{{ paper.words.date }}</dt><dd><span data-mark="date">{{ paper.date }}</span></dd></div>
      <div><dt>{{ paper.words.customer }}</dt><dd>{{ paper.head.customer }}</dd></div>
    </dl>
    <p class="opens">{{ paper.head.opens }}</p>
    <table>
      <thead><tr><th>{{ paper.words.what }}</th><th>{{ paper.words.qty }}</th><th>{{ paper.words.each }}</th><th>{{ paper.words.sum }}</th></tr></thead>
      <tbody><tr v-for="(line, index) in paper.lines" :key="index"><td>{{ line.text }}</td><td>{{ line.qty }}</td><td><span :data-mark="index === 0 ? 'price' : undefined">{{ line.each }}</span></td><td>{{ line.sum }}</td></tr></tbody>
    </table>
    <dl class="boxes sums">
      <div><dt>{{ paper.words.net }}</dt><dd><span data-mark="net">{{ paper.net }}</span></dd></div>
      <div v-if="paper.vat"><dt>{{ paper.words.vat(paper.rate) }}</dt><dd><span data-mark="vat">{{ paper.vat }}</span></dd></div>
      <div class="total"><dt>{{ paper.words.total }}</dt><dd><span data-mark="total">{{ paper.total }}</span> EUR</dd></div>
    </dl>
    <p><span :data-mark="paper.pay.due ? 'due' : undefined">{{ paper.pay.text }}</span></p>
    <footer><span>{{ paper.head.bank }}</span><span>{{ paper.head.vatId }}</span></footer>
  </div>
</template>

<style scoped>
.form { box-sizing: border-box; block-size: 100%; display: flex; flex-direction: column; padding: 0 calc(18 * var(--mm)) calc(11 * var(--mm)) calc(22 * var(--mm)); font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; font-size: calc(9.75 * var(--pt)); line-height: 1.45; font-variant-numeric: lining-nums tabular-nums; }
.form p, .form dl, .form dd { margin: 0; }
header { display: flex; justify-content: space-between; align-items: center; gap: calc(8 * var(--mm)); margin-inline: calc(-22 * var(--mm)) calc(-18 * var(--mm)); padding: calc(9 * var(--mm)) calc(18 * var(--mm)) calc(9 * var(--mm)) calc(22 * var(--mm)); background: var(--ink); color: var(--ui-paper); }
[data-head="end"] header { flex-direction: row-reverse; background: none; color: var(--ink); border-block-end: calc(1.5 * var(--mm)) solid currentcolor; }
.name { font-size: calc(20 * var(--pt)); line-height: 1.1; font-weight: 700; }
[data-head="end"] .name { font-style: italic; }
.trade { font-size: calc(8 * var(--pt)); }
address { min-block-size: calc(34 * var(--mm)); padding-block-start: calc(14 * var(--mm)); font-style: normal; }
.boxes { display: grid; grid-template-columns: 2fr 1fr 1fr; border: calc(.6 * var(--pt)) solid var(--ink); }
.boxes > div { padding: calc(1.4 * var(--mm)) calc(2.5 * var(--mm)); }
.boxes > div + div { border-inline-start: calc(.6 * var(--pt)) solid var(--ink); }
dt { font-size: calc(7 * var(--pt)); color: var(--ink); }
dd { font-size: calc(11 * var(--pt)); }
.opens { margin-block: calc(8 * var(--mm)) calc(2 * var(--mm)) !important; font-weight: 700; }
table { inline-size: 100%; margin-block-end: calc(10 * var(--mm)); border-collapse: collapse; }
th { font-weight: 400; font-size: calc(7.5 * var(--pt)); color: var(--ink); }
:is(td, th) { padding: calc(1.6 * var(--mm)) calc(3 * var(--mm)) calc(1.6 * var(--mm)) 0; text-align: start; border-block-end: calc(.4 * var(--pt)) solid var(--ui-paper-line); }
:is(td, th):not(:first-child) { text-align: end; white-space: nowrap; }
:is(td, th):last-child { padding-inline-end: 0; }
.sums { grid-template-columns: 1fr 1fr 1.4fr; margin-block-end: calc(5 * var(--mm)) !important; }
.sums dd { text-align: end; }
.total { background: color-mix(in oklch, var(--ink) 10%, var(--ui-paper)); }
.total dd { font-size: calc(13 * var(--pt)); font-weight: 700; }
footer { margin-block-start: auto; display: flex; justify-content: space-between; font-size: calc(7 * var(--pt)); color: var(--ink); }
</style>
