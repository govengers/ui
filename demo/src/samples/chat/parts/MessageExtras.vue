<script setup lang="ts">
// What hangs on a message: its pictures and files, a question that wants an answer, what its thread led
// to, the marks of others, and the way into its thread.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import AvatarGroup from '../../../../../ui/AvatarGroup/AvatarGroup.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import ReactionBar from '../../../../../ui/ReactionBar/ReactionBar.vue'
import { personOf } from '../derive/places'
import { addressOf } from '../places'
import { state } from '../state'
import { places } from '../store'
import type { Id, Message } from '../types'
import { useWords } from '../words'
import MessageFiles from './MessageFiles.vue'
import Question from './Question.vue'
import { shownReactions, useReact } from './reactions'

const props = defineProps<{ message: Message; /** The thread that is on the screen; without it a channel is. */ thread?: Id | undefined }>()
const emit = defineEmits<{ open: [file: Id] }>()
const { t } = useI18n()
const words = useWords()
const react = useReact()

/** The answers in its thread, unless this is the thread. */
const replies = computed(() => (props.thread === undefined ? (places.value.get(props.message.id) ?? []).filter(({ deletedAt }) => deletedAt === undefined) : []))
/** Who answered, the first to do so first. */
const answering = computed(() => [...new Set(replies.value.map(({ from }) => from))].map((id) => ({ id, name: personOf(state, id).name })))
const outcome = computed(() => state.threads[props.message.id]?.outcome)
const said = computed(() => {
  const { text, status } = outcome.value ?? { text: '' }
  return status === undefined ? text : t(`chat.outcome.${status}`, { text })
})
const reactions = computed(() => shownReactions(props.message))
</script>

<template>
  <template v-if="message.deletedAt === undefined">
    <MessageFiles v-if="message.files?.length" :files="message.files" @open="emit('open', $event)" />
    <Question v-if="message.decision" :message="message" />
    <ReactionBar v-if="reactions.length > 0" class="marks" :reactions="reactions" action="toggleReaction" @toggle="react(message.id, $event)" />
  </template>
  <p v-if="replies.length > 0" class="thread">
    <AvatarGroup :people="answering" :label="t('chat.talk.answered')" size="xs" static />
    <RouterLink :to="addressOf({ conversation: message.in, thread: message.id })">{{ t('chat.talk.replies', replies.length) }}</RouterLink>
    <span>{{ t('chat.talk.last', { time: words.by(replies.at(-1)!.at) }) }}</span>
  </p>
  <p v-if="outcome" class="outcome">
    <Icon name="flag" size="sm" />
    <span><span class="label">{{ t('chat.outcome.label') }}</span> <strong>{{ said }}</strong> <span class="by">{{ t('chat.outcome.by', { name: words.who(outcome.by), time: words.when(outcome.at) }) }}</span></span>
  </p>
</template>

<style scoped>
.marks { margin-block-start: var(--ui-space-1); }
.thread, .outcome { margin: var(--ui-space-1) 0 0; font-size: var(--ui-text-sm); }
.thread { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-1) var(--ui-space-2); color: var(--ui-muted); }
.thread a { color: var(--ui-accent); font-weight: var(--ui-weight-medium); }
.outcome { display: flex; gap: var(--ui-space-2); max-width: var(--ui-measure); }
.outcome :deep(.ui-icon) { flex: none; margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); color: var(--ui-muted); }
.outcome strong { font-weight: var(--ui-weight-semibold); }
.label, .by { color: var(--ui-muted); }
@media (pointer: coarse) { .thread a { padding-block: var(--ui-space-3); } }
</style>
