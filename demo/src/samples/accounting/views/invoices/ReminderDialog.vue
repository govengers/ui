<script setup lang="ts">
// Reminders before they go out: one letter per customer, each can be read, changed and left out. What it
// shows is set when it opens and stays while it closes. What is paid meanwhile leaves its letter, and a
// letter asks for what is open now.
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
import { books, today } from '../../state/books'
import { arrivedFor, canRemind, openOf, unknownPayers } from '../../state/derived'
import { carried, outdated, staleIn, useLetters, written, type Letter } from './letter'

const emit = defineEmits<{ sent: [] }>()
const { t } = useI18n()
const { sendReminder } = useInvoiceActs()
const { lettersFor } = useLetters()
const { money } = useWords()
/** Nothing is worse than a reminder to somebody who has paid: money nobody could reconcile is said before the letters go. */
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
/** Of several letters one is open: whom the press goes to stands over it, with what is asked for. */
const whom = computed(() => (letters.value.length === 1 ? options.value[0]?.label : going.value.length > 0 ? going.value.map(({ name, owed }) => t('accounting.invoices.letter.whom', { customer: name, amount: money(owed) })).join(', ') : undefined))
/** Of these the money is there, and waits in Bank for somebody to say so. */
const came = computed(() => asked.value.filter((id) => arrivedFor({ id })))
/** Nobody gets two letters about one invoice in a day. */
const had = ref<string[]>([])
/** The letters are others than when it was opened; `again`: whose words somebody has to read once more. */
const moved = ref(false)
const again = ref<string>()
const changedText = computed(() => {
  const mine = letters.value.find(({ customer }) => customer === again.value)
  if (came.value.length > 0) return { text: t(`accounting.invoices.letter.${mine ? 'cameByHand' : 'came'}`, { numbers: came.value.join(', '), customer: mine?.name ?? '' }), to: placeOf.lines(arrivedFor({ id: came.value[0]! })!.line.id) }
  if (!moved.value) return undefined
  return { text: mine ? t('accounting.invoices.letter.changedByHand', { customer: mine.name, amount: money(mine.owed) }) : t('accounting.invoices.letter.changed') }
})

/** The letters for what is still owed. One that somebody wrote in keeps their words and waits for them to say that it goes. */
function write(): void {
  const before = letters.value
  letters.value = lettersFor(asked.value.filter((id) => !came.value.includes(id)).flatMap((id) => books.invoices[id] ?? []).filter(canRemind)).map((now) => {
    const was = before.find(({ customer }) => customer === now.customer)
    if (was === undefined || !byHand.value.includes(now.customer)) return { ...now, goes: was?.goes ?? true }
    const same = written(was.own) === written(now.own)
    if (!same) again.value = now.customer
    return { ...now, text: carried(was.text, was.own, now.own), gone: outdated(was, now.own), goes: was.goes && same }
  })
  if (letter.value === undefined) shown.value = letters.value[0]?.customer ?? null
}
/** What each of them owes, and what of it has come. */
const owing = computed(() => asked.value.map((id) => `${id} ${openOf({ id })} ${arrivedFor({ id })?.amount ?? ''}`).join())
watch(() => [asked.value, owing.value] as const, ([now], [before]) => {
  if (!open.value || now !== before) return
  moved.value = true
  write()
})

const { form, busy, error, errors, clear } = useSubmit(async () => {
  const empty = going.value.find(({ text }) => text.trim() === '')
  if (empty) {
    shown.value = empty.customer
    await nextTick()
    throw Object.assign(new Error('empty'), { status: 422, fields: { text: t('accounting.refused.noLetter', { customer: empty.name }) } })
  }
  // Somebody wrote the old amount into a sentence of their own: no letter asks for what is not owed.
  const stale = going.value.find((each) => staleIn(each).length > 0)
  if (stale) {
    shown.value = stale.customer
    await nextTick()
    throw Object.assign(new Error('stale'), { status: 422, fields: { text: t('accounting.refused.letterOld', { customer: stale.name, what: staleIn(stale).join(', ') }) } })
  }
  await sendReminder(going.value.flatMap(({ invoices }) => invoices.map(({ id }) => id)), Object.fromEntries(going.value.map(({ customer, text }) => [customer, text])))
  open.value = false
  emit('sent')
})
defineExpose({
  show(invoices: readonly Invoice[]): void {
    clear()
    had.value = invoices.filter(({ reminders }) => reminders?.includes(today())).map(({ no }) => no)
    asked.value = invoices.map(({ id }) => id).filter((id) => !had.value.includes(id))
    letters.value = []
    byHand.value = []
    moved.value = false
    again.value = undefined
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
  <Dialog v-model="open" :title="t('accounting.invoices.letter.title', { n: going.length }, going.length)" :description="whom" :form="form" :busy="busy" :error="error" :dirty="byHand.length > 0">
    <div class="letter">
      <Banner v-if="changedText" variant="warning">{{ changedText.text }}<template v-if="changedText.to" #action><Button size="sm" :to="changedText.to">{{ t('accounting.invoices.letter.look') }}</Button></template></Banner>
      <p v-if="had.length > 0" class="had">{{ t('accounting.invoices.letter.had', { numbers: had.join(', ') }) }}</p>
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
.none, .had { margin: 0; }
</style>
