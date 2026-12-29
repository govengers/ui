<script setup lang="ts">
// What was read from the paper, to be compared and put right, and the entry it becomes. Every field
// belongs to its place on the page. What was typed stays with the document until it is approved.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import type { MarkLink } from '../../../../../../ui/blocks/PageViewer/pages'
import Combobox from '../../../../../../ui/Combobox/Combobox.vue'
import DateField from '../../../../../../ui/DateField/DateField.vue'
import Field from '../../../../../../ui/Field/Field.vue'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../../ui/Input/Input.vue'
import MoneyInput from '../../../../../../ui/MoneyInput/MoneyInput.vue'
import { useSubmit } from '../../../../../../ui/submit'
import { filledIn, lineOfReceipt, postingDay, type BillChange } from '../../commands/bills'
import { useAccountOptions } from '../../parts/accounts'
import EntryTable from '../../parts/EntryTable.vue'
import { placeOf } from '../../parts/places'
import { forgetsRefusal } from '../../parts/refusal'
import { useWords } from '../../parts/words'
import { monthOf, percentOf } from '../../rules/money'
import { billGross, postBill, postReceipt, rateOf } from '../../rules/posting'
import type { Bill, BillField } from '../../rules/types'
import { suppliers } from '../../seed'
import { bankingDay, supplierOf } from '../../state/derived'
import { lastBillOf, lookAt, sameNumber, type Document } from '../../state/documents'
import { typed } from './desk'

const props = defineProps<{ document: Document; link: MarkLink; send: (change: BillChange) => Promise<unknown> }>()
const { t } = useI18n()
const { money, date, month, account, person, say } = useWords()

const bill = computed(() => (props.document.kind === 'bill' ? props.document.row : undefined))
const change = computed((): BillChange => typed[props.document.id] ?? {})
/** The row as it would be posted now. */
const row = computed(() => ({ ...props.document.row, ...(bill.value ? filledIn(bill.value, change.value) : change.value) }) as Bill)
function field<Name extends BillField>(name: Name) {
  return computed({
    get: () => row.value[name] as Bill[Name] | null,
    set: (value) => {
      const { [name]: _, ...rest } = change.value
      const paper = (props.document.row as Bill)[name]
      typed[props.document.id] = value === paper ? rest : { ...rest, [name]: value ?? (typeof paper === 'number' ? 0 : '') }
    },
  })
}
const [no, day, due, net, vat, no_] = [field('no'), field('date'), field('due'), field('net'), field('vat'), field('account')]
/** The account goes along: what the last bill of the chosen one went to, else its usual one. */
const supplier = computed({
  get: () => row.value.supplier as string | null,
  set: (value) => {
    const { supplier: _, account: __, ...rest } = change.value
    const paper = props.document.row as Bill
    typed[paper.id] = value === paper.supplier ? rest : { ...rest, supplier: value ?? '', account: lastBillOf({ ...paper, supplier: value ?? '' })?.account ?? supplierOf(value ?? '')?.account ?? paper.account }
  },
})
const senders = suppliers.map(({ id, name }) => ({ value: id, label: name })).sort((a, b) => a.label.localeCompare(b.label, 'de'))
/** The accounts next to the one the paper is on come first. */
const { options } = useAccountOptions(() => row.value.account)
/** What the paper says, where the field says something else. */
const was = (name: BillField): string | undefined => {
  if (!(name in change.value)) return undefined
  if (name === 'due' && bill.value?.reading?.noDue) return t('accounting.bills.field.wasNone')
  const paper = (props.document.row as Bill)[name]
  return t('accounting.bills.field.was', { was: typeof paper === 'number' ? money(paper) : name === 'date' || name === 'due' ? date(paper) : name === 'account' ? account(paper) : name === 'supplier' ? (supplierOf(paper)?.name ?? paper) : paper })
}

const rate = computed(() => rateOf(row.value.tax))
const total = computed(() => row.value.net + row.value.vat)
const should = computed(() => row.value.net + percentOf(row.value.net, rate.value))
/** Another total than the one on the paper: what was read wrong is put right here, and a slip of the hand is seen before it is posted. */
const apart = computed(() => {
  const more = total.value - billGross(props.document.row)
  return more === 0 ? undefined : t(`accounting.bills.field.${more > 0 ? 'totalMore' : 'totalLess'}`, { was: money(billGross(props.document.row)), apart: money(Math.abs(more)) })
})
const wrong = computed(() => Math.abs(total.value - should.value) > 1)
const look = computed(() => bill.value && lookAt(row.value))
const discount = computed(() => {
  const terms = bill.value?.discount
  return terms && { percent: terms.percent, amount: money(total.value - percentOf(total.value, terms.percent)), until: t('accounting.bills.field.until', { date: date(terms.until) }) }
})
/** What the rate gives, offered where it is more than the cent by which a till rounds. */
const byRate = computed(() => { const vat = percentOf(row.value.net, rate.value); return Math.abs(vat - row.value.vat) > 1 ? vat : undefined })
const usual = computed(() => {
  const last = bill.value && lastBillOf(row.value)
  if (!last) return bill.value && row.value.account === supplierOf(row.value.supplier)?.account ? t('accounting.bills.field.accountFirst') : undefined
  return t(`accounting.bills.field.${last.account === row.value.account ? 'accountLast' : 'accountOther'}`, { date: date(last.date), account: account(last.account) })
})
const postings = computed(() => (props.document.kind === 'bill' ? postBill(row.value) : postReceipt({ ...props.document.row, ...change.value })).postings)
/** Somebody has put a number right and there is one with it, or has said that this is another bill with the same one. */
const known = computed(() => {
  const same = bill.value && (bill.value.another || 'no' in change.value || 'supplier' in change.value) ? sameNumber(row.value) : undefined
  return same && t('accounting.bills.field.known', { number: same.no, date: date(same.date), amount: money(billGross(same)) })
})
/** The day is not from the paper, but somebody has asked. */
const dueFrom = computed(() => {
  const { noDue, dueFrom: from } = bill.value?.reading ?? {}
  return noDue && from ? t('accounting.bills.field.dueFrom', { person: person(from).split(' ')[0]! }) : undefined
})
const late = computed(() => postingDay(row.value) !== row.value.date)
const line = computed(() => (props.document.kind === 'receipt' ? lineOfReceipt(props.document.id) : undefined))

const root = ref<HTMLElement | null>(null)
const submission = useSubmit(() => {
  // The refusal stands under the amounts already: the way on is the field, and nothing is sent.
  if (wrong.value) {
    root.value?.querySelector<HTMLElement>('[name="vat"]')?.focus()
    return Promise.reject(new DOMException('wrong', 'AbortError'))
  }
  return props.send(change.value)
})
const { form, busy, error, errors } = submission
forgetsRefusal(submission, () => change.value)
/** Why it was not approved: said over the button, for the end of the form may be out of sight. */
const failed = computed(() => (wrong.value ? '' : error.value))
defineExpose({ submit: () => { (root.value as HTMLFormElement | null)?.requestSubmit() }, busy, failed })
</script>

<template>
  <form ref="root" class="fields" v-bind="form">
    <template v-if="bill">
      <Field v-bind="link.of('supplier')" class="whole supplier" :label="t('accounting.bills.field.supplier')" :hint="was('supplier')" :error="errors['supplier']"><Combobox required v-model="supplier" name="supplier" :options="senders" /></Field>
      <Field v-bind="link.of('no')" class="half no" :label="t('accounting.bills.field.no')" :hint="was('no')" :error="errors['no']"><Input required v-model="no" name="no" /></Field>
      <Field v-bind="link.of('date')" class="half date" :label="t('accounting.bills.field.date')" :hint="was('date')" :error="errors['date']"><DateField region="de" required v-model="day" name="date" /></Field>
      <p v-if="known" class="note look" role="status"><Icon name="triangle-exclamation-point" size="sm" /><span>{{ known }}</span></p>
    </template>
    <Field v-bind="link.of('net')" class="net" :label="t('accounting.bills.field.net')" :hint="was('net')" :error="errors['net']"><MoneyInput required v-model="net" name="net" hide-currency /></Field>
    <Field v-bind="link.of('vat')" class="vat" :label="t('accounting.bills.field.vat', { rate })" :hint="was('vat')" :error="errors['vat']"><MoneyInput required v-model="vat" name="vat" hide-currency :rest="byRate" :rest-label="t('accounting.bills.field.rate', { rate })" /></Field>
    <div v-bind="link.of('total')" class="total">
      <span class="name">{{ t('accounting.bills.field.total') }}</span>
      <output class="sum" name="total">{{ money(total) }}</output>
    </div>
    <p v-if="wrong" class="note wrong" role="status"><Icon name="circle-exclamation-point" size="sm" /><span>{{ t('accounting.refused.totalWrong', { should: money(should) }) }}</span></p>
    <p v-else-if="apart" class="note look" role="status"><Icon name="triangle-exclamation-point" size="sm" /><span>{{ apart }}</span></p>
    <p v-if="look?.key === 'price'" v-bind="link.of('price')" class="note look"><Icon name="triangle-exclamation-point" size="sm" /><span>{{ say('accounting.bills.look', look.named?.['qty'] === 0 ? { ...look, key: 'prices' } : look) }}</span></p>
    <template v-if="bill">
      <Field v-bind="link.of('due')" :class="['due', discount ? 'half' : 'whole alone']" :label="t('accounting.bills.field.due')" :hint="was('due') ?? dueFrom" :warning="look?.key === 'noDue' && !('due' in change) ? say('accounting.bills.look', look) : undefined" :error="errors['due']"><DateField region="de" required v-model="due" name="due" :min="row.date" /></Field>
      <div v-if="discount" v-bind="link.of('discount')" class="half given">
        <span class="name">{{ t('accounting.bills.field.discount', { percent: discount.percent }) }}</span>
        <span class="value"><b>{{ discount.amount }}</b> {{ discount.until }}</span>
      </div>
    </template>
    <Field class="whole account" :label="t('accounting.bills.field.account')" :hint="usual" :error="errors['account']"><Combobox required v-model="no_" name="account" :options="options" /></Field>

    <div class="whole becomes">
      <EntryTable :postings="postings" :title="t('accounting.bills.entry')" />
      <p v-if="late" class="note"><Icon name="lock" size="sm" /><span>{{ t('accounting.bills.entryLate', { month: month(monthOf(row.date)), date: date(postingDay(row)) }) }}</span></p>
      <p v-if="bill?.via === 'debit'" class="note">{{ t('accounting.bills.debit', { date: date(bankingDay(row.due)) }) }}</p>
      <p v-if="document.kind === 'receipt'" class="note">
        <template v-if="line">{{ t('accounting.bills.receipt.line', { date: date(line.date), party: line.party, amount: money(line.amount) }) }} <RouterLink :to="placeOf.lines(line.id)">{{ t('accounting.bills.receipt.toBank') }}</RouterLink></template>
        <template v-else>{{ t('accounting.bills.receipt.none') }}</template>
      </p>
    </div>
  </form>
</template>

<style scoped>
.fields { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: var(--ui-space-4) var(--ui-space-3); align-items: start; }
.whole { grid-column: 1 / -1; }
.half { grid-column: span 6; min-width: 0; }
.net { grid-column: span 4; }
.vat { grid-column: span 5; }
.total { grid-column: span 3; }
.alone :deep(.ui-date-field) { max-inline-size: calc(50% - var(--ui-space-3) / 2); }
.total, .given { display: grid; gap: var(--ui-space-1); }
.total { justify-items: end; }
.name { font-size: var(--ui-text-sm); font-weight: var(--ui-weight-medium); line-height: var(--ui-leading); }
.sum { display: flex; align-items: center; min-height: var(--ui-control-h); font-family: var(--ui-font-figures); font-size: var(--ui-text-lg); font-weight: var(--ui-weight-semibold); border-block-end: calc(3 * var(--ui-border-width)) double var(--ui-ink); }
.note { grid-column: 1 / -1; display: flex; gap: var(--ui-space-2); margin: 0; font-size: var(--ui-text-sm); color: var(--ui-ink-2); }
.note > .ui-icon { flex: none; margin-block-start: .15em; }
.note:not(:has(> .ui-icon)) { display: block; }
.value { display: flex; flex-wrap: wrap; align-items: center; column-gap: var(--ui-space-2); min-height: var(--ui-control-h); font-size: var(--ui-text-sm); color: var(--ui-ink-2); }
.value b { font-family: var(--ui-font-figures); font-size: var(--ui-text-md); font-weight: var(--ui-weight-normal); color: var(--ui-ink); }
.look { color: var(--ui-warning-ink); }
.wrong { color: var(--ui-danger); }
.becomes { display: grid; gap: var(--ui-space-2); }
/* Under the paper there is the width for three in a row: what is read, the entry and the button are in one sight. */
@container desk (min-width: 40rem) {
  .fields { grid-auto-flow: dense; }
  .supplier { grid-column: span 5; }
  .no, .net, .vat { grid-column: span 3; }
  /* Off the name beside it, or they read as one: "Total Due". */
  .total { grid-column: span 2; margin-inline-end: var(--ui-space-4); }
  .date, .due, .given { grid-column: span 4; }
  .alone :deep(.ui-date-field) { max-inline-size: none; }
  .fields:has(> .given) > .account { grid-column: span 8; }
}
@container desk (max-width: 26rem) { .sum { font-size: var(--ui-text-md); } }
@container desk (max-width: 24rem) { .half { grid-column: 1 / -1; } }
</style>
