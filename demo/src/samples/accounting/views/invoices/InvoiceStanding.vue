<script setup lang="ts">
// How an invoice stands: what is still open, since when, and whether the same customer owes more.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useWords } from '../../parts/words'
import { sum } from '../../rules/money'
import { invoiceTotals } from '../../rules/posting'
import type { Invoice } from '../../rules/types'
import { linkTo } from '../../routes'
import { placeOf } from '../../parts/places'
import { arrivedFor, customerOf, daysLate, invoiceState, openInvoicesOf, openOf } from '../../state/derived'
import { historyOf, paidOn } from '../../state/history'

const props = defineProps<{ invoice: Invoice }>()
const { t } = useI18n()
const { money, date, due } = useWords()
const say = (key: string, named: Record<string, string | number> = {}): string => t(`accounting.invoices.detail.${key}`, named)

const state = computed(() => invoiceState(props.invoice))
const open = computed(() => openOf(props.invoice))
const gross = computed(() => invoiceTotals(props.invoice).gross)
/** One sentence about where it stands. */
const stands = computed(() => {
  const { no, cancels, due: day } = props.invoice
  if (no === '') return say('draft')
  if (cancels) return say('cancels', { number: cancels })
  const cancelled = historyOf(props.invoice).find((each) => each.what === 'cancelled')
  if (cancelled?.what === 'cancelled') return say('cancelledBy', { number: cancelled.with })
  if (open.value === 0) return say('settled', { date: date(paidOn(props.invoice) ?? day) })
  return daysLate(day) > 0 ? say('late', { days: due(day), date: date(day) }) : say('due', { date: date(day) })
})
/** It is paid, only the books do not know yet: said before anything else is done about it. */
const arrived = computed(() => {
  const paid = arrivedFor(props.invoice)
  if (!paid) return undefined
  const { line: { match, amount, date: day, id } } = paid
  // What was invoiced and does not come needs its name here, or the money looks short.
  const waived = match?.kind === 'items' && match.items.length === 1 && match.rest ? { why: match.rest.why, less: sum(match.rest.postings.map((posting) => posting.amount)) } : undefined
  const left = open.value - paid.amount
  // One payment for several invoices: here stands what of it is for this one.
  const shared = match?.kind === 'items' && match.items.length > 1
  return {
    text: shared ? say('arrivedShare', { part: money(paid.amount), amount: money(amount), date: date(day) }) : say('arrived', { amount: money(amount), date: date(day) }), to: placeOf.lines(id),
    sum: waived ? say(waived.why === 'fee' ? 'withFee' : 'withDiscount', { less: money(waived.less) }) : left > 0 ? say('thenOpen', { amount: money(left) }) : undefined,
  }
})
/** Before the letter or the call: everything this customer owes. */
const all = computed(() => {
  const rows = openInvoicesOf(props.invoice.customer)
  return open.value === 0 || rows.length < 2 ? undefined : {
    text: t('accounting.invoices.detail.owesInAll', { n: rows.length, amount: money(sum(rows.map((row) => row.open))) }),
    to: linkTo('invoices', {}, { tab: 'open', q: customerOf(props.invoice.customer)?.name ?? '' }),
  }
})
</script>

<template>
  <div class="standing">
    <p class="figure ui-display">{{ money(open || gross) }} <span class="unit">EUR</span></p>
    <p class="stands" :data-late="state === 'overdue' || undefined">{{ stands }}</p>
    <p v-if="open !== 0 && open !== gross" class="more">{{ say('part', { amount: money(gross) }) }}</p>
    <p v-if="arrived" class="more"><RouterLink :to="arrived.to">{{ arrived.text }}</RouterLink><template v-if="arrived.sum">. {{ arrived.sum }}</template></p>
    <p v-if="all" class="more"><RouterLink :to="all.to">{{ all.text }}</RouterLink></p>
  </div>
</template>

<style scoped>
.standing p { margin: 0; }
.figure { font-size: var(--ui-text-2xl); line-height: var(--ui-leading-tight); }
.unit { color: var(--ui-muted); font-family: var(--ui-font-sans); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
.stands { color: var(--ui-ink-2); }
.stands[data-late] { color: var(--ui-danger); }
.more { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.more > a { position: relative; }
@media (pointer: coarse) { .more > a::after { content: ''; position: absolute; inset: calc((var(--ui-touch-min) - 1lh) / -2) calc(-1 * var(--ui-space-2)); } }
</style>
