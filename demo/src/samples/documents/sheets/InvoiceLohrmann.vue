<script setup lang="ts">
// Lohrmann & Sohn still types: one face, dotted leaders, everything on the grid of the machine.
import { computed } from 'vue'
import { lineAmount, lineTotals, printDay, printMoney, printNumber, vatRate } from '../papers/print'
import type { InvoiceSheet } from '../papers/types'
import { company } from '../model/people'
import FootLine from './FootLine.vue'
import Letterhead from './Letterhead.vue'
import Signature from './Signature.vue'

const props = defineProps<{ sheet: InvoiceSheet }>()
const sum = computed(() => lineTotals(props.sheet.lines))
</script>

<template>
  <Letterhead from="lohrmann" />
  <div class="body">
    <p>{{ company.name }}</p><p v-for="line of company.address" :key="line">{{ line }}</p>
    <p class="date" data-block="date">{{ printDay(sheet.date) }}</p>
    <h2 data-block="title">{{ sheet.title }} {{ sheet.number }}</h2>
    <p data-block="subject">{{ sheet.subject }}</p>
    <p v-for="fact of sheet.facts" :key="fact.id" :data-block="fact.id">{{ fact.label }} {{ fact.text }}</p>
    <p class="intro" data-block="intro">{{ sheet.intro }}</p>
    <div v-for="line of sheet.lines" :key="line.id" class="line" :data-block="line.id">
      <p>{{ line.text }}</p>
      <p class="leader"><span>{{ printNumber(line.quantity) }} {{ line.unit }} at {{ printMoney(line.price) }}</span><i /><span>{{ printMoney(lineAmount(line)) }}</span></p>
    </div>
    <div class="sums">
      <p class="leader" data-block="net"><span>Net</span><i /><span>{{ printMoney(sum.net) }}</span></p>
      <p class="leader" data-block="vat"><span>VAT {{ vatRate }}%</span><i /><span>{{ printMoney(sum.vat) }}</span></p>
      <p class="leader total" data-block="total"><span>Total EUR</span><i /><span>{{ printMoney(sum.gross) }}</span></p>
    </div>
    <p v-for="text of sheet.closing" :key="text.id" :data-block="text.id">{{ text.text }}</p>
    <Signature name="Friedhelm Lohrmann" class="hand" />
    <p>F. Lohrmann</p>
  </div>
  <FootLine from="lohrmann" />
</template>

<style scoped>
.date { text-align: end; margin-block: calc(10 * var(--mm)); }
h2 { font-size: calc(12 * var(--pt)); text-decoration: underline; text-underline-offset: .25em; margin-block-end: calc(2 * var(--mm)); inline-size: fit-content; }
.intro { margin-block: calc(7 * var(--mm)) calc(4 * var(--mm)); }
.line { margin-block-end: calc(3 * var(--mm)); }
.leader { display: flex; align-items: baseline; gap: calc(1.5 * var(--mm)); }
.line .leader { padding-inline-start: calc(8 * var(--mm)); }
.leader i { flex: 1; border-block-end: calc(1 * var(--pt)) dotted color-mix(in srgb, var(--ui-on-paper) 60%, var(--ui-paper)); }
.sums { margin: calc(6 * var(--mm)) 0 calc(9 * var(--mm)) auto; inline-size: calc(92 * var(--mm)); }
.total { font-weight: 700; margin-block-start: calc(1 * var(--mm)); border-block-start: calc(.7 * var(--pt)) solid; border-block-end: calc(2 * var(--pt)) double; padding-block: calc(1 * var(--mm)); }
.hand { margin-block: calc(5 * var(--mm)) calc(-2 * var(--mm)); }
</style>
