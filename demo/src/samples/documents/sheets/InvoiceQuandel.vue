<script setup lang="ts">
// Quandel, a printed form: facts in a row of boxes, heavy rules, and the note that they collect.
import { computed } from 'vue'
import { lineAmount, lineTotals, printDay, printMoney, printNumber, vatRate } from '../papers/print'
import type { InvoiceSheet } from '../papers/types'
import { company } from '../model/people'
import FootLine from './FootLine.vue'
import Letterhead from './Letterhead.vue'

const props = defineProps<{ sheet: InvoiceSheet }>()
const sum = computed(() => lineTotals(props.sheet.lines))
</script>

<template>
  <Letterhead from="quandel" />
  <div class="body">
    <div class="top">
      <div><p>{{ company.name }}</p><p v-for="line of company.address" :key="line">{{ line }}</p></div>
      <h2 data-block="title">{{ sheet.title }}<br>{{ sheet.number }}</h2>
    </div>
    <dl class="cells">
      <div data-block="date"><dt>Date</dt><dd>{{ printDay(sheet.date) }}</dd></div>
      <div v-for="fact of sheet.facts" :key="fact.id" :data-block="fact.id"><dt>{{ fact.label }}</dt><dd>{{ fact.text }}</dd></div>
    </dl>
    <p class="subject" data-block="subject">{{ sheet.subject }}</p>
    <p data-block="intro">{{ sheet.intro }}</p>
    <table>
      <thead><tr><th class="num">Quantity</th><th>What</th><th class="num">Each</th><th class="num">EUR</th></tr></thead>
      <tbody>
        <tr v-for="line of sheet.lines" :key="line.id" :data-block="line.id">
          <td class="num">{{ printNumber(line.quantity) }} {{ line.unit }}</td><td>{{ line.text }}<span class="detail">{{ line.detail }}</span></td><td class="num">{{ printMoney(line.price) }}</td><td class="num">{{ printMoney(lineAmount(line)) }}</td>
        </tr>
      </tbody>
      <tfoot>
        <tr data-block="net"><td /><td colspan="2">Net</td><td class="num">{{ printMoney(sum.net) }}</td></tr>
        <tr data-block="vat"><td /><td colspan="2">VAT {{ vatRate }}%</td><td class="num">{{ printMoney(sum.vat) }}</td></tr>
        <tr class="total" data-block="total"><td /><td colspan="2">Total EUR</td><td class="num">{{ printMoney(sum.gross) }}</td></tr>
      </tfoot>
    </table>
    <p v-for="text of sheet.closing" :key="text.id" class="closing" :data-block="text.id">{{ text.text }}</p>
  </div>
  <FootLine from="quandel" />
</template>

<style scoped>
.top { display: flex; justify-content: space-between; margin-block-end: calc(14 * var(--mm)); }
h2 { font-size: calc(17 * var(--pt)); font-weight: 800; line-height: 1.15; text-align: end; }
.cells { display: grid; grid-template-columns: auto auto minmax(0, 1fr) auto; margin: 0 0 calc(10 * var(--mm)); border-block: calc(2 * var(--pt)) solid var(--ui-on-paper); }
.cells > div { padding: calc(2 * var(--mm)) calc(4 * var(--mm)) calc(2 * var(--mm)) 0; }
.cells dt { font-size: calc(7 * var(--pt)); font-weight: 700; color: var(--sheet-ink); }
.cells dd { margin: 0; font-size: calc(9 * var(--pt)); }
.subject { font-weight: 700; font-size: calc(12 * var(--pt)); inline-size: fit-content; }
table { margin-block: calc(5 * var(--mm)) calc(12 * var(--mm)); }
th { font-size: calc(8 * var(--pt)); font-weight: 700; border-block-end: calc(1 * var(--pt)) solid var(--ui-on-paper); }
td:first-child, th:first-child { inline-size: calc(24 * var(--mm)); padding-inline-end: calc(5 * var(--mm)); }
tbody td { padding-block: calc(2.4 * var(--mm)); }
tbody tr:last-child td { border-block-end: calc(1 * var(--pt)) solid var(--ui-on-paper); }
.detail { display: block; font-size: calc(8 * var(--pt)); color: color-mix(in srgb, var(--ui-on-paper) 76%, var(--ui-paper)); }
.total td { font-weight: 800; font-size: calc(13 * var(--pt)); color: var(--sheet-ink); padding-block-start: calc(2 * var(--mm)); }
.closing { background: #f4f2ee; padding: calc(3 * var(--mm)) calc(4 * var(--mm)); }
</style>
