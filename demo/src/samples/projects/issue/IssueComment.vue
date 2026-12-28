<script setup lang="ts">
// Where the next word on an issue is written. An answer that needs one (`missing`) says so here.
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Textarea from '../../../../../ui/Textarea/Textarea.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { useSubmit } from '../../../../../ui/submit'
import { useCommands } from '../commands'
import type { Issue } from '../model'

const props = defineProps<{ issue: Issue; /** "Answer Tomasz", when a question to the person is open. */ label: string }>()
const word = defineModel<string>({ default: '' })
const { t } = useI18n()
const { addComment } = useCommands()

const root = useTemplateRef<HTMLElement>('root')
const field = useTemplateRef<InstanceType<typeof Textarea>>('field')
const missing = ref('')
watch(word, () => { missing.value = '' })
const { submit, busy, error } = useSubmit(async () => {
  await addComment(props.issue, word.value.trim(), { onFailure: 'throw' })
  word.value = ''
})
const empty = computed(() => word.value.trim() === '')
const send = (): void => { empty.value ? ask(t('projects.issue.commentMissing')) : void submit() }
/** Puts the caret here and says what is missing. */
function ask(what = ''): void {
  field.value?.focus()
  missing.value = what
}
defineExpose({ ask })
useShortcuts(() => t('projects.nav.issue'), () => [{ keys: 'mod+enter', label: t('projects.issue.commentSend'), run: send, inFields: true }], { scope: root })
</script>

<template>
  <div ref="root" class="comment">
    <Field :label="label" hide-label :error="missing || error || undefined"><Textarea ref="field" v-model="word" name="text" :rows="2" :placeholder="label" /></Field>
    <Button data-action="addComment" :loading="busy" @click="send">{{ t('projects.issue.commentSend') }}</Button>
  </div>
</template>

<style scoped>
.comment { display: grid; justify-items: start; gap: var(--ui-space-3); }
.comment > :first-child { width: 100%; }
</style>
