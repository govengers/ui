<script setup lang="ts">
// The foot of every request: a word, and the answers. All kinds of request are answered the same
// way and at the same place, so that four answers are four presses. An answer that needs a word
// says so at the field and waits there: the key then sends that one and no other, also after a refusal, until
// Escape or another answer takes it back. What was typed goes along with any answer, and stays with what it is about until then.
// The page sees that the request is gone and brings the next one.
import { computed, onBeforeUnmount, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Textarea from '../../../../../ui/Textarea/Textarea.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { useSteady, useUnread } from '../../../../../ui/steady'
import { errorText } from '../../../../../ui/submit'
import { toast } from '../../../../../ui/Toast/toast'
import { sends, useTalk, type Pending } from '../issue/talk'
import { useShown } from './shown'

export interface Choice {
  /** Which of them it is, where both send the same call. */
  key?: string | undefined
  /** The call it sends. */
  action: string
  label: string
  /** What is said when the word is missing; without it the word is optional. */
  missing?: string | undefined
  /** Whether all else it needs is there; says itself what is not. */
  ready?: (() => boolean) | undefined
  run: (word: string) => Promise<unknown>
}
const { t } = useI18n()
const props = defineProps<{ /** The issue or the request it answers: what was begun there (talk.ts). */ about: string; /** Since when that is asked for, where what goes out is an answer to it. */ at?: string | undefined; label: string; first: Choice; second?: Choice | undefined }>()
const begun = useTalk().of(props.about)

const field = useTemplateRef<InstanceType<typeof Textarea>>('field')
const keyOf = ({ key, action }: Choice): string => key ?? action
const choices = computed(() => [props.first, ...(props.second ? [props.second] : [])])
const pendingOf = (choice: Choice): Pending => ({ key: keyOf(choice), asks: () => choice.missing!, action: choice.action, send: choice.run })
// After a reload the word is there again, and it is still for the answer it was written for: never for the first one.
const meant = choices.value.find((choice) => choice.missing !== undefined && keyOf(choice) === begun.meant)
if (meant && begun.pending === undefined) begun.pending = pendingOf(meant)
/** The one that waits for its word, or was refused: what is written now is that answer. */
const waiting = computed(() => choices.value.find((choice) => keyOf(choice) === begun.pending?.key))
/** The one the key sends. */
const next = computed(() => waiting.value ?? props.first)
const written = computed(() => begun.word.trim())

// The next request brings its own answers to this place.
const { isShown, arrived } = useShown()
const steady = useSteady(() => props.about, { fresh: arrived() })
const isUnread = useUnread(() => props.about, { fresh: arrived() })
let isHere = true
onBeforeUnmount(() => { isHere = false })
async function answer(choice: Choice): Promise<void> {
  const { label, missing, ready, run } = choice
  if (begun.sending !== undefined) return
  begun.refused = undefined
  begun.pending = missing === undefined ? undefined : pendingOf(choice)
  if (missing !== undefined && written.value === '') return field.value?.focus()
  if (ready && !ready()) return
  const { word, pending } = begun
  try {
    await sends(begun, keyOf(choice), () => run(word.trim()))
    Object.assign(begun, { sent: { word, pending, at: props.at }, word: begun.word === word ? '' : begun.word, pending: undefined })
  } catch (failure) {
    begun.refused = errorText(failure, t)
    // Another request stands here by now: it is said where it can be seen, and at the field when somebody comes back.
    if (!isHere) toast({ variant: 'danger', message: t('projects.request.refused', { answer: label, why: begun.refused }) })
  }
}
useShortcuts(() => t('projects.nav.today'), () => [
  { keys: 'mod+enter', label: next.value.label, when: isShown(), run: () => { if (!isUnread()) void answer(next.value) }, inFields: true },
  { keys: 'escape', label: t('projects.request.withdraw'), when: isShown() && waiting.value !== undefined, run: () => { begun.pending = undefined }, inFields: true },
])
</script>

<template>
  <div class="answer">
    <Field :label="label" hide-label :error="begun.refused ?? (written === '' ? waiting?.missing : undefined)" :hint="written === '' || !second ? undefined : waiting?.missing"><Textarea ref="field" v-model="begun.word" name="text" :rows="1" :placeholder="label" :readonly="begun.sending !== undefined" /></Field>
    <div class="choices" v-bind="steady">
      <Button v-for="choice in choices" :key="keyOf(choice)" :variant="choice === next ? 'primary' : 'secondary'" :data-action="choice.action" :loading="begun.sending === keyOf(choice)" :disabled="begun.sending !== undefined && begun.sending !== keyOf(choice)" :keys="choice === next ? 'mod+enter' : undefined" @click="answer(choice)">{{ choice.label }}</Button>
    </div>
  </div>
</template>

<style scoped>
.answer { flex: 1; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-3); min-width: 0; }
/* A long answer scrolls in its field: what it answers stays in sight above it. */
.answer :deep(textarea) { max-height: min(20dvh, 18rem); }
.choices { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
@container ui-pane (max-width: 36rem) { .choices > * { flex: 1 1 auto; } }
</style>
