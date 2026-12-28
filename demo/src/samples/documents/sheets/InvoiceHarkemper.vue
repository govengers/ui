<script setup lang="ts">
// Harkemper Kältetechnik, invoice and offer: a table under a blue head, the sum in a box at the right.
import { computed } from 'vue'
import { lineAmount, lineTotals, printMoney, printNumber, vatRate } from '../papers/print'
import type { InvoiceSheet } from '../papers/types'
import AddressWindow from './AddressWindow.vue'
import FootLine from './FootLine.vue'
import Letterhead from './Letterhead.vue'

const props = defineProps<{ sheet: InvoiceSheet }>()
const sum = computed(() => lineTotals(props.sheet.lines))
</script>

<template>
  <Letterhead from="harkemper" />
  <div class="body">
    <AddressWindow from="harkemper" :date="sheet.date" :facts="sheet.facts" />
    <h2 data-block="title">{{ sheet.title }} {{ sheet.number }}</h2>
    <p class="subject" data-block="subject">{{ sheet.subject }}</p>
    <p data-block="intro">{{ sheet.intro }}</p>
    <table>
      <thead><tr><th>Pos.</th><th>Description</th><th class="num">Quantity</th><th class="num">Price EUR</th><th class="num">Amount EUR</th></tr></thead>
      <tbody>
        <tr v-for="(line, index) of sheet.lines" :key="line.id" :data-block="line.id">
          <td>{{ index + 1 }}</td><td><strong>{{ line.text }}</strong><br v-if="line.detail"><span class="detail">{{ line.detail }}</span></td>
          <td class="num">{{ printNumber(line.quantity) }} {{ line.unit }}</td><td class="num">{{ printMoney(line.price) }}</td><td class="num">{{ printMoney(lineAmount(line)) }}</td>
        </tr>
      </tbody>
    </table>
    <dl class="sums">
      <div data-block="net"><dt>Net</dt><dd>{{ printMoney(sum.net) }}</dd></div>
      <div data-block="vat"><dt>VAT {{ vatRate }}%</dt><dd>{{ printMoney(sum.vat) }}</dd></div>
      <div class="total" data-block="total"><dt>Total EUR</dt><dd>{{ printMoney(sum.gross) }}</dd></div>
    </dl>
    <p v-for="text of sheet.closing" :key="text.id" class="closing" :data-block="text.id">{{ text.text }}</p>
  </div>
  <FootLine from="harkemper" />
</template>

<style scoped>
h2 { font-family: "Sheet Condensed", var(--sheet-face); font-size: calc(20 * var(--pt)); color: var(--sheet-ink); inline-size: fit-content; }
.subject { font-weight: 700; font-size: calc(11 * var(--pt)); margin-block: calc(.5 * var(--mm)) calc(5 * var(--mm)); inline-size: fit-content; }
table { margin-block-start: calc(4 * var(--mm)); }
thead tr { background: var(--sheet-ink); color: #ffffff; font-size: calc(8.4 * var(--pt)); }
th:first-child, td:first-child { padding-inline-start: calc(2 * var(--mm)); inline-size: calc(11 * var(--mm)); }
th:last-child, td:last-child { padding-inline-end: calc(2 * var(--mm)); }
td { border-block-end: calc(.4 * var(--pt)) solid var(--ui-paper-line); }
.detail { font-size: calc(8 * var(--pt)); line-height: 1.35; display: block; max-inline-size: calc(78 * var(--mm)); color: color-mix(in srgb, var(--ui-on-paper) 76%, var(--ui-paper)); }
strong { font-weight: 600; }
.sums { inline-size: calc(76 * var(--mm)); margin: calc(3 * var(--mm)) 0 calc(6 * var(--mm)) auto; }
.sums > div { display: flex; justify-content: space-between; padding: calc(1 * var(--mm)) calc(2 * var(--mm)); }
.sums dd { margin: 0; }
.total { border-block: calc(1.2 * var(--pt)) solid var(--sheet-ink); font-weight: 700; font-size: calc(12.5 * var(--pt)); margin-block-start: calc(1 * var(--mm)); }
.closing + .closing { margin-block-start: calc(1 * var(--mm)); }
.closing { inline-size: fit-content; }
</style>
