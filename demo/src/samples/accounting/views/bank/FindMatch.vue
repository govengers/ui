<script setup lang="ts">
// The proposal is not right, or there is none: choose the documents this money belongs to, an account
// for it, or the account of our own it went to.
import { computed, ref, toRef } from 'vue'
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
import { useFind } from './find'
import PaneForm from '../../parts/PaneForm.vue'

const props = defineProps<{
  line: Line
  /** There is no proposal to go back to: the line opens with this form, and the other way is to ask. */
  first?: boolean
  quiet?: boolean
}>()
const emit = defineEmits<{ done: []; back: []; ask: [] }>()
const { t } = useI18n()
const { money, date } = useWords()
const { placeWith } = useBankActs()
const { options, taxFor } = useAccountOptions()

const incoming = computed(() => props.line.amount >= 0)
const way = ref('documents')
const ways = computed(() => [
  { value: 'documents', label: t(incoming.value ? 'accounting.bank.find.invoices' : 'accounting.bank.find.bills') },
  { value: 'account', label: t('accounting.bank.find.account') },
  { value: 'transfer', label: t('accounting.bank.find.transfer') },
])

const { text, given, chosen, restFor, restIs, shown, all, missing, short, match } = useFind(toRef(props, 'line'))
const rests = computed(() => (['open', 'discount', 'fee'] as const).filter((value) => value !== 'fee' || incoming.value).map((value) => ({ value, label: t(`accounting.bank.find.${{ open: 'leftOpen', discount: 'leftDiscount', fee: 'leftFee' }[value]}`) })))

const account = ref<string | number | null>(null)
const between = ref('1730')
const own = computed(() => [{ value: '1730', label: t('accounting.bank.find.card') }, { value: '1000', label: t('accounting.bank.find.cash') }])

function chosenMatch(): Match | undefined {
  if (way.value === 'documents') return match()
  const no = way.value === 'transfer' ? between.value : String(account.value ?? '')
  if (no === '') return undefined
  const tax = way.value === 'transfer' ? 'none' : taxFor(no, props.line.amount)
  return { kind: 'account', no, text: props.line.party, ...(tax === 'none' ? {} : { tax }) }
}
</script>

<template>
  <PaneForm :title="t('accounting.bank.find.title')" :submit-label="t('accounting.bank.find.place')" action="placeLine" :quiet="quiet" :send="() => placeWith(line, chosenMatch())" @done="emit('done')" @back="emit('back')">
    <Tabs v-model="way" :items="ways" size="sm" :label="t('accounting.bank.find.title')" />
    <template v-if="way === 'documents'">
      <Input v-if="all.length > 5" v-model="text" type="search" name="find" :aria-label="t(incoming ? 'accounting.bank.find.filterInvoices' : 'accounting.bank.find.filterBills')" :placeholder="t(incoming ? 'accounting.bank.find.filterInvoices' : 'accounting.bank.find.filterBills')">
        <template #prefix><Icon name="search" /></template>
      </Input>
      <ul v-if="shown.length > 0" class="choices">
        <li v-for="choice in shown" :key="choice.id">
          <Checkbox v-model="chosen" :value="choice.id" name="documents" :description="`${choice.name}, ${choice.id in given ? t('accounting.bank.find.open', { amount: money(Math.abs(choice.open)) }) : t('accounting.bank.find.due', { date: date(choice.due) })}`">{{ choice.number }}</Checkbox>
          <Field v-if="choice.id in given" class="given" :label="t('accounting.bank.find.given', { number: choice.number })" hide-label><MoneyInput v-model="given[choice.id]!" :name="`given:${choice.number}`" size="sm" hide-currency required :min="1" :max="Math.abs(choice.open)" :rest="restFor(choice.id)" /></Field>
          <span v-else class="figure">{{ money(choice.open) }}</span>
          <!-- Where it was ticked, so that nobody misses the question. -->
          <Field v-if="short?.id === choice.id" class="rest" :label="t('accounting.bank.find.left', { number: short.number, amount: money(Math.abs(short.remains)) })" group>
            <RadioGroup v-model="restIs" name="rest" :options="rests" />
          </Field>
        </li>
      </ul>
      <p v-else class="none">{{ all.length === 0 ? t('accounting.bank.find.nothingOpen') : t('accounting.bank.find.none', { text }) }}</p>
    </template>
    <Field v-else-if="way === 'account'" :label="t('accounting.bank.find.accountField')" :hint="incoming ? t('accounting.bank.find.accountHint') : t('accounting.bank.find.noDocument')">
      <Combobox v-model="account" name="account" :options="options" />
    </Field>
    <Field v-else :label="t('accounting.bank.find.between')" group><RadioGroup v-model="between" name="transfer" :options="own" /></Field>
    <template v-if="way === 'documents'" #sum><p class="left" aria-live="polite"><span>{{ t('accounting.bank.find.unplaced') }}</span><span class="figure">{{ money(missing) }}</span></p></template>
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
