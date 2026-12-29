<script setup lang="ts">
// Questions and answers on one record, oldest first, and one field for the next word: the answer, when
// somebody waits for one, else a question to whoever may know.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Field from '../../../../../ui/Field/Field.vue'
import SegmentedControl from '../../../../../ui/SegmentedControl/SegmentedControl.vue'
import Textarea from '../../../../../ui/Textarea/Textarea.vue'
import { useSubmit } from '../../../../../ui/submit'
import type { Note, Person } from '../rules/types'
import { notesOn } from '../state/derived'
import { begunOn } from './begun'
import Talk from './Talk.vue'
import { useWords } from './words'

const props = defineProps<{
  on: Note['on']
  send: (to: Person, text: string) => Promise<unknown>
}>()
const { t } = useI18n()
const { person } = useWords()

const notes = computed(() => notesOn(props.on.table, props.on.id))
const last = computed(() => notes.value.at(-1))
/** Who gets the next word: whoever asked, else the one the visitor chooses. */
const asks = computed(() => (last.value?.to === 'nele' ? last.value.from : undefined))
/** An answer waits for nobody, a question does. */
const waitsFor = computed(() => (last.value?.from === 'nele' && notes.value.at(-2)?.to !== 'nele' ? last.value.to : undefined))
const mine = begunOn(props.on)
const chosen = ref<Person>(mine.value?.to ?? 'jonas')
const to = computed(() => asks.value ?? chosen.value)
const writing = ref(mine.value !== undefined)
const text = ref(mine.value?.text ?? '')
// Another entry, or the page of the bill, in between loses nothing; Cancel and Send end it.
watch([writing, text, chosen], () => { mine.value = writing.value && text.value !== '' ? { to: chosen.value, text: text.value } : undefined })
function cancel(): void {
  writing.value = false
  text.value = ''
}
const { form, busy, error, errors } = useSubmit(async () => {
  await props.send(to.value, text.value)
  text.value = ''
  writing.value = false
})
const composer = useTemplateRef<HTMLElement>('composer')
defineExpose({
  writing,
  write: async () => {
    writing.value = true
    await nextTick()
    composer.value?.querySelector('textarea')?.focus()
  },
})
</script>

<template>
  <section v-if="notes.length > 0 || writing" class="notes">
    <h3>{{ t('accounting.entry.notes.title') }}</h3>
    <Talk v-if="notes.length > 0" :notes="notes" />
    <p v-if="waitsFor && !writing" class="by">{{ t('accounting.entry.notes.waiting', { person: person(waitsFor) }) }}</p>
    <form v-if="writing" ref="composer" v-bind="form" @keydown.escape.stop.prevent="cancel()">
      <Field v-if="!asks" :label="t('accounting.entry.notes.who')" group>
        <SegmentedControl v-model="chosen" name="to" :options="(['jonas', 'ines'] as const).map((id) => ({ value: id, label: person(id) }))" />
      </Field>
      <Field :label="t(asks ? 'accounting.entry.notes.answer' : 'accounting.entry.notes.text')" :error="errors['text']"><Textarea v-model="text" name="text" :rows="2" required /></Field>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <div class="buttons">
        <Button type="submit" data-action="say" :loading="busy">{{ t(asks ? 'accounting.entry.notes.reply' : 'accounting.entry.notes.ask', { person: person(to) }) }}</Button>
        <Button variant="ghost" @click="cancel()">{{ t('ui.cancel') }}</Button>
      </div>
    </form>
  </section>
</template>

<style scoped>
.notes { display: grid; gap: var(--ui-space-3); }
.notes p { margin: 0; }
h3 { margin: 0; font-family: var(--ui-font-sans); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-semibold); }
.by { color: var(--ui-muted); font-size: var(--ui-text-sm); }
form { display: grid; gap: var(--ui-space-3); }
.buttons { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
.error { color: var(--ui-danger); font-size: var(--ui-text-sm); }
</style>
