<script setup lang="ts">
// Two short forms around an account: another account for a line that is reconciled, and the rule that
// books such lines from now on.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Combobox from '../../../../../../ui/Combobox/Combobox.vue'
import Field from '../../../../../../ui/Field/Field.vue'
import Input from '../../../../../../ui/Input/Input.vue'
import { useBankActs } from '../../acts/bank'
import { waitingWith } from '../../commands/bank'
import { useAccountOptions } from '../../parts/accounts'
import { wordFor } from '../../rules/match'
import type { Line } from '../../rules/types'
import { books } from '../../state/books'
import PaneForm from '../../parts/PaneForm.vue'

const props = defineProps<{ line: Line; rule: boolean }>()
const emit = defineEmits<{ done: []; back: [] }>()
const { t, locale } = useI18n()
const { addRule, changeLineAccount } = useBankActs()
const { options, taxFor } = useAccountOptions()

const now = computed(() => (props.line.match?.kind === 'receipt' ? books.receipts[props.line.match.id]?.account : props.line.match?.kind === 'account' ? props.line.match.no : undefined))
const account = ref<string | number | null>(now.value ?? null)
const contains = ref(wordFor(props.line))
/** What it does at once is said while one types the word. */
const takes = computed(() => {
  const lines = waitingWith(contains.value)
  return lines.length === 0 ? t('accounting.bank.rule.takesNone') : t('accounting.bank.rule.takes', { n: lines.length, parties: new Intl.ListFormat(locale.value).format(lines.map(({ party }) => party)) }, lines.length)
})
function send(): Promise<unknown> {
  const no = String(account.value ?? '')
  const tax = taxFor(no, props.line.amount)
  return props.rule ? addRule(contains.value, no, tax) : changeLineAccount(props.line, no, tax)
}
</script>

<template>
  <PaneForm
    v-slot="{ errors }"
    :title="rule ? t('accounting.bank.rule.title') : t('accounting.bank.change.title', { party: line.party })" :submit-label="t(rule ? 'accounting.bank.rule.add' : 'accounting.bank.change.save')"
    :action="rule ? 'addRule' : 'changeLineAccount'" :send="send" :about="[contains, account]" @done="emit('done')" @back="emit('back')"
  >
    <Field v-if="rule" :label="t('accounting.bank.rule.contains')" :hint="takes" :error="errors['contains']"><Input v-model="contains" name="contains" required /></Field>
    <Field :label="t(rule ? 'accounting.bank.rule.then' : 'accounting.bank.find.accountField')" :hint="rule ? undefined : t('accounting.bank.find.accountHint')" :error="errors['account']">
      <Combobox v-model="account" name="account" :options="options" required />
    </Field>
  </PaneForm>
</template>
