<script setup lang="ts">
// One bill beside a list: where it stands and what can be done about it now, what happened so far, the
// entry behind it, and its paper. For the views that show bills which are checked.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import PagePaper from '../../../../../../ui/blocks/PageViewer/PagePaper.vue'
import Button from '../../../../../../ui/Button/Button.vue'
import { useBillActs } from '../../acts/bills'
import { onStatement } from '../../commands/bills'
import Field from '../../../../../../ui/Field/Field.vue'
import EntryTable from '../../parts/EntryTable.vue'
import DocumentPaper from '../../parts/papers/DocumentPaper.vue'
import { pageOf } from '../../parts/papers/page'
import { useWords } from '../../parts/words'
import { billGross } from '../../rules/posting'
import type { Bill, BillField } from '../../rules/types'
import { placeOf } from '../../parts/places'
import { books } from '../../state/books'
import { bankingDay, billState, daysLate, entryFor, notesOn, paymentOf, reversalFor, supplierOf } from '../../state/derived'
import { billHistory, type BillHappened } from '../../state/history'
import PayDay from './PayDay.vue'

const props = defineProps<{ bill: Bill }>()
const { t } = useI18n()
const { money, date, due, time, account, person } = useWords()
const { reopenBill, cancelOrders } = useBillActs()

const state = computed(() => billState(props.bill))
const history = computed(() => billHistory(props.bill))
const order = computed(() => books.orders[props.bill.id])
const document = computed(() => ({ kind: 'bill' as const, id: props.bill.id, row: props.bill }))
const late = computed(() => state.value === 'approved' && props.bill.via === undefined && daysLate(props.bill.due) > 0)
/** Under the amount: one sentence about where it stands. */
const stands = computed(() => {
  if (state.value === 'returned') return t('accounting.bills.returned.title', { time: time(notesOn('bills', props.bill.id).at(-1)?.at ?? '') })
  if (state.value === 'check') return t('accounting.bills.detail.check')
  if (state.value === 'reversed') return t('accounting.bills.detail.reversed', { date: date(reversalFor(props.bill.id)!.date) })
  if (state.value === 'paid') return t('accounting.bills.detail.paid', { date: date(history.value.at(-1)!.on) })
  if (onStatement(props.bill.id)) return t('accounting.bills.detail.moved')
  if (order.value) return t('accounting.bills.detail.ordered', { date: date(order.value.on) })
  if (props.bill.via === 'debit') return t('accounting.bills.detail.debit', { date: date(bankingDay(props.bill.due)) })
  return `${late.value ? `${due(props.bill.due)}, ` : ''}${t('accounting.bills.detail.toPay', { date: date(paymentOf(props.bill).on) })}`
})
const says = (each: BillHappened): string => (each.what === 'came' ? t(`accounting.bills.detail.happened.came.${each.from}`)
  : t(`accounting.bills.detail.happened.${each.what}`, { ...('amount' in each ? { amount: money(each.amount) } : {}), ...(each.what === 'ordered' ? { date: date(each.to) } : {}) }))

const saves = computed(() => {
  const { saved } = paymentOf(props.bill)
  return props.bill.discount && saved > 0 ? t('accounting.bills.detail.saves', { amount: money(saved), date: date(props.bill.discount.until) }) : undefined
})

/** What was approved otherwise than the paper has it. */
const write = (field: BillField, value: string | number): string => (typeof value === 'number' ? money(value) : field === 'date' || field === 'due' ? date(value) : field === 'account' ? account(value) : field === 'supplier' ? (supplierOf(value)?.name ?? value) : value)
const corrected = computed(() => (Object.entries(props.bill.read ?? {}) as [BillField, string | number][]).map(([field, was]) => ({
  field, label: t(`accounting.bills.field.${field === 'vat' ? 'vatShort' : field}`), now: write(field, props.bill[field]), was: field === 'due' && props.bill.reading?.noDue ? t('accounting.bills.detail.readNone') : t('accounting.bills.detail.read', { was: write(field, was) }),
})))
/** What is booked for it now. Once its month was filed that may be another entry than the first one. */
const entry = computed(() => entryFor(props.bill.id))
</script>

<template>
  <div class="bill">
    <div class="head">
      <p class="figure ui-display">{{ money(billGross(bill)) }}</p>
      <p :data-late="late || undefined">{{ stands }}</p>
      <p class="about">{{ bill.text }}</p>
    </div>
    <Field v-if="state === 'approved' && bill.via === undefined && !onStatement(bill.id)" class="day-field" :label="t('accounting.pay.column.payOn')" :hint="saves"><PayDay :bill="bill" /></Field>
    <div v-if="state !== 'paid' && state !== 'reversed'" class="acts">
      <Button v-if="state === 'check' || state === 'returned'" :variant="state === 'check' ? 'primary' : 'secondary'" :to="placeOf.bills(bill.id)">{{ t('accounting.bills.detail.toCheck') }}</Button>
      <Button v-else-if="order" data-action="cancelOrder" @click="cancelOrders([bill.id])">{{ t('accounting.bills.detail.cancelOrder') }}</Button>
      <Button v-else-if="!onStatement(bill.id)" data-action="reopenBill" @click="reopenBill(bill.id)">{{ t('accounting.bills.detail.reopen') }}</Button>
    </div>
    <section v-if="history.length > 0">
      <h3>{{ t('accounting.bills.detail.history') }}</h3>
      <ol class="history">
        <li v-for="(each, index) in history" :key="index">
          <span class="day">{{ date(each.on) }}</span>
          <span>{{ says(each) }}<template v-if="each.what === 'paid' && each.from">, <RouterLink :to="placeOf.lines(each.from)">{{ t('accounting.bills.detail.happened.fromBank') }}</RouterLink></template><template v-if="each.by">, {{ person(each.by) }}</template></span>
        </li>
      </ol>
    </section>
    <section v-if="corrected.length > 0">
      <h3>{{ t('accounting.bills.detail.facts') }}</h3>
      <dl class="history"><div v-for="each in corrected" :key="each.field"><dt class="day">{{ each.label }}</dt><dd>{{ each.now }}. {{ each.was }}.</dd></div></dl>
    </section>
    <section v-if="entry" class="entry">
      <EntryTable :postings="entry.postings" :title="t('accounting.bills.detail.entry')" />
      <p v-if="entry.source === 'correction'">{{ t('accounting.bills.detail.replaced', { date: date(entry.date) }) }}</p>
    </section>
    <PagePaper :page="pageOf(document)"><DocumentPaper :document="document" /></PagePaper>
  </div>
</template>

<style scoped>
.bill { display: grid; gap: var(--ui-space-6); }
.head p { margin: 0; color: var(--ui-ink-2); }
.head .figure { font-size: var(--ui-text-2xl); line-height: var(--ui-leading-tight); color: var(--ui-ink); }
.head [data-late] { color: var(--ui-danger); }
.head .about { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.day-field { max-inline-size: 16rem; }
.acts { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
h3 { margin: 0 0 var(--ui-space-2); font-family: var(--ui-font-sans); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-semibold); }
.entry { display: grid; gap: var(--ui-space-2); }
.entry p { margin: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.history { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--ui-space-1); font-size: var(--ui-text-sm); }
.history > * { display: grid; grid-template-columns: 6.5rem minmax(0, 1fr); }
.history dd { margin: 0; }
.day { color: var(--ui-muted); }
</style>
