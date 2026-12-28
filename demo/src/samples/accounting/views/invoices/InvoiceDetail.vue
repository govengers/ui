<script setup lang="ts">
// One invoice in the drawer: what is still open and since when, what can be done about it, what
// happened so far, the entry behind it, and the paper the customer has.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import EntryTable from '../../parts/EntryTable.vue'
import InvoicePaper from '../../parts/InvoicePaper.vue'
import { useWords } from '../../parts/words'
import { invoiceTotals } from '../../rules/posting'
import type { Invoice } from '../../rules/types'
import { linkTo } from '../../routes'
import { books } from '../../state/books'
import { daysLate, invoiceState, openOf } from '../../state/derived'
import { historyOf, type Happened } from '../../state/history'

const props = defineProps<{ invoice: Invoice }>()
const { t } = useI18n()
const { money, date, due, person } = useWords()

const state = computed(() => invoiceState(props.invoice))
const open = computed(() => openOf(props.invoice))
const gross = computed(() => invoiceTotals(props.invoice).gross)
const history = computed(() => historyOf(props.invoice))
const entry = computed(() => books.entries[`e-${props.invoice.id}`])
/** Under the figure: one sentence about where it stands. */
const stands = computed(() => {
  const { no, cancels, due: day } = props.invoice
  if (no === '') return t('accounting.invoices.detail.draft')
  if (cancels) return t('accounting.invoices.detail.cancels', { number: cancels })
  const cancelled = history.value.find((each) => each.what === 'cancelled')
  if (cancelled?.what === 'cancelled') return t('accounting.invoices.detail.cancelledBy', { number: cancelled.with })
  if (open.value === 0) return t('accounting.invoices.detail.settled')
  return `${daysLate(day) > 0 ? `${due(day)}, ` : ''}${t('accounting.invoices.detail.due', { date: date(day) })}`
})
const says = (each: Happened): string => t(`accounting.invoices.happened.${each.what}`, {
  ...(each.what === 'reminded' ? { level: each.level } : {}), ...(each.what === 'paid' || each.what === 'discount' ? { amount: money(each.amount) } : {}), ...(each.what === 'cancelled' ? { number: each.with } : {}),
})
</script>

<template>
  <div class="invoice">
    <div class="head">
      <p class="figure ui-display">{{ money(open || gross) }}</p>
      <p class="stands" :data-late="state === 'overdue' || undefined">{{ stands }}</p>
      <p v-if="open !== 0 && open !== gross" class="part">{{ t('accounting.invoices.detail.open') }}, {{ t('accounting.invoices.detail.gross') }} {{ money(gross) }}</p>
    </div>
    <slot />
    <section v-if="history.length > 0">
      <h3>{{ t('accounting.invoices.detail.history') }}</h3>
      <ol class="history">
        <li v-for="(each, index) in history" :key="index">
          <span class="day">{{ date(each.on) }}</span>
          <span>{{ says(each) }}<template v-if="each.what === 'paid' && each.from">, <RouterLink :to="linkTo('bank', undefined, { tab: 'placed', line: each.from })!">{{ t('accounting.invoices.happened.fromBank') }}</RouterLink></template><template v-if="each.by">, {{ person(each.by) }}</template></span>
        </li>
      </ol>
    </section>
    <EntryTable v-if="entry" :postings="entry.postings" :title="t('accounting.invoices.detail.entry')" />
    <InvoicePaper :invoice="invoice" />
  </div>
</template>

<style scoped>
.invoice { display: grid; gap: var(--ui-space-6); }
.head p { margin: 0; }
.figure { font-size: var(--ui-text-2xl); line-height: var(--ui-leading-tight); }
.stands { color: var(--ui-ink-2); }
.stands[data-late] { color: var(--ui-danger); }
.part { color: var(--ui-muted); font-size: var(--ui-text-sm); }
h3 { margin: 0 0 var(--ui-space-2); font-family: var(--ui-font-sans); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-semibold); }
.history { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--ui-space-1); font-size: var(--ui-text-sm); }
.history li { display: grid; grid-template-columns: 6.5rem minmax(0, 1fr); }
.day { color: var(--ui-muted); }
</style>
