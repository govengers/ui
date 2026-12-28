<script setup lang="ts">
// Prüfbüro Eckwardt, a short bill beside a margin that holds the facts.
import { computed } from 'vue'
import { lineAmount, lineTotals, printDay, printMoney, vatRate } from '../papers/print'
import type { InvoiceSheet } from '../papers/types'
import { company } from '../model/people'
import FootLine from './FootLine.vue'
import Letterhead from './Letterhead.vue'

const props = defineProps<{ sheet: InvoiceSheet }>()
const sum = computed(() => lineTotals(props.sheet.lines))
</script>

<template>
  <Letterhead from="eckwardt" />
  <div class="body columns">
    <aside>
      <p>{{ company.name }}</p><p v-for="line of company.address" :key="line">{{ line }}</p>
      <dl>
        <div data-block="date"><dt>Date</dt><dd>{{ printDay(sheet.date) }}</dd></div>
        <div v-for="fact of sheet.facts" :key="fact.id" :data-block="fact.id"><dt>{{ fact.label }}</dt><dd>{{ fact.text }}</dd></div>
      </dl>
    </aside>
    <section>
      <h2 data-block="title">{{ sheet.title }} {{ sheet.number }}</h2>
      <p class="subject" data-block="subject">{{ sheet.subject }}</p>
      <p data-block="intro">{{ sheet.intro }}</p>
      <table>
        <tbody><tr v-for="line of sheet.lines" :key="line.id" :data-block="line.id"><td>{{ line.text }}</td><td>{{ line.quantity }} {{ line.unit }}</td><td class="num">{{ printMoney(lineAmount(line)) }}</td></tr></tbody>
        <tfoot>
          <tr data-block="net"><td colspan="2">Net</td><td class="num">{{ printMoney(sum.net) }}</td></tr>
          <tr data-block="vat"><td colspan="2">VAT {{ vatRate }}%</td><td class="num">{{ printMoney(sum.vat) }}</td></tr>
          <tr class="total" data-block="total"><td colspan="2">Total EUR</td><td class="num">{{ printMoney(sum.gross) }}</td></tr>
        </tfoot>
      </table>
      <p v-for="text of sheet.closing" :key="text.id" :data-block="text.id">{{ text.text }}</p>
    </section>
  </div>
  <FootLine from="eckwardt" />
</template>

<style scoped>
.columns { display: grid; grid-template-columns: calc(46 * var(--mm)) minmax(0, 1fr); gap: calc(9 * var(--mm)); margin-block-start: calc(8 * var(--mm)); }
aside { font-size: calc(8.6 * var(--pt)); }
dl { margin: calc(12 * var(--mm)) 0 0; display: grid; gap: calc(2.5 * var(--mm)); }
dt { color: var(--sheet-ink); font-weight: 600; font-size: calc(7.6 * var(--pt)); }
dd { margin: 0; }
h2 { font-size: calc(18 * var(--pt)); color: var(--sheet-ink); font-weight: 600; }
.subject { font-weight: 600; margin-block: calc(1 * var(--mm)) calc(6 * var(--mm)); }
table { margin-block: calc(5 * var(--mm)) calc(8 * var(--mm)); }
tbody td { border-block-end: calc(.4 * var(--pt)) solid var(--ui-paper-line); padding-block: calc(2 * var(--mm)); }
.total td { font-weight: 700; font-size: calc(12 * var(--pt)); border-block-start: calc(1 * var(--pt)) solid var(--sheet-ink); }
</style>
