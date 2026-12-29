<script setup lang="ts">
// A question about a line to somebody who may know. It starts with the question most people would ask.
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Field from '../../../../../../ui/Field/Field.vue'
import RadioGroup from '../../../../../../ui/RadioGroup/RadioGroup.vue'
import Textarea from '../../../../../../ui/Textarea/Textarea.vue'
import { useBankActs } from '../../acts/bank'
import { useWords } from '../../parts/words'
import type { Line, Person } from '../../rules/types'
import PaneForm from '../../parts/PaneForm.vue'

const props = defineProps<{ line: Line }>()
const emit = defineEmits<{ done: []; back: [] }>()
const { t } = useI18n()
const { money, date, person } = useWords()
const { askAboutLine } = useBankActs()

const to = ref<Person>('jonas')
const text = ref(t(`accounting.bank.asking.${props.line.amount > 0 ? 'suggestion' : 'suggestionOut'}`, { party: props.line.party, amount: money(Math.abs(props.line.amount)), date: date(props.line.date), text: props.line.text }))
const people = (['jonas', 'ines'] as const).map((id) => ({ value: id, label: person(id), description: t(`accounting.roles.${id}`) }))
</script>

<template>
  <PaneForm
    :title="t('accounting.bank.asking.title', { party: line.party })" :submit-label="t('accounting.bank.asking.send', { person: person(to) })" action="askAboutLine"
    :send="() => askAboutLine(line, to, text)" @done="emit('done')" @back="emit('back')"
  >
    <Field :label="t('accounting.bank.asking.who')" group><RadioGroup v-model="to" name="to" :options="people" /></Field>
    <Field :label="t('accounting.bank.asking.question')"><Textarea v-model="text" name="question" :rows="3" /></Field>
  </PaneForm>
</template>
