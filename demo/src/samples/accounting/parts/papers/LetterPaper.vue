<script setup lang="ts">
// A bill as a letter: the sender's head, a window for the address, the lines, what is due when. Measured
// in points and millimetres of the paper (`--pt`, `--mm` of PagePaper). `data-mark` names each place that
// was read, so a field beside the page finds it.
import { computed } from 'vue'
import type { Bill } from '../../rules/types'
import { company } from '../../seed'
import { deliveredOn, printed, writerOf } from './print'

const props = defineProps<{ bill: Bill }>()
const paper = computed(() => printed(props.bill))
const inks = ['oklch(70% 0.14 215)', 'oklch(60% 0.24 350)', 'oklch(88% 0.17 98)', 'oklch(22% 0 0)']
</script>

<template>
  <div class="letter" :lang="paper.head.lang" :data-head="paper.head.head" :data-face="paper.head.face" :style="{ '--ink': paper.head.ink }">
    <header>
      <span v-if="writerOf(bill) === 'lorenz'" class="inks" aria-hidden="true"><i v-for="ink in inks" :key="ink" :style="{ background: ink }" /></span>
      <p class="name"><span data-mark="supplier">{{ paper.head.name }}</span></p>
      <p class="trade">{{ paper.head.trade }}</p>
    </header>

    <div class="top">
      <address><small>{{ paper.head.name }}, {{ paper.head.address.join(', ') }}</small>{{ company.name }}<br>{{ company.street }}<br>{{ company.city }}</address>
      <dl>
        <div><dt>{{ paper.words.no }}</dt><dd><span data-mark="no">{{ paper.no }}</span></dd></div>
        <div><dt>{{ paper.words.date }}</dt><dd><span data-mark="date">{{ paper.date }}</span></dd></div>
        <div v-if="bill.lines.some(({ unit }) => unit === 'pack' || unit === 'tin' || unit === 'tonne' || unit === 'book')"><dt>{{ paper.words.delivered }}</dt><dd>{{ deliveredOn(bill) }}</dd></div>
        <div><dt>{{ paper.words.customer }}</dt><dd>{{ paper.head.customer }}</dd></div>
      </dl>
    </div>

    <p class="title">{{ paper.words.bill }}</p>
    <p v-if="paper.words.greeting">{{ paper.words.greeting }}</p>
    <p>{{ paper.head.opens }}</p>
    <table>
      <thead><tr><th>{{ paper.words.what }}</th><th>{{ paper.words.qty }}</th><th>{{ paper.words.each }}</th><th>{{ paper.words.sum }}</th></tr></thead>
      <tbody><tr v-for="(line, index) in paper.lines" :key="index"><td>{{ line.text }}</td><td>{{ line.qty }}</td><td><span :data-mark="line.dearer ? 'price' : undefined">{{ line.each }}</span></td><td>{{ line.sum }}</td></tr></tbody>
      <tfoot>
        <tr><td colspan="3">{{ paper.words.net }}</td><td><span data-mark="net">{{ paper.net }}</span></td></tr>
        <tr v-if="paper.vat"><td colspan="3">{{ paper.words.vat(paper.rate) }}</td><td><span data-mark="vat">{{ paper.vat }}</span></td></tr>
        <tr class="total"><td colspan="3">{{ paper.words.total }}</td><td><span data-mark="total">{{ paper.total }}</span></td></tr>
      </tfoot>
    </table>
    <p v-if="paper.law" class="terms">{{ paper.law }}</p>
    <p v-if="paper.discount" class="terms"><span data-mark="discount">{{ paper.discount }}</span></p>
    <p class="terms"><span :data-mark="paper.pay.due ? 'due' : undefined">{{ paper.pay.text }}</span></p>

    <p v-if="paper.stamp" class="stamp"><span>Eingegangen</span>{{ paper.stamp }}</p>
    <footer><p>{{ paper.head.name }}<br>{{ paper.head.address[0] }}<br>{{ paper.head.address[1] }}</p><p>{{ paper.head.bank }}</p><p>{{ paper.head.vatId }}</p></footer>
  </div>
</template>

<style scoped>
.letter { box-sizing: border-box; block-size: 100%; display: flex; flex-direction: column; padding: calc(16 * var(--mm)) calc(20 * var(--mm)) calc(11 * var(--mm)) calc(24 * var(--mm)); font-family: Georgia, 'Times New Roman', serif; font-size: calc(10.5 * var(--pt)); line-height: 1.5; font-variant-numeric: lining-nums; overflow-wrap: normal; }
.letter:is([data-face="sans"], [data-face="grotesk"]) { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; font-size: calc(9.75 * var(--pt)); }
.letter p, .letter dl, .letter dd { margin: 0; }
header { position: relative; display: grid; color: var(--ink); }
.name { font-size: calc(23 * var(--pt)); line-height: 1.1; }
[data-face="grotesk"] .name { font-weight: 700; font-size: calc(20 * var(--pt)); }
.trade { font-size: calc(8.5 * var(--pt)); }
[data-head="middle"] header { text-align: center; }
[data-head="middle"][data-face="serif"] .name { font-style: italic; }
[data-head="middle"][data-face="serif"] header { padding-block-end: calc(3 * var(--mm)); border-block-end: calc(2 * var(--pt)) double currentcolor; }
[data-head="end"] header { text-align: end; }
[data-head="start"][data-face="serif"] header { padding-block-end: calc(4 * var(--mm)); border-block-end: calc(1 * var(--pt)) solid currentcolor; }
.inks { position: absolute; inset-block-start: calc(1 * var(--mm)); inset-inline-start: 0; display: flex; }
.inks i { inline-size: calc(9 * var(--mm)); block-size: calc(9 * var(--mm)); border-radius: 50%; margin-inline-end: calc(-2.5 * var(--mm)); mix-blend-mode: multiply; }
.top { display: flex; justify-content: space-between; align-items: flex-start; min-block-size: calc(44 * var(--mm)); padding-block-start: calc(13 * var(--mm)); }
address { font-style: normal; }
address small { display: block; margin-block-end: calc(1.5 * var(--mm)); font-size: calc(6.5 * var(--pt)); text-decoration: underline; }
dl { display: grid; gap: calc(.8 * var(--mm)); }
dl > div { display: grid; grid-template-columns: calc(27 * var(--mm)) auto; }
dd { justify-self: end; }
.title { margin-block-end: calc(4 * var(--mm)) !important; font-size: calc(15 * var(--pt)); line-height: 1.25; color: var(--ink); }
[data-face="grotesk"] .title { font-weight: 700; }
table { inline-size: 100%; margin-block: calc(5 * var(--mm)) calc(7 * var(--mm)); border-collapse: collapse; font-size: .95em; font-variant-numeric: lining-nums tabular-nums; }
th { font-weight: 400; color: var(--ink); }
:is(td, th) { padding: calc(1.6 * var(--mm)) calc(3 * var(--mm)) calc(1.6 * var(--mm)) 0; text-align: start; vertical-align: top; }
:is(td, th):not(:first-child) { text-align: end; white-space: nowrap; }
:is(td, th):last-child { padding-inline-end: 0; }
thead tr { border-block-end: calc(.8 * var(--pt)) solid var(--ink); }
tbody tr { border-block-end: calc(.4 * var(--pt)) solid var(--ui-paper-line); }
tfoot td { padding-block: calc(1 * var(--mm)); }
tfoot tr:first-child td { padding-block-start: calc(3 * var(--mm)); }
.total { font-size: calc(12 * var(--pt)); font-weight: 700; border-block-start: calc(.8 * var(--pt)) solid currentcolor; }
.terms { max-inline-size: 48em; }
.stamp { position: absolute; inset-block-start: calc(76 * var(--mm)); inset-inline-end: calc(22 * var(--mm)); padding: calc(1.5 * var(--mm)) calc(3 * var(--mm)); display: grid; justify-items: center; font: 700 calc(12 * var(--pt)) / 1.2 'Helvetica Neue', Helvetica, Arial, sans-serif; color: oklch(48% 0.17 265); border: calc(1.4 * var(--pt)) solid currentcolor; border-radius: calc(1 * var(--mm)); rotate: -3deg; opacity: .8; }
.stamp span { font-size: calc(8 * var(--pt)); font-weight: 400; }
footer { margin-block-start: auto; padding-block-start: calc(2.5 * var(--mm)); display: flex; justify-content: space-between; gap: calc(6 * var(--mm)); font-size: calc(7 * var(--pt)); line-height: 1.4; color: var(--ink); border-block-start: calc(.4 * var(--pt)) solid currentcolor; }
</style>
