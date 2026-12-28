<script setup lang="ts">
// WorkflowAsk: the question before a transition: what follows from it, and why it is done where the
// record has to say so. It keeps what it showed while it leaves.
import { nextTick, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Dialog from '../../Dialog/Dialog.vue'
import Field from '../../Field/Field.vue'
import Textarea from '../../Textarea/Textarea.vue'
import { useSteady } from '../../steady'
import { useSubmit } from '../../submit'
import { blocked, isSame, type WorkflowTransition } from './workflow'

const props = defineProps<{ perform: (transition: WorkflowTransition, reason?: string) => Promise<unknown> }>()
/** It is gone, and has given the focus back. */
const emit = defineEmits<{ closed: [] }>()
const { t } = useI18n()
const open = ref(false)
/** From the question until it has left the screen, a moment after it was closed: until then the page takes no focus. */
const stands = ref(false)
const shown = shallowRef<WorkflowTransition>()
const why = ref('')
const { form, busy, error, errors, clear } = useSubmit(async () => {
  if (!shown.value || !open.value) return // pressed once more while it leaves
  const reason = why.value.trim()
  // The browser takes a few spaces for a reason.
  if (shown.value.reason?.required && reason === '') throw Object.assign(new Error('no reason'), { fields: { reason: t('ui.fieldMissing') } })
  await props.perform(shown.value, reason || undefined)
  open.value = false
})
async function ask(transition: WorkflowTransition): Promise<void> {
  clear()
  why.value = ''
  shown.value = transition
  await nextTick()
  open.value = stands.value = true
}
function gone(): void {
  stands.value = false
  emit('closed')
}
/** The record moved on by itself: the question no longer stands. */
watch(open, (now) => { if (!now) clear() }, { flush: 'post' })
function close(): void {
  if (!busy.value) open.value = false
}
/**
 * The record was changed while somebody reads the question: it asks about what is so now, or no longer when
 * nobody can do that any more, or another record stands there. What was written stays, and a press meant for the old words does nothing.
 */
let meanwhile: readonly WorkflowTransition[] | undefined
function refresh(offered: readonly WorkflowTransition[]): void {
  meanwhile = busy.value ? offered : undefined
  if (!open.value || busy.value) return
  const now = offered.find(({ to }) => to === shown.value?.to)
  if (now && shown.value && !blocked(now) && isSame(shown.value, offered)) shown.value = now
  else close()
}
// Refused after the record had changed under the call: the next press is for what is so now.
watch(busy, (now) => { if (!now && meanwhile) refresh(meanwhile) })
/** Also for the keys that send a text of several lines. */
const steady = useSteady(() => (open.value ? [shown.value?.title, shown.value?.confirm, shown.value?.label].join('\n') : undefined))
const sending = { ...form, onSubmitCapture: steady.onSubmitCapture }
defineExpose({ ask, stands, close, refresh })
</script>

<template>
  <Dialog
    v-model="open" size="sm" :variant="shown?.danger ? 'danger' : 'default'" :title="shown?.title ?? `${shown?.label ?? ''}?`" :description="shown?.confirm"
    :form="sending" :busy="busy" :error="error" @close="gone"
  >
    <template v-if="shown?.reason" #default>
      <Field :label="shown.reason.label" :required="shown.reason.required" :error="errors['reason']"><Textarea v-model="why" name="reason" :rows="3" /></Field>
    </template>
    <template #actions="{ close }">
      <Button :disabled="busy" @click="close">{{ shown?.keep ?? t('ui.goBack') }}</Button>
      <Button v-bind="steady" type="submit" :variant="shown?.danger ? 'danger' : 'primary'" :loading="busy" :data-action="shown?.call?.name" :data-transition="shown?.to">{{ shown?.label }}</Button>
    </template>
  </Dialog>
</template>
