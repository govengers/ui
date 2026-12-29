<script setup lang="ts">
// The foot of every request: a word, and the answers. All kinds of request are answered the same
// way and at the same place, so that four answers are four presses. An answer that needs a word
// says so at the field and waits there: the key then sends that one and no other, until Escape or another
// answer takes it back. What was typed goes along with any answer, and stays with what it is about until then.
// The page sees that the request is gone and brings the next one.
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Textarea from '../../../../../ui/Textarea/Textarea.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { useSteady, useUnread } from '../../../../../ui/steady'
import { useSubmit } from '../../../../../ui/submit'
import { useTalk } from '../issue/talk'
import { useShown } from './shown'

export interface Choice {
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
const props = defineProps<{ /** The issue or the request it answers: what was begun there (talk.ts). */ about: string; label: string; first: Choice; second?: Choice | undefined }>()
const begun = useTalk().of(props.about)

const field = useTemplateRef<InstanceType<typeof Textarea>>('field')
const choices = computed(() => [props.first, ...(props.second ? [props.second] : [])])
/** Which of them, by its place: their words may change while they are read. */
const chosen = ref<number>()
const asks = computed(() => begun.pending?.asks)
/** The one that waits for its word: what is written now is that answer. */
const waiting = computed(() => (asks.value === undefined ? -1 : choices.value.findIndex(({ missing }) => missing === asks.value)))
const written = computed(() => begun.word.trim())
const { submit, busy, error } = useSubmit(async () => {
  const { word } = begun
  await choices.value[chosen.value!]!.run(written.value)
  Object.assign(begun, { sent: word, word: '', pending: undefined })
})

// The next request brings its own answers to this place.
const steady = useSteady(() => props.first.label, { fresh: true })
const isUnread = useUnread(() => props.first.label, { fresh: true })
const isShown = useShown()
async function answer(at: number): Promise<void> {
  const { action, missing, ready, run } = choices.value[at]!
  if (busy.value) return
  begun.pending = missing !== undefined && written.value === '' ? { asks: missing, action, send: run } : undefined
  if (begun.pending) return field.value?.focus()
  if (ready && !ready()) return
  chosen.value = at
  await submit()
}
/** The one the key sends. */
const next = computed(() => Math.max(waiting.value, 0))
useShortcuts(() => t('projects.nav.today'), () => [
  { keys: 'mod+enter', label: choices.value[next.value]!.label, when: isShown(), run: () => { if (!isUnread()) void answer(next.value) }, inFields: true },
  { keys: 'escape', label: t('projects.request.withdraw'), when: isShown() && asks.value !== undefined, run: () => { begun.pending = undefined }, inFields: true },
])
</script>

<template>
  <div class="answer">
    <Field :label="label" hide-label :error="(written === '' ? asks : undefined) || error || undefined" :hint="written === '' || !second ? undefined : asks"><Textarea ref="field" v-model="begun.word" name="text" :rows="1" :placeholder="label" :readonly="busy" /></Field>
    <div class="choices" v-bind="steady">
      <Button v-for="(choice, at) in choices" :key="choice.label" :variant="at === next ? 'primary' : 'secondary'" :data-action="choice.action" :loading="busy && chosen === at" :disabled="busy && chosen !== at" :keys="at === next ? 'mod+enter' : undefined" @click="answer(at)">{{ choice.label }}</Button>
    </div>
  </div>
</template>

<style scoped>
.answer { display: grid; gap: var(--ui-space-3); }
.choices { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
@container pane (max-width: 36rem) { .choices > * { flex: 1 1 auto; } }
</style>
