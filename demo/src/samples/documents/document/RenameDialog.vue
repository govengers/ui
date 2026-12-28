<script setup lang="ts">
// Another name for the document. The old one stays in what happened to it.
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import { useSubmit } from '../../../../../ui/submit'
import { useCommand } from '../useCommand'
import { calls, type ShownDocument } from '../world'

const props = defineProps<{ document: Pick<ShownDocument, 'id' | 'title'> }>()
const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
const { run } = useCommand()
const name = ref('')
const { form, busy, error, errors, clear } = useSubmit(async () => {
  const title = name.value.trim()
  if (title === props.document.title || await run({ text: t('documents.document.rename.done', { title }), call: calls.updateDocument, params: { id: props.document.id }, body: { title }, onFailure: 'throw' })) open.value = false
})
watch(open, (is) => {
  if (!is) return
  name.value = props.document.title
  clear()
}, { immediate: true })
</script>

<template>
  <Dialog v-model="open" size="sm" :title="t('documents.document.rename.title')" :form="form" :busy="busy" :error="error">
    <Field :label="t('documents.document.rename.name')" :error="errors['title']" required><Input v-model="name" name="title" /></Field>
    <template #actions="{ close }">
      <Button @click="close">{{ t('documents.document.cancel') }}</Button>
      <Button type="submit" variant="primary" data-action="updateDocument" :loading="busy">{{ t('documents.document.rename.save') }}</Button>
    </template>
  </Dialog>
</template>
