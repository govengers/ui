<script setup lang="ts">
// The bill of City Works: the sum first in a box of its own, then three meters, then where the
// electricity came from.
import { computed } from 'vue'
import { energyAmount, printDay, printMoney, printNumber, totals, vatRate } from '../papers/print'
import type { EnergySheet } from '../papers/types'
import AddressWindow from './AddressWindow.vue'
import FootLine from './FootLine.vue'
import Letterhead from './Letterhead.vue'

const props = defineProps<{ sheet: EnergySheet }>()
const sum = computed(() => totals(props.sheet.meters.reduce((all, meter) => all + energyAmount(meter, props.sheet.rate), 0)))
const used = computed(() => props.sheet.meters.reduce((all, { before, after }) => all + after - before, 0))
const payBy = computed(() => props.sheet.closing.find(({ id }) => id === 'pay-by'))
const mix = computed(() => props.sheet.closing.find(({ id }) => id === 'mix'))
</script>

<template>
  <Letterhead from="cityworks" />
  <div class="body">
    <AddressWindow from="cityworks" :date="sheet.date" :facts="sheet.facts" date-label="Bill of" />
    <section class="due">
      <div><h2 data-block="title">Invoice {{ sheet.number }}</h2><p data-block="period">Electricity {{ sheet.period }}</p></div>
      <div class="amount"><p class="total" data-block="total">Total EUR {{ printMoney(sum.gross) }}</p><p data-block="pay-by">{{ payBy?.text }}</p></div>
    </section>
    <table>
      <thead><tr><th>Meter</th><th class="num">Reading before</th><th class="num">Reading now</th><th class="num">Used, kWh</th><th class="num">EUR</th></tr></thead>
      <tbody>
        <tr v-for="meter of sheet.meters" :key="meter.id" :data-block="meter.id">
          <td><strong>{{ meter.site }}</strong><br><span class="detail">{{ meter.meter }}</span></td><td class="num">{{ printNumber(meter.before) }}</td><td class="num">{{ printNumber(meter.after) }}<template v-if="meter.estimated"><br><span class="detail">estimated</span></template></td>
          <td class="num">{{ printNumber(meter.after - meter.before) }}</td><td class="num">{{ printMoney(energyAmount(meter, sheet.rate)) }}</td>
        </tr>
      </tbody>
      <tfoot>
        <tr data-block="net"><td colspan="3">Net</td><td /><td class="num">{{ printMoney(sum.net) }}</td></tr>
        <tr data-block="vat"><td colspan="3">VAT {{ vatRate }}%</td><td /><td class="num">{{ printMoney(sum.vat) }}</td></tr>
      </tfoot>
    </table>
    <p class="rate">{{ printNumber(used) }} kWh at {{ (sheet.rate / 100).toFixed(2) }} ct, the market price of the month with network and levies. One meter after the other is rounded to the cent. Printed on {{ printDay(sheet.date) }}.</p>
    <div class="mix">
      <div class="bar" aria-hidden="true"><i style="flex: 61" /><i style="flex: 9" /><i style="flex: 30" /></div>
      <p data-block="mix">{{ mix?.text }}</p>
    </div>
  </div>
  <FootLine from="cityworks" />
</template>

<style scoped>
.due { display: flex; justify-content: space-between; gap: calc(6 * var(--mm)); background: #e6f1ee; border-radius: calc(2 * var(--mm)); padding: calc(5 * var(--mm)) calc(6 * var(--mm)); margin-block: calc(2 * var(--mm)) calc(9 * var(--mm)); }
h2 { font-size: calc(13 * var(--pt)); color: var(--sheet-ink); }
.amount { text-align: end; }
.total { font-size: calc(17 * var(--pt)); font-weight: 700; line-height: 1.15; }
thead th { font-size: calc(7.8 * var(--pt)); color: var(--sheet-ink); border-block-end: calc(1 * var(--pt)) solid var(--sheet-ink); }
tbody td { border-block-end: calc(.4 * var(--pt)) solid var(--ui-paper-line); }
.detail { font-size: calc(7.8 * var(--pt)); color: color-mix(in srgb, var(--ui-on-paper) 72%, var(--ui-paper)); }
tfoot tr:first-child td { padding-block-start: calc(3 * var(--mm)); }
.rate { font-size: calc(8 * var(--pt)); margin-block: calc(4 * var(--mm)) calc(12 * var(--mm)); max-inline-size: calc(120 * var(--mm)); }
.bar { display: flex; block-size: calc(4 * var(--mm)); gap: calc(.6 * var(--mm)); margin-block-end: calc(2 * var(--mm)); }
.bar i { background: #0b6b5d; } .bar i:nth-child(2) { background: #7db8a8; } .bar i:nth-child(3) { background: #c3b9a4; }
.mix { font-size: calc(8 * var(--pt)); }
</style>
