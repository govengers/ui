<script setup lang="ts">
// One value the form asks for because of the type: written as its kind is, tied to where it was read from.
// The one that was hard to read has its line of the page below it, and keeps it while it is corrected.
import { nextTick, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import DateField from '../../../../../ui/DateField/DateField.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import MoneyInput from '../../../../../ui/MoneyInput/MoneyInput.vue'
import { usePlace } from '../parts/place'
import { useWords } from '../words'
import type { Asked } from './filing'
import PageClip from './PageClip.vue'

const props = defineProps<{ asked: Asked; error?: string | undefined; /** A day before this one is a slip. */ notBefore?: string | undefined; paper: string | null; /** The page is not beside the form: the field in use shows its line of it, too. */ clips?: boolean }>()
/** As in the table: cents, "2027-01-11", text. */
const value = defineModel<string>({ required: true })
const emit = defineEmits<{ checked: [] }>()
const { t } = useI18n()
const { of } = usePlace()
const words = useWords()

const inUse = ref(false)
async function use({ currentTarget }: FocusEvent): Promise<void> {
  inUse.value = true
  await nextTick()
  // The field with its strip of the page, not only its line, above the button.
  if (props.clips) (currentTarget as HTMLElement | null)?.scrollIntoView?.({ block: 'nearest' })
}
const box = useTemplateRef<HTMLElement>('box')
/** A day nobody could read is no answer: what was read from the page stays, with its question, until a real one comes. */
function takeDay(day: string | null): void {
  if (day === null && box.value?.querySelector('input')?.validity.customError) return
  value.value = day ?? ''
  emit('checked')
}
const label = (): string => {
  const field = t(`documents.words.field.${props.asked.key}`)
  return props.asked.kind === 'money' ? t('documents.desk.inEuro', { field }) : field
}
/** All of it, as people write it: what was read wrong can be any figure of it. */
const doubt = (): string => t('documents.desk.unsure', { value: words.value.value({ key: props.asked.key, value: value.value, anchor: null }) })
</script>

<template>
  <div ref="box" v-bind="of(asked.anchor)" :class="{ unsure: asked.unsure, wide: asked.doubtful || asked.kind === 'text' && asked.key !== 'places' }" @focusin="use" @focusout="inUse = false">
    <Field :label="label()" :error="error" :warning="asked.unsure && doubt()" :required="asked.key === 'amount'">
      <MoneyInput v-if="asked.kind === 'money'" hide-currency :model-value="value ? Number(value) : null" :name="asked.key" @update:model-value="(cents) => { value = cents === null ? '' : String(cents) }" />
      <DateField v-else-if="asked.kind === 'day'" :min="notBefore" :model-value="value || null" :name="asked.key" @update:model-value="takeDay" />
      <Input v-else v-model="value" :name="asked.key" />
    </Field>
    <PageClip v-if="asked.anchor && paper && (asked.doubtful || (clips && inUse))" :paper="paper" :block="asked.anchor" />
  </div>
</template>

<style scoped>
.wide { grid-column: 1 / -1; }
</style>
