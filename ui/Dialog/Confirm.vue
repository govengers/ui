<script setup lang="ts">
// Confirm: the Dialog that `useConfirm()` draws. It is a form, so that a name that has to be typed is
// checked like any field, and it stays open until the act went through.
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Field from '../Field/Field.vue'
import Input from '../Input/Input.vue'
import { useSubmit } from '../submit'
import Dialog from './Dialog.vue'
import type { ConfirmRequest } from './confirm'

const props = defineProps<{ request: ConfirmRequest; answer: (went: boolean) => void }>()
const { t } = useI18n()
const open = ref(false)
onMounted(() => { open.value = true })

const typed = ref('')
/** The word as a pattern: every sign that could mean something in one, by its number. RegExp.escape needs types a project may not have. */
const pattern = computed(() => props.request.type?.replace(/[^\p{L}\p{N} ]/gu, sign => `\\u{${sign.codePointAt(0)!.toString(16)}}`))
const wrong = computed(() => t('ui.confirmTypeWrong', { word: props.request.type ?? '' }))
let went = false
/** The page it was asked in is gone. */
let left = false
const { form, busy, error, errors } = useSubmit(async () => {
  try {
    await props.request.run?.()
    went = true
    open.value = false
  } finally {
    if (left) props.answer(went)
  }
})
// Nobody answered any more. While it runs nobody can say yet whether it went through.
onUnmounted(() => {
  left = true
  if (!busy.value) props.answer(went)
})
</script>

<template>
  <Dialog
    v-model="open"
    size="sm"
    :variant="request.danger ? 'danger' : 'default'"
    :title="request.title"
    :description="request.text"
    :form="form"
    :busy="busy"
    :error="error"
    :dirty="false"
    @close="answer(went)"
  >
    <template v-if="request.type" #default>
      <Field :label="t('ui.confirmType', { word: request.type })" :error="errors['confirm'] && wrong" required>
        <Input v-model="typed" name="confirm" autocomplete="off" autocapitalize="off" spellcheck="false" :pattern="pattern" />
      </Field>
    </template>
    <template #actions="{ close }">
      <Button :disabled="busy" @click="close">{{ request.cancel ?? t('ui.cancel') }}</Button>
      <Button type="submit" :variant="request.danger ? 'danger' : 'primary'" :data-action="request.call" :loading="busy">{{ request.action }}</Button>
    </template>
  </Dialog>
</template>
