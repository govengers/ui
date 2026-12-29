<script setup lang="ts">
// The proposal is not right, or there is none: choose the documents this money belongs to, an account
// for it, or the account of our own it went to.
import { computed, toRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../../ui/Button/Button.vue'
import Checkbox from '../../../../../../ui/Checkbox/Checkbox.vue'
import Combobox from '../../../../../../ui/Combobox/Combobox.vue'
import Field from '../../../../../../ui/Field/Field.vue'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../../ui/Input/Input.vue'
import MoneyInput from '../../../../../../ui/MoneyInput/MoneyInput.vue'
import RadioGroup from '../../../../../../ui/RadioGroup/RadioGroup.vue'
import Tabs from '../../../../../../ui/Tabs/Tabs.vue'
import { useBankActs } from '../../acts/bank'
import { useAccountOptions } from '../../parts/accounts'
import { useWords } from '../../parts/words'
import type { Line, Match } from '../../rules/types'
import { shareOf } from '../../state/reason'
import { forgetDraft, useFind, type Choice } from './find'
import PaneForm from '../../parts/PaneForm.vue'

const props = defineProps<{
  line: Line
  /** There is no proposal to go back to: the line opens with this form, and the other way is to ask. */
  first?: boolean
  quiet?: boolean
}>()
const emit = defineEmits<{ done: []; back: []; ask: [] }>()
const { t } = useI18n()
const { money, date, percent } = useWords()
const { reconcileWith } = useBankActs()
const { options, taxFor } = useAccountOptions()

const incoming = computed(() => props.line.amount >= 0)
const ways = computed(() => [
  { value: 'documents', label: t(incoming.value ? 'accounting.bank.find.invoices' : 'accounting.bank.find.bills') },
  { value: 'account', label: t('accounting.bank.find.account') },
  { value: 'transfer', label: t('accounting.bank.find.transfer') },
])

const { draft, given, chosen, restFor, shown, all, missing, short, match } = useFind(toRef(props, 'line'))
/** How much of the document a discount would be: 2 % is one that was agreed, 58 % is a gift. */
const waived = computed(() => (short.value ? t('accounting.bank.find.leftPercent', { percent: percent(shareOf(short.value.remains, short.value.open)) }) : undefined))
const rests = computed(() => (['open', 'discount', 'fee'] as const).filter((value) => value !== 'fee' || incoming.value).map((value) => ({ value, label: t(`accounting.bank.find.${{ open: 'leftOpen', discount: 'leftDiscount', fee: 'leftFee' }[value]}`), ...(value === 'discount' ? { description: waived.value } : {}) })))

const own = computed(() => [{ value: '1730', label: t('accounting.bank.find.card') }, { value: '1000', label: t('accounting.bank.find.cash') }])

const aboutOf = ({ of, id, name, date: day, open }: Choice): string => (of === 'receipt' ? t('accounting.bank.find.scanned', { date: date(day) }) : `${name}, ${id in given.value ? t('accounting.bank.find.open', { amount: money(Math.abs(open)) }) : t('accounting.bank.find.due', { date: date(day) })}`)
function chosenMatch(): Match | undefined {
  const { way, between, account } = draft.value
  if (way === 'documents') return match()
  const no = way === 'transfer' ? between : String(account ?? '')
  if (no === '') return undefined
  const tax = way === 'transfer' ? 'none' : taxFor(no, props.line.amount)
  return { kind: 'account', no, text: props.line.party, ...(tax === 'none' ? {} : { tax }) }
}
async function confirm(): Promise<void> {
  await reconcileWith(props.line, chosenMatch())
  forgetDraft(props.line.id)
}
</script>

<template>
  <PaneForm :title="t('accounting.bank.find.title')" :submit-label="t('accounting.bank.confirm')" action="reconcileLine" :quiet="quiet" :send="confirm" :about="[line.id, draft.way, chosenMatch()]" @done="emit('done')" @back="emit('back')">
    <template #default="{ errors }">
      <Tabs v-model="draft.way" :items="ways" size="sm" :label="t('accounting.bank.find.title')" />
      <template v-if="draft.way === 'documents'">
        <!-- Enter looks for something here and confirms nothing. What is searched keeps its field, however few are left. -->
        <Input v-if="all.length > 5 || draft.text !== ''" v-model="draft.text" type="search" name="find" @keydown.enter.exact="$event.isComposing || $event.preventDefault()" :aria-label="t(incoming ? 'accounting.bank.find.filterInvoices' : 'accounting.bank.find.filterBills')" :placeholder="t(incoming ? 'accounting.bank.find.filterInvoices' : 'accounting.bank.find.filterBills')">
          <template #prefix><Icon name="search" /></template>
        </Input>
        <ul v-if="shown.length > 0" class="choices">
          <li v-for="choice in shown" :key="choice.id">
            <Checkbox v-model="chosen" :value="choice.id" name="documents" :description="aboutOf(choice)">{{ choice.of === 'receipt' ? t('accounting.bank.pays.receipt', { text: choice.number }) : choice.number }}</Checkbox>
            <Field v-if="choice.of !== 'receipt' && choice.id in given" class="given" :label="t('accounting.bank.find.given', { number: choice.number })" hide-label :error="errors[`given:${choice.number}`]"><MoneyInput v-model="given[choice.id]!" :name="`given:${choice.number}`" size="sm" hide-currency required :min="1" :max="Math.abs(choice.open)" :rest="restFor(choice.id)" /></Field>
            <span v-else class="figure">{{ money(choice.open) }}</span>
            <!-- Where it was ticked, so that nobody misses the question. -->
            <Field v-if="short?.id === choice.id" class="rest" :label="t('accounting.bank.find.left', { number: short.number, amount: money(Math.abs(short.remains)) })" group>
              <RadioGroup v-model="draft.restIs" name="rest" :options="rests" />
            </Field>
          </li>
        </ul>
        <p v-else class="none">{{ all.length === 0 ? t('accounting.bank.find.nothingOpen') : t('accounting.bank.find.none', { text: draft.text }) }}</p>
      </template>
      <Field v-else-if="draft.way === 'account'" :label="t('accounting.bank.find.accountField')" :hint="incoming ? t('accounting.bank.find.accountHint') : t('accounting.bank.find.noDocument')">
        <Combobox v-model="draft.account" name="account" :options="options" />
      </Field>
      <Field v-else :label="t('accounting.bank.find.between')" group><RadioGroup v-model="draft.between" name="transfer" :options="own" /></Field>
    </template>
    <template v-if="draft.way === 'documents'" #sum><p class="left" aria-live="polite"><span>{{ t('accounting.bank.find.unreconciled') }}</span><span class="figure">{{ money(missing) }}</span></p></template>
    <template v-if="first" #other><Button variant="ghost" data-opens="askAboutLine" @click="emit('ask')">{{ t('accounting.bank.ask') }}</Button></template>
  </PaneForm>
</template>

<style scoped>
.choices { list-style: none; margin: 0; padding: 0; border-block: var(--ui-border-width) solid var(--ui-border); }
.choices li { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: var(--ui-space-3); align-items: baseline; padding-block: var(--ui-space-1); }
.choices li + li { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
/* The amount stands where the open one stood, so that the column of figures keeps its edge. */
.given { inline-size: 9.5rem; }
.figure { font-family: var(--ui-font-figures); white-space: nowrap; }
.none { margin: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.rest { grid-column: 1 / -1; padding-block: var(--ui-space-2); padding-inline-start: calc(var(--ui-icon-md) + var(--ui-space-2)); }
.left { flex: 1 0 100%; margin: 0; display: flex; justify-content: space-between; font-weight: var(--ui-weight-medium); }
</style>
