<script setup lang="ts">
// An entry as a bookkeeper reads it: accounts, debit and credit. With several postings on both sides both
// sums stand over the double rule that says it is closed; else one side is the sum of the other already.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { monthOf, sum } from '../rules/money'
import type { Posting } from '../rules/types'
import { linkTo } from '../routes'
import { useWords } from './words'

const props = defineProps<{
  postings: readonly Posting[]
  /** Heads the table, and names it. */
  title: string
  /** The day of the entry: its accounts open in that month. */
  date?: string
}>()
/** The sheet of an account, with this entry in it. */
const sheetOf = (no: string) => linkTo('reports.account', { no }, props.date ? { period: monthOf(props.date) } : {})
const { t } = useI18n()
const { money, accountName } = useWords()
const rows = computed(() => [...props.postings].sort((a, b) => Number(a.amount < 0) - Number(b.amount < 0)))
/** In a narrow drawer "19 %" goes to the next line as one. */
const nameOf = (no: string): string => accountName(no).replace(/ %/g, '\u00A0%')
const adds = computed(() => [1, -1].every((side) => props.postings.filter(({ amount }) => Math.sign(amount) === side).length > 1))
const debit = computed(() => sum(props.postings.map(({ amount }) => Math.max(amount, 0))))
</script>

<template>
  <table class="entry">
    <thead>
      <tr><th scope="col">{{ title }}</th><th scope="col" class="figure">{{ t('accounting.bank.entry.debit') }}</th><th scope="col" class="figure">{{ t('accounting.bank.entry.credit') }}</th></tr>
    </thead>
    <tbody>
      <tr v-for="(row, index) in rows" :key="index">
        <th scope="row"><span class="no">{{ row.no }}</span><RouterLink :to="sheetOf(row.no)">{{ nameOf(row.no) }}</RouterLink></th>
        <td class="figure">{{ row.amount > 0 ? money(row.amount) : '' }}</td>
        <td class="figure">{{ row.amount < 0 ? money(-row.amount) : '' }}</td>
      </tr>
    </tbody>
    <tfoot v-if="adds">
      <tr><td /><td class="figure"><span class="closed">{{ money(debit) }}</span></td><td class="figure"><span class="closed">{{ money(debit) }}</span></td></tr>
    </tfoot>
  </table>
</template>

<style scoped>
.entry { width: 100%; border-collapse: collapse; font-size: var(--ui-text-sm); }
.entry th, .entry td { padding: var(--ui-space-1) 0; text-align: start; font-weight: var(--ui-weight-normal); vertical-align: baseline; }
.entry thead th { color: var(--ui-muted); border-block-end: var(--ui-border-width) solid var(--ui-border); }
.entry thead th:first-child { color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }
.entry .figure { text-align: end; padding-inline-start: var(--ui-space-3); white-space: nowrap; font-family: var(--ui-font-figures); }
.entry tbody th { color: var(--ui-ink-2); overflow-wrap: anywhere; }
.entry .no { display: inline-block; min-width: 5ch; color: var(--ui-muted); }
.entry tfoot td { padding-block: 0 var(--ui-space-1); }
/* A finger needs more than a line of small text. */
@media (pointer: coarse) { .entry tbody a { display: inline-flex; align-items: center; min-height: var(--ui-control-h); } }
/* One rule over a sum, two under it: the sign that nothing is missing. */
.closed { display: inline-block; padding-block: var(--ui-space-1) 0; border-block-start: var(--ui-border-width) solid var(--ui-ink); border-block-end: calc(3 * var(--ui-border-width)) double var(--ui-ink); }
</style>
