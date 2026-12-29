<script setup lang="ts">
// An entry put right the way one thinks about it: what was paid stands, and against it stand accounts,
// each with its tax and the amount on the paper. What is left is counted, net amounts and tax
// follow. In an open month it changes the entry; once the month is filed it writes the right one beside
// the reversal.
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ActionBar from '../../../../../ui/ActionBar/ActionBar.vue'
import Button from '../../../../../ui/Button/Button.vue'
import Combobox from '../../../../../ui/Combobox/Combobox.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import MoneyInput from '../../../../../ui/MoneyInput/MoneyInput.vue'
import Select from '../../../../../ui/Select/Select.vue'
import Checkbox from '../../../../../ui/Checkbox/Checkbox.vue'
import { useSubmit } from '../../../../../ui/submit'
import { askedBy, useEntryActs } from '../acts/entries'
import { accountOf } from '../state/derived'
import { sum } from '../rules/money'
import { owedTo, partsOf, postParts, type Part } from '../rules/parts'
import type { Entry, Tax } from '../rules/types'
import { taxMonthOf } from '../rules/vat'
import { useAccountOptions } from './accounts'
import { correctionOf, dropCorrection, keepCorrection, type Draft } from './corrections'
import EntryTable from './EntryTable.vue'
import { forgetsRefusal } from './refusal'
import { useWords } from './words'

const props = defineProps<{
  entry: Entry
  /** The month is filed: a mirrored entry of today takes this one back. */
  reversing: boolean
}>()
const emit = defineEmits<{ done: []; back: [] }>()
const { t } = useI18n()
const { money, account, person, month } = useWords()
const { changeEntry, reverseEntry } = useEntryActs()

const { kept, parts } = partsOf(props.entry.postings)
const { options } = useAccountOptions(() => parts[0]?.no)
const target = owedTo(kept)
let made = 0
const draft = (part?: Part): Draft => ({ key: made++, no: part?.no ?? null, tax: part?.tax ?? 'none', amount: part ? side(part.amount) : null })
/** Income stands in credit: the form shows amounts as the paper does, without a sign. */
const way = target < 0 ? -1 : 1
function side(amount: number): number { return amount === 0 ? 0 : amount * way }
const asks = askedBy(props.entry.id)
// Who asks wants it taken apart: the second account is there already.
const fresh = (): Draft[] => [...parts.map(draft), ...(asks && parts.length === 1 ? [draft()] : [])]
const begun = correctionOf(props.entry)
/** What stands here was typed on an earlier visit. */
const goesOn = ref(begun !== undefined)
const rows = ref<Draft[]>(begun ? begun.rows.map(({ no, tax, amount }) => ({ key: made++, no, tax, amount })) : fresh())

const left = computed(() => side(target) - sum(rows.value.map(({ amount }) => amount ?? 0)))
const taxes = computed(() => (way < 0 ? ['U19', 'U7', 'IGL', 'none'] : ['V19', 'V7', 'none']) as Tax[])
/** Tax on both sides goes with the account and with nothing else. */
const taxOptions = (row: Draft) => [...new Set([...taxes.value, row.tax])].map((tax) => ({ value: tax, label: t(`accounting.tax.${tax}`) }))
function choose(row: Draft, no: string | number | null): void {
  row.no = no === null ? null : String(no)
  const usual = accountOf(row.no ?? '')?.tax
  row.tax = usual && (taxes.value.includes(usual) || usual === 'IGE' || usual === 'RC') ? usual : 'none'
}
const list = useTemplateRef<HTMLElement>('list')
function add(): void {
  rows.value.push(draft())
  setTimeout(() => list.value?.querySelector<HTMLInputElement>('li:last-child input')?.focus())
}

const first = useTemplateRef<HTMLElement>('first')
// To the amount that is to be divided, else to what comes first: the decision, or the account that is wrong.
onMounted(() => (!props.reversing && asks ? list.value : first.value)?.querySelector<HTMLInputElement>(!props.reversing && asks ? '.amount input' : 'input')?.focus())

const wanted = computed((): Part[] => rows.value.filter((row) => row.no !== null || row.amount !== null).map((row) => ({ no: row.no ?? '', tax: row.tax, amount: (row.amount ?? 0) * way })))
const postings = computed(() => (left.value === 0 && wanted.value.every(({ no, amount }) => no !== '' && amount !== 0) ? postParts(kept, wanted.value) : undefined))
const onBank = kept.some(({ no }) => no === '1200')
/** Money that left the bank did leave it: then the right entry has to follow at once. */
const right = ref(begun?.right ?? (onBank || asks !== undefined))
// Looking at another entry, or at the invoice it is about, loses nothing of it.
watch([rows, right], () => keepCorrection(props.entry, { rows: rows.value, right: right.value }), { deep: true })
async function startOver(): Promise<void> {
  rows.value = fresh()
  goesOn.value = false
  clear()
  await nextTick()
  dropCorrection(props.entry.id)
  first.value?.querySelector('input')?.focus()
}
const submission = useSubmit(async () => {
  if (props.reversing) await reverseEntry(props.entry, right.value ? { kept, parts: wanted.value } : undefined)
  else await changeEntry(props.entry, kept, wanted.value)
  dropCorrection(props.entry.id)
  emit('done')
})
const { form, busy, error, errors, clear } = submission
forgetsRefusal(submission, () => [rows.value, right.value])
/** The accounts after it move up, and what was said about their fields goes by the place. */
function remove(index: number): void {
  rows.value.splice(index, 1)
  clear()
}
</script>

<template>
  <form ref="first" class="entry-form" v-bind="form" :aria-label="t(reversing ? 'accounting.entry.reverse' : 'accounting.entry.change')" @keydown.escape.stop.prevent="emit('back')">
    <template v-if="reversing">
      <p class="what">{{ t('accounting.entry.form.reverseText', { month: month(taxMonthOf(entry)) }) }}</p>
      <Checkbox v-if="!onBank" v-model="right" name="right" :label="t('accounting.entry.form.right')" />
    </template>
    <template v-if="!reversing || right">
      <p v-if="goesOn" class="note">{{ t('accounting.entry.form.goesOn') }} <button type="button" class="link" @click="startOver()">{{ t('accounting.entry.form.startOver') }}</button></p>
      <p class="against">{{ t('accounting.entry.form.change', { amount: money(side(target)) }) }}</p>
      <ol ref="list" class="parts">
        <li v-for="(row, index) in rows" :key="row.key">
          <Field class="account" :label="rows.length === 1 ? t('accounting.entry.form.account') : t('accounting.entry.form.part', { n: index + 1 })" :error="errors[`parts.${index}.account`]"><Combobox :model-value="row.no" :name="`parts.${index}.account`" :options="options" required @update:model-value="choose(row, $event)" /></Field>
          <Button v-if="rows.length > 1" class="remove" variant="ghost" :label="t('accounting.entry.form.remove', { account: row.no ? account(row.no) : t('accounting.entry.form.part', { n: index + 1 }) })" @click="remove(index)"><template #icon><Icon name="x" /></template></Button>
          <Field :label="t('accounting.entry.form.tax')"><Select v-model="row.tax" :name="`parts.${index}.tax`" :options="taxOptions(row)" /></Field>
          <Field class="amount" :label="t('accounting.entry.form.amount')" :error="errors[`parts.${index}.amount`]"><MoneyInput v-model="row.amount" :name="`parts.${index}.amount`" :rest="row.amount === null && left !== 0 ? left : undefined" :rest-label="t('accounting.entry.form.rest')" required /></Field>
        </li>
      </ol>
      <div class="sum">
        <Button size="sm" variant="ghost" @click="add()"><template #icon><Icon name="plus" /></template>{{ t('accounting.entry.form.add') }}</Button>
        <p class="left" :data-open="left !== 0 || undefined">{{ t('accounting.entry.form.open') }} <span class="figure">{{ money(left) }}</span></p>
      </div>
      <EntryTable v-if="postings" :postings="postings" :title="t('accounting.entry.title')" />
      <p v-if="asks" class="note">{{ t('accounting.entry.form.answers', { person: person(asks) }) }}</p>
    </template>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <ActionBar>
      <Button variant="ghost" @click="emit('back')">{{ t('accounting.bank.find.back') }}</Button>
      <Button type="submit" variant="primary" :data-action="reversing ? 'reverseEntry' : 'changeEntry'" :loading="busy">{{ t(reversing ? (right ? 'accounting.entry.form.reverseWrite' : 'accounting.entry.form.reverse') : 'accounting.entry.form.save') }}</Button>
    </ActionBar>
  </form>
</template>

<style scoped>
.link { all: unset; cursor: pointer; color: var(--ui-link); text-decoration: underline; }
.link:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
@media (pointer: coarse) { .link { display: inline-flex; align-items: center; min-height: var(--ui-touch-min); margin-block: calc((1lh - var(--ui-touch-min)) / 2); } }
.entry-form { display: grid; gap: var(--ui-space-4); }
.entry-form p { margin: 0; }
.what, .note { color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.against { font-weight: var(--ui-weight-semibold); }
.parts { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--ui-space-5); }
.parts > li { display: grid; grid-template-columns: minmax(10rem, 1fr) minmax(0, 1fr) auto; gap: var(--ui-space-3); align-items: start; }
/* Beside the field, not beside its label or what is said under it. */
.remove { margin-block-start: calc(1.5 * var(--ui-text-sm) + var(--ui-space-1)); }
.account { grid-column: 1 / 3; }
.parts > li:not(:has(.remove)) > .account { grid-column: 1 / -1; }
.amount { grid-column: 2 / -1; }
.sum { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-3); }
.left { color: var(--ui-muted); }
.left[data-open] { color: var(--ui-ink); font-weight: var(--ui-weight-medium); }
.figure { margin-inline-start: var(--ui-space-2); font-family: var(--ui-font-figures); }
.error { color: var(--ui-danger); font-size: var(--ui-text-sm); }
</style>
