<script setup lang="ts">
// WorkflowAsk: the question before a transition: what follows from it, and why it is done where the
// record has to say so. It keeps what it showed while it leaves.
import { nextTick, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Dialog from '../../Dialog/Dialog.vue'
import Field from '../../Field/Field.vue'
import Textarea from '../../Textarea/Textarea.vue'
import { useSubmit } from '../../submit'
import type { WorkflowTransition } from './workflow'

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
  await props.perform(shown.value, why.value.trim() || undefined)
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
defineExpose({ ask, stands, close: () => { if (!busy.value) open.value = false } })
</script>

<template>
  <Dialog
    v-model="open" size="sm" :variant="shown?.danger ? 'danger' : 'default'" :title="shown?.title ?? `${shown?.label ?? ''}?`" :description="shown?.confirm"
    :form="form" :busy="busy" :error="error" @close="gone"
  >
    <template v-if="shown?.reason" #default>
      <Field :label="shown.reason.label" :required="shown.reason.required" :error="errors['reason']"><Textarea v-model="why" name="reason" :rows="3" /></Field>
    </template>
    <template #actions="{ close }">
      <Button :disabled="busy" @click="close">{{ shown?.keep ?? t('ui.goBack') }}</Button>
      <Button type="submit" :variant="shown?.danger ? 'danger' : 'primary'" :loading="busy" :data-action="shown?.call?.name" :data-transition="shown?.to">{{ shown?.label }}</Button>
    </template>
  </Dialog>
</template>
