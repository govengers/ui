<script setup lang="ts">
// Title and text of an issue as fields. Only what was touched is sent, so that a colleague who
// changes the other one at the same time does not lose it. What was typed stays with the issue (talk.ts)
// until it is saved or cancelled: another issue, another view and a narrower window lose nothing.
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import MarkdownEditor from '../../../../../ui/blocks/Markdown/MarkdownEditor.vue'
import Button from '../../../../../ui/Button/Button.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import { useSubmit } from '../../../../../ui/submit'
import { useCommands, type IssuePatch } from '../commands'
import { useDirectory } from '../directory'
import type { Issue } from '../model'
import { useTalk } from './talk'

const props = withDefaults(defineProps<{ issue: Issue; /** The field that was opened: the caret stands in it. */ first?: 'title' | 'text' }>(), { first: 'text' })
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const { people, firstNameOf } = useDirectory()
const { updateIssue } = useCommands()

const begun = useTalk().of(props.issue.id)
const { touched } = begun
const title = computed({ get: () => touched.title ?? props.issue.title, set: (value) => { touched.title = String(value ?? '') } })
const text = computed({ get: () => touched.text ?? props.issue.text ?? '', set: (value) => { touched.text = value } })
const { form, submit, busy, error, errors } = useSubmit(async () => {
  const patch: IssuePatch = {
    ...(touched.title === undefined || touched.title.trim() === props.issue.title ? {} : { title: touched.title.trim() }),
    ...(touched.text === undefined || touched.text === (props.issue.text ?? '') ? {} : { text: touched.text.trim() === '' ? null : touched.text }),
  }
  const sent = { ...touched }
  if (Object.keys(patch).length > 0) await updateIssue(props.issue, patch, { onFailure: 'throw' })
  // What was written while it was saved is not saved yet.
  if (touched.title === sent.title && touched.text === sent.text) close()
})
function close(): void {
  delete touched.title
  delete touched.text
  emit('close')
}
/** Escape is pressed for many reasons: what was typed goes with Cancel alone. */
function leave(): void {
  if (touched.title === undefined && touched.text === undefined) close()
}
const mentions = (query: string) => people.value.filter(({ name }) => name.toLocaleLowerCase().includes(query.toLocaleLowerCase())).map(({ id, name, role }) => ({ value: firstNameOf(id), label: name, hint: role }))

const line = useTemplateRef<{ focus: () => void }>('line')
const editor = useTemplateRef<{ focus: () => void }>('editor')
// Left without a change, the issue is read again when somebody comes back.
onBeforeUnmount(() => { if (touched.title === undefined && touched.text === undefined) begun.editing = null })
onMounted(() => (props.first === 'title' ? line : editor).value?.focus())
</script>

<template>
  <form v-bind="form" class="edit" @keydown.esc="leave">
    <Field :label="t('projects.fields.title')" :error="errors['title']" required><Input v-model="title" ref="line" name="title" /></Field>
    <Field :label="t('projects.fields.text')"><MarkdownEditor ref="editor" v-model="text" name="text" :rows="12" :mentions="mentions" @submit="submit()" /></Field>
    <p v-if="error" role="alert" class="error">{{ error }}</p>
    <div class="actions">
      <Button type="submit" variant="primary" data-action="updateIssue" :loading="busy">{{ t('projects.issue.save') }}</Button>
      <Button :disabled="busy" @click="close">{{ t('projects.issue.cancel') }}</Button>
    </div>
  </form>
</template>

<style scoped>
.edit { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-4); }
.actions { display: flex; gap: var(--ui-space-2); }
.error { color: var(--ui-danger); font-size: var(--ui-text-sm); }
</style>
