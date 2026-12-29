<script setup lang="ts">
// Title and text of an issue as fields. Only what was touched is sent, so that a colleague who
// changes the other one at the same time does not lose it. What was typed stays with the issue (talk.ts)
// until it is saved or cancelled: another issue, another view and a narrower window lose nothing.
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import MarkdownEditor from '../../../../../ui/blocks/Markdown/MarkdownEditor.vue'
import MarkdownView from '../../../../../ui/blocks/Markdown/MarkdownView.vue'
import Button from '../../../../../ui/Button/Button.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import { useSubmit } from '../../../../../ui/submit'
import { useCommands, type IssuePatch } from '../commands'
import { useDirectory } from '../directory'
import type { Issue } from '../model'
import { caughtUp } from '../rules/issues'
import { useLevel } from '../parts/level'
import { useTalk } from './talk'

const props = withDefaults(defineProps<{ issue: Issue; /** The field that was opened: the caret stands in it. */ first?: 'title' | 'text' }>(), { first: 'text' })
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const level = useLevel()
const { people, firstNameOf } = useDirectory()
const { updateIssue } = useCommands()

const begun = useTalk().of(props.issue.id)
const { touched } = begun
const title = computed({ get: () => touched.title ?? props.issue.title, set: (value) => { touched.title = String(value ?? '') } })
const text = computed({ get: () => touched.text ?? props.issue.text ?? '', set: (value) => {
  if (touched.text === undefined) begun.over = props.issue.text
  touched.text = value
} })
/** What a colleague has made of the text meanwhile, where it cannot be brought together with one's own. */
const theirs = ref(false)
const { form, submit, busy, error, errors } = useSubmit(async () => {
  // A box that somebody has ticked since stays ticked.
  if (touched.text !== undefined && props.issue.text !== begun.over) {
    const both = caughtUp(touched.text, begun.over ?? '', props.issue.text ?? '')
    if (both !== undefined) { touched.text = both; begun.over = props.issue.text }
  }
  const patch: IssuePatch = {
    ...(touched.title === undefined || touched.title.trim() === props.issue.title ? {} : { title: touched.title.trim() }),
    ...(touched.text === undefined || touched.text === (props.issue.text ?? '') ? {} : { text: touched.text.trim() === '' ? null : touched.text }),
  }
  const sent = { ...touched }
  try {
    if (Object.keys(patch).length > 0) await updateIssue(props.issue, patch, { onFailure: 'throw', ...(patch.text === undefined ? {} : { textWas: begun.over }) })
    theirs.value = false
  } catch (failure) {
    // Both stand there now: saved once more, one's own is meant to take the place of the other.
    theirs.value = patch.text !== undefined && props.issue.text !== begun.over
    if (theirs.value) begun.over = props.issue.text
    throw failure
  }
  begun.over = touched.text === undefined ? undefined : (patch.text ?? props.issue.text)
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
    <section v-if="theirs" class="theirs">
      <component :is="`h${level}`">{{ t('projects.issue.theirs') }}</component>
      <MarkdownView :source="issue.text ?? ''" :heading-level="level === 2 ? 3 : 4" />
    </section>
  </form>
</template>

<style scoped>
.edit { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-4); }
.theirs { display: grid; gap: var(--ui-space-2); padding-block: var(--ui-space-4) 0; border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.theirs :is(h2, h3), .theirs :deep(:is(h3, h4)) { font-size: var(--ui-text-md); }
.actions { display: flex; gap: var(--ui-space-2); }
.error { color: var(--ui-danger); font-size: var(--ui-text-sm); }
</style>
