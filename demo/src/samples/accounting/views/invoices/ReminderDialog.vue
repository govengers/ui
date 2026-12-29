<script setup lang="ts">
// Reminders before they go out: one letter per customer, each can be read, changed and left out. What it
// shows is set when it opens and stays while it closes. Money that comes for an invoice meanwhile takes
// the invoice out of its letter.
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Banner from '../../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../../ui/Button/Button.vue'
import Checkbox from '../../../../../../ui/Checkbox/Checkbox.vue'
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
import { books } from '../../state/books'
import { arrivedFor, unknownPayers } from '../../state/derived'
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
/** What it was opened for. */
const asked = ref<string[]>([])
const letters = ref<Letter[]>([])
/** The customers whose letter somebody wrote in: closing asks first, and nobody writes over it. */
const byHand = ref<string[]>([])
const shown = ref<string | number | null>(null)
const letter = computed(() => letters.value.find(({ customer }) => customer === shown.value))
const going = computed(() => letters.value.filter(({ goes }) => goes))
const options = computed(() => letters.value.map(({ customer, name, level, goes }) => ({ value: customer, label: t(`accounting.invoices.letter.${goes ? 'option' : 'optionOut'}`, { customer: name, level }) })))
/** Of these the money is there, and waits in Bank for somebody to say so. */
const came = computed(() => asked.value.filter((id) => arrivedFor({ id })))
const cameText = computed(() => {
  if (came.value.length === 0) return undefined
  const touched = letters.value.find(({ customer }) => byHand.value.includes(customer) && came.value.some((id) => books.invoices[id]?.customer === customer))
  return { text: t(`accounting.invoices.letter.${touched ? 'cameByHand' : 'came'}`, { numbers: came.value.join(', '), customer: touched?.name ?? '' }), to: placeOf.lines(arrivedFor({ id: came.value[0]! })!.line.id) }
})

/** The letters for what has not been paid. One that somebody wrote in keeps its words and waits for them to say that it goes. */
function write(): void {
  const before = letters.value
  letters.value = lettersFor(asked.value.filter((id) => !came.value.includes(id)).map((id) => books.invoices[id]!)).map((now) => {
    const was = before.find(({ customer }) => customer === now.customer)
    if (was === undefined) return now
    const same = was.invoices.length === now.invoices.length
    return byHand.value.includes(now.customer) ? { ...now, text: was.text, goes: was.goes && same } : { ...now, goes: was.goes }
  })
  if (letter.value === undefined) shown.value = letters.value[0]?.customer ?? null
}
watch(came, (now, before) => { if (open.value && now.join() !== before.join()) write() })

const { form, busy, error, errors, clear } = useSubmit(async () => {
  const empty = going.value.find(({ text }) => text.trim() === '')
  if (empty) {
    shown.value = empty.customer
    await nextTick()
    throw Object.assign(new Error('empty'), { status: 422, fields: { text: t('accounting.refused.noLetter', { customer: empty.name }) } })
  }
  await sendReminder(going.value.flatMap(({ invoices }) => invoices.map(({ id }) => id)), Object.fromEntries(going.value.map(({ customer, text }) => [customer, text])))
  open.value = false
  emit('sent')
})
defineExpose({
  show(invoices: readonly Invoice[]): void {
    clear()
    asked.value = invoices.map(({ id }) => id)
    letters.value = []
    byHand.value = []
    shown.value = null
    write()
    open.value = true
  },
})
/** Every letter that somebody wrote in is asked for before it goes. */
function touched(customer: string): void {
  if (!byHand.value.includes(customer)) byHand.value = [...byHand.value, customer]
}
</script>

<template>
  <Dialog v-model="open" :title="t('accounting.invoices.letter.title', { n: going.length }, going.length)" :description="letters.length === 1 ? options[0]?.label : undefined" :form="form" :busy="busy" :error="error" :dirty="byHand.length > 0">
    <div class="letter">
      <Banner v-if="cameText" variant="warning">{{ cameText.text }}<template #action><Button size="sm" :to="cameText.to">{{ t('accounting.invoices.letter.look') }}</Button></template></Banner>
      <Banner v-if="unknown" variant="warning">{{ unknown.text }}<template #action><Button size="sm" :to="unknown.to">{{ t('accounting.invoices.letter.look') }}</Button></template></Banner>
      <Field v-if="letters.length > 1" :label="t('accounting.invoices.letter.to')">
        <Select v-model="shown" name="customer" :options="options" />
      </Field>
      <Checkbox v-if="letter && letters.length > 1" :key="`goes ${letter.customer}`" v-model="letter.goes" name="goes">{{ t('accounting.invoices.letter.goes') }}</Checkbox>
      <p v-if="letters.length === 0" class="none">{{ t('accounting.invoices.letter.none') }}</p>
      <Field v-if="letter" :key="letter.customer" :label="t('accounting.invoices.letter.text')" :error="errors.text"><Textarea v-model="letter.text" name="text" :rows="12" :disabled="!letter.goes" @input="touched(letter.customer)" /></Field>
    </div>
    <template #actions="{ close }">
      <Button @click="close">{{ t('ui.cancel') }}</Button>
      <Button type="submit" variant="primary" data-action="sendReminder" :loading="busy" :disabled="going.length === 0">{{ t('accounting.invoices.letter.send', { n: going.length }, going.length) }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
/* Room for the focus ring of the last field, which the dialog's body would cut. */
.letter { display: grid; gap: var(--ui-space-4); padding-block-end: var(--ui-space-1); }
.none { margin: 0; }
</style>
