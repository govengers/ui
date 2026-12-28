<script setup lang="ts">
// Delivery note and service report: a form the technician fills in on site and the customer signs.
import { computed } from 'vue'
import { printShortDay } from '../papers/print'
import type { DeliverySheet } from '../papers/types'
import FootLine from './FootLine.vue'
import Letterhead from './Letterhead.vue'
import Signature from './Signature.vue'

const props = defineProps<{ sheet: DeliverySheet }>()
const hours = computed(() => props.sheet.hours.reduce((sum, { hours }) => sum + hours, 0))
</script>

<template>
  <Letterhead :from="sheet.from" />
  <div class="body">
    <h2 data-block="report-title">Delivery note and service report {{ sheet.number }}</h2>
    <dl class="boxes">
      <div v-for="fact of sheet.facts" :key="fact.id" :data-block="fact.id"><dt>{{ fact.label }}</dt><dd>{{ fact.text }}</dd></div>
    </dl>
    <h3>Delivered</h3>
    <table>
      <thead><tr><th>Article</th><th>Description</th><th class="num">Quantity</th></tr></thead>
      <tbody><tr v-for="item of sheet.goods" :key="item.id" :data-block="item.id"><td>{{ item.article }}</td><td>{{ item.text }}</td><td class="num">{{ item.quantity }}</td></tr></tbody>
    </table>
    <h3>Working hours</h3>
    <table>
      <thead><tr><th>Day</th><th>Technician</th><th>From, to (30 minutes of break)</th><th class="num">Hours</th></tr></thead>
      <tbody><tr v-for="item of sheet.hours" :key="item.id" :data-block="item.id" class="hand"><td>{{ printShortDay(item.day) }}</td><td>{{ item.who }}</td><td>{{ item.time }}</td><td class="num">{{ item.hours }} h</td></tr></tbody>
      <tfoot><tr><td colspan="3">Together</td><td class="num">{{ hours }} h</td></tr></tfoot>
    </table>
    <h3>Remarks</h3>
    <p v-for="remark of sheet.remarks" :key="remark.id" class="remark hand" :data-block="remark.id">{{ remark.text }}</p>
    <div class="sign">
      <p>Goods received and hours confirmed</p>
      <Signature :name="sheet.signedBy" />
      <p class="line" data-block="report-signed">{{ sheet.signedBy }}, {{ printShortDay(sheet.signedOn) }}</p>
    </div>
  </div>
  <FootLine :from="sheet.from" />
</template>

<style scoped>
h2 { font-family: "Sheet Condensed", var(--sheet-face); font-size: calc(18 * var(--pt)); color: var(--sheet-ink); margin-block: calc(4 * var(--mm)); }
h3 { font-size: calc(10 * var(--pt)); margin-block: calc(7 * var(--mm)) calc(1.5 * var(--mm)); }
.boxes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin: 0; border: calc(.7 * var(--pt)) solid var(--sheet-ink); }
.boxes > div { padding: calc(1.5 * var(--mm)) calc(2.5 * var(--mm)); border-inline-end: calc(.5 * var(--pt)) solid var(--ui-paper-line); }
.boxes dt { font-size: calc(7 * var(--pt)); color: var(--sheet-ink); }
.boxes dd { margin: 0; }
th { font-size: calc(7.6 * var(--pt)); color: var(--sheet-ink); border-block-end: calc(.7 * var(--pt)) solid var(--sheet-ink); }
td { border-block-end: calc(.4 * var(--pt)) solid var(--ui-paper-line); }
tfoot td { font-weight: 700; border-block-end: none; }
/* What was filled in by the ball-point pen of the technician. */
.hand { font-family: "Sheet Typewriter", monospace; font-size: calc(9 * var(--pt)); color: #24387f; }
.remark { border: calc(.5 * var(--pt)) solid var(--ui-paper-line); padding: calc(2.5 * var(--mm)); min-block-size: calc(20 * var(--mm)); }
.sign { margin: calc(9 * var(--mm)) 0 0 auto; inline-size: calc(78 * var(--mm)); font-size: calc(8 * var(--pt)); }
.line { border-block-start: calc(.5 * var(--pt)) solid currentColor; padding-block-start: calc(.8 * var(--mm)); margin-block-start: calc(-2 * var(--mm)); }
</style>
