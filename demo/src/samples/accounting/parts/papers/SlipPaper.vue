<script setup lang="ts">
// A till slip, as narrow as the roll it is printed on. Amounts have their VAT inside; the box at the
// foot takes it out.
import { computed } from 'vue'
import { sum, taxWithin } from '../../rules/money'
import type { Receipt } from '../../rules/types'
import { slips } from '../../seed'
import { amountIn, dayOf } from './print'

const props = defineProps<{ receipt: Receipt }>()
const slip = computed(() => slips[props.receipt.id])
const money = (cents: number): string => amountIn('de', cents)
const total = computed(() => sum(slip.value?.lines.map(({ amount }) => amount) ?? []))
const rates = computed(() => ([19, 7, 0] as const).flatMap((tax) => {
  const gross = sum(slip.value?.lines.filter((line) => line.tax === tax).map(({ amount }) => amount) ?? [])
  return gross === 0 ? [] : [{ tax, gross, vat: taxWithin(gross, tax) }]
}))
</script>

<template>
  <div v-if="slip" class="slip" lang="de">
    <p class="shop"><strong>{{ slip.shop }}</strong><br>{{ slip.street }}<br>{{ slip.city }}</p>
    <p class="row"><span>Beleg {{ slip.no }}</span><span><span data-mark="date">{{ dayOf(receipt.date) }}</span> {{ slip.time }}</span></p>
    <div class="lines">
      <template v-for="line in slip.lines" :key="line.text"><p>{{ line.text }}</p><p class="row"><span>{{ line.each }}</span><span>{{ money(line.amount) }}</span></p></template>
    </div>
    <p class="row sum"><strong>Summe EUR</strong><strong data-mark="total">{{ money(total) }}</strong></p>
    <p class="row"><span>Gegeben</span><span>{{ slip.paid === 'bar' ? 'bar' : 'Karte **** 0932' }}</span></p>
    <table>
      <thead><tr><th>MwSt</th><th>Netto</th><th>Steuer</th><th>Brutto</th></tr></thead>
      <tbody><tr v-for="({ tax, gross, vat }, index) in rates" :key="tax"><td>{{ tax }} %</td><td><span :data-mark="index === 0 ? 'net' : undefined">{{ money(gross - vat) }}</span></td><td><span :data-mark="index === 0 ? 'vat' : undefined">{{ money(vat) }}</span></td><td>{{ money(gross) }}</td></tr></tbody>
    </table>
    <p class="thanks">Vielen Dank für Ihren Einkauf</p>
  </div>
</template>

<style scoped>
.slip { box-sizing: border-box; block-size: 100%; padding: calc(7 * var(--mm)) calc(6 * var(--mm)); display: flex; flex-direction: column; gap: calc(3 * var(--mm)); font: calc(8.5 * var(--pt)) / 1.45 'Courier New', 'Liberation Mono', monospace; }
.slip p { margin: 0; }
.shop, .thanks { text-align: center; }
.row { display: flex; justify-content: space-between; }
.lines, .sum { padding-block: calc(2.5 * var(--mm)); border-block-start: calc(.8 * var(--pt)) dashed currentcolor; }
.sum { padding-block: calc(2.5 * var(--mm)) 0; font-size: 1.25em; }
table { inline-size: 100%; border-collapse: collapse; }
:is(td, th) { padding: 0; font-weight: 400; text-align: end; }
:is(td, th):first-child { text-align: start; }
.thanks { margin-block-start: auto !important; }
</style>
