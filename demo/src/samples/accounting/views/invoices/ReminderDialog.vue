<script setup lang="ts">
// Reminders before they go out: one letter per customer, each can be read and changed. What it shows
// is set when it opens and stays while it closes.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Banner from '../../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../../ui/Field/Field.vue'
import Select from '../../../../../../ui/Select/Select.vue'
import Textarea from '../../../../../../ui/Textarea/Textarea.vue'
import { useSubmit } from '../../../../../../ui/submit'
import { useInvoiceActs } from '../../acts/invoices'
import { placeOf } from '../../parts/places'
import { useWords } from '../../parts/words'
import { sum } from '../../rules/money'
import type { Invoice } from '../../rules/types'
import { unknownPayers } from '../../state/derived'
import { useLetters, type Letter } from './letter'

const emit = defineEmits<{ sent: [] }>()
const { t } = useI18n()
const { sendReminder } = useInvoiceActs()
const { lettersFor } = useLetters()
const { money } = useWords()
/** Nothing is worse than a reminder to somebody who has paid: money nobody could place is said before the letters go. */
const unknown = computed(() => {
  const [first, ...more] = unknownPayers.value
  if (first === undefined) return undefined
  const amount = money(sum(unknownPayers.value.map((line) => line.amount)))
  return { text: more.length === 0 ? t('accounting.invoices.letter.unknown', { amount, party: first.party }) : t('accounting.invoices.letter.unknownMany', { amount, n: more.length + 1 }), to: placeOf.lines(first.id) }
})

const open = ref(false)
const letters = ref<Letter[]>([])
/** Somebody wrote in one of them: closing asks first. */
const changed = ref(false)
const shown = ref<string | number | null>(null)
const letter = computed(() => letters.value.find(({ customer }) => customer === shown.value))
const options = computed(() => letters.value.map(({ customer, name, level }) => ({ value: customer, label: t('accounting.invoices.letter.option', { customer: name, level }) })))
const { form, busy, error, clear } = useSubmit(async () => {
  await sendReminder(letters.value.flatMap(({ invoices }) => invoices.map(({ id }) => id)), Object.fromEntries(letters.value.map(({ customer, text }) => [customer, text])))
  open.value = false
  emit('sent')
})
defineExpose({
  show(invoices: readonly Invoice[]): void {
    clear()
    changed.value = false
    letters.value = lettersFor(invoices)
    shown.value = letters.value[0]?.customer ?? null
    open.value = true
  },
})
</script>

<template>
  <Dialog v-model="open" :title="t('accounting.invoices.letter.title', { n: letters.length }, letters.length)" :description="letters.length === 1 ? options[0]?.label : undefined" :form="form" :busy="busy" :error="error" :dirty="changed">
    <div class="letter">
      <Banner v-if="unknown" variant="warning">{{ unknown.text }}<template #action><Button size="sm" :to="unknown.to">{{ t('accounting.invoices.letter.look') }}</Button></template></Banner>
      <Field v-if="letters.length > 1" :label="t('accounting.invoices.letter.to')">
        <Select v-model="shown" name="customer" :options="options" />
      </Field>
      <Field v-if="letter" :key="letter.customer" :label="t('accounting.invoices.letter.text')"><Textarea v-model="letter.text" name="text" :rows="12" @input="changed = true" /></Field>
    </div>
    <template #actions="{ close }">
      <Button @click="close">{{ t('ui.cancel') }}</Button>
      <Button type="submit" variant="primary" data-action="sendReminder" :loading="busy">{{ t('accounting.invoices.letter.send', { n: letters.length }, letters.length) }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
/* Room for the focus ring of the last field, which the dialog's body would cut. */
.letter { display: grid; gap: var(--ui-space-4); padding-block-end: var(--ui-space-1); }
</style>
