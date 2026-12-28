<script setup lang="ts">
// Title and text of an issue as fields. Only what was touched is sent, so that a colleague who
// changes the other one at the same time does not lose it.
import { computed, reactive } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import Textarea from '../../../../../ui/Textarea/Textarea.vue'
import { useSubmit } from '../../../../../ui/submit'
import { useCommands, type IssuePatch } from '../commands'
import type { Issue } from '../model'

const props = defineProps<{ issue: Issue }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const { updateIssue } = useCommands()

const touched = reactive<{ title?: string; text?: string }>({})
const title = computed({ get: () => touched.title ?? props.issue.title, set: (value) => { touched.title = String(value ?? '') } })
const text = computed({ get: () => touched.text ?? props.issue.text ?? '', set: (value) => { touched.text = value } })
const { form, busy, error, errors } = useSubmit(async () => {
  const patch: IssuePatch = {
    ...(touched.title === undefined || touched.title.trim() === props.issue.title ? {} : { title: touched.title.trim() }),
    ...(touched.text === undefined || touched.text === (props.issue.text ?? '') ? {} : { text: touched.text.trim() === '' ? null : touched.text }),
  }
  if (Object.keys(patch).length > 0) await updateIssue(props.issue, patch, { onFailure: 'throw' })
  emit('close')
})
</script>

<template>
  <form v-bind="form" class="edit" @keydown.esc="emit('close')">
    <Field :label="t('projects.fields.title')" :error="errors['title']" required><Input v-model="title" name="title" autofocus /></Field>
    <Field :label="t('projects.fields.text')" :hint="t('projects.issue.textHint')"><Textarea v-model="text" name="text" :rows="12" /></Field>
    <p v-if="error" role="alert" class="error">{{ error }}</p>
    <div class="actions">
      <Button type="submit" variant="primary" data-action="updateIssue" :loading="busy">{{ t('projects.issue.save') }}</Button>
      <Button @click="emit('close')">{{ t('projects.issue.cancel') }}</Button>
    </div>
  </form>
</template>

<style scoped>
.edit { display: grid; gap: var(--ui-space-4); }
.actions { display: flex; gap: var(--ui-space-2); }
.error { color: var(--ui-danger); font-size: var(--ui-text-sm); }
</style>
