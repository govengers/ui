<script setup lang="ts">
// The bank's statement: day, text, amount, and the balance that came and that stays.
import { computed } from 'vue'
import { company } from '../model/people'
import { printDay, printMoney, printShortDay } from '../papers/print'
import type { StatementSheet } from '../papers/types'
import FootLine from './FootLine.vue'
import Letterhead from './Letterhead.vue'

const props = defineProps<{ sheet: StatementSheet }>()
const closing = computed(() => props.sheet.entries.reduce((sum, { amount }) => sum + amount, props.sheet.opening))
</script>

<template>
  <Letterhead from="deichbank" />
  <div class="body">
    <div class="top">
      <div><p>{{ company.name }}</p><p v-for="line of company.address" :key="line">{{ line }}</p></div>
      <div class="account"><h2 data-block="title">Statement {{ sheet.number }}</h2><p>IBAN {{ company.bank?.iban }}</p><p>Currency EUR</p></div>
    </div>
    <table>
      <thead><tr><th>Day</th><th>Text</th><th class="num">Out</th><th class="num">In</th></tr></thead>
      <tbody>
        <tr class="balance" data-block="opening"><td /><td colspan="2">Balance brought forward</td><td class="num">{{ printMoney(sheet.opening) }}</td></tr>
        <tr v-for="entry of sheet.entries" :key="entry.id" :data-block="entry.id"><td>{{ printShortDay(entry.day) }}</td><td>{{ entry.text }}</td><td class="num">{{ entry.amount < 0 ? printMoney(entry.amount) : '' }}</td><td class="num">{{ entry.amount >= 0 ? printMoney(entry.amount) : '' }}</td></tr>
        <tr class="balance" data-block="closing"><td /><td colspan="2">Balance on {{ printDay(sheet.date) }}</td><td class="num">{{ printMoney(closing) }}</td></tr>
      </tbody>
    </table>
    <p class="small">Please check the statement. Objections reach us within six weeks. Deposits are protected up to 100,000 EUR.</p>
  </div>
  <FootLine from="deichbank" />
</template>

<style scoped>
.top { display: flex; justify-content: space-between; margin-block: calc(6 * var(--mm)) calc(14 * var(--mm)); }
.account { text-align: end; font-size: calc(8.6 * var(--pt)); }
h2 { font-size: calc(15 * var(--pt)); color: var(--sheet-ink); }
table { font-family: "Sheet Mono", monospace; font-size: calc(7.8 * var(--pt)); margin-block-end: calc(8 * var(--mm)); }
th { font-family: var(--sheet-face); color: var(--sheet-ink); border-block-end: calc(1 * var(--pt)) solid var(--sheet-ink); }
td { padding-block: calc(1.5 * var(--mm)); }
.balance td { font-weight: 700; background: #eef3ef; }
.balance td:first-child, td:first-child { padding-inline-start: calc(1.5 * var(--mm)); }
td:last-child, th:last-child { padding-inline-end: calc(1.5 * var(--mm)); }
</style>
