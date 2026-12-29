<script setup lang="ts">
// What hangs on a message: its pictures and files, a question that wants an answer, the marks of others, the
// way into its thread, and where that stands: what is still asked in it, and what it led to.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import AvatarGroup from '../../../../../ui/AvatarGroup/AvatarGroup.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import ReactionBar from '../../../../../ui/ReactionBar/ReactionBar.vue'
import { openIn, urgentIn } from '../derive/decisions'
import { personOf } from '../derive/places'
import { addressOf } from '../places'
import { state } from '../state'
import { places } from '../store'
import type { Id, Message } from '../types'
import { useWords } from '../words'
import CallNote from './CallNote.vue'
import MessageFiles from './MessageFiles.vue'
import Question from './Question.vue'
import Strangers from './Strangers.vue'
import { shownReactions, useReact } from './reactions'

const props = defineProps<{ message: Message; /** The thread that is on the screen; without it a channel is. */ thread?: Id | undefined; /** Read in an excerpt: nothing is answered or marked there. */ quoted?: boolean | undefined; /** The line of the new ones follows it. */ beforeNew?: boolean; /** Its words stand in a field meanwhile. */ changing?: boolean | undefined }>()
const emit = defineEmits<{ open: [file: Id] }>()
const { t } = useI18n()
const words = useWords()
const react = useReact()

/** The answers in its thread, unless this is the thread. */
const replies = computed(() => (props.thread === undefined ? (places.value.get(props.message.id) ?? []).filter(({ deletedAt }) => deletedAt === undefined) : []))
/** Who answered, the first to do so first. */
const answering = computed(() => [...new Set(replies.value.map(({ from }) => from))].map((id) => ({ id, name: personOf(state, id).name })))
const outcome = computed(() => state.threads[props.message.id]?.outcome)
/** Until there is one: the question in the thread that still waits for its answer. The one that is most urgent for you stands under the head of the channel. */
const open = computed(() => { const asked = openIn(replies.value); return asked?.id === urgentIn(state, props.message.in)?.id ? undefined : asked })
/** Put aside by itself, and when it comes back. */
const kept = computed(() => {
  const item = state.items[props.message.id]
  if (item?.message === undefined || item.state !== 'later' || (item.until !== undefined && item.until <= words.now())) return undefined
  return item.until === undefined ? t('chat.kept.later') : t('chat.kept.until', { when: words.at(item.until) })
})
const reactions = computed(() => shownReactions(props.message))
/** The first message of the thread on the screen: under it stands how many answered, then the answers. */
const isRoot = computed(() => props.thread === props.message.id)
const answers = computed(() => (isRoot.value ? (places.value.get(props.message.id) ?? []).filter(({ deletedAt }) => deletedAt === undefined).length : 0))
</script>

<template>
  <template v-if="message.deletedAt === undefined">
    <CallNote v-if="message.call" :call="message.call" :changing="changing" @open="emit('open', $event)" />
    <MessageFiles v-if="message.files?.length" :files="message.files" @open="emit('open', $event)" />
    <Question v-if="message.decision" :message="message" :quoted="quoted" />
    <ReactionBar v-if="reactions.length > 0" class="marks" :reactions="reactions" :readonly="quoted" action="toggleReaction" @toggle="react(message.id, $event)" />
  </template>
  <Strangers v-if="message.from === state.me && message.deletedAt === undefined" :message="message" />
  <p v-if="message.pinned && !message.deletedAt" class="note"><Icon name="pin" size="sm" />{{ t('chat.talk.pinnedBy', { name: words.who(message.pinned.by) }) }}</p>
  <p v-if="kept && !message.deletedAt" class="note"><Icon name="clock" size="sm" />{{ kept }}</p>
  <p v-if="thread !== undefined && message.alsoInChannel" class="note"><Icon name="corner-down-right" size="sm" />{{ t('chat.send.wasAlso', { name: words.where(message.in) }) }}</p>
  <p v-if="replies.length > 0" class="thread">
    <AvatarGroup :people="answering" :label="t('chat.talk.answered')" size="xs" static />
    <RouterLink :to="addressOf({ conversation: message.in, thread: message.id })">{{ t('chat.talk.replies', replies.length) }}</RouterLink>
    <span>{{ t('chat.talk.last', { time: words.by(replies.at(-1)!.at) }) }}</span>
  </p>
  <p v-if="open" class="outcome">
    <Icon name="clock" size="sm" />
    <RouterLink :to="addressOf({ conversation: message.in, thread: message.id }, open.id)">{{ words.asked(open) }}</RouterLink>
  </p>
  <p v-if="outcome" class="outcome">
    <Icon name="flag" size="sm" />
    <span><span class="label">{{ t('chat.outcome.label') }}</span> <RouterLink :to="addressOf({ conversation: message.in, thread: message.id }, outcome.message)">{{ words.settled(outcome) }}</RouterLink> <span class="by">{{ t('chat.outcome.by', { name: words.who(outcome.by), time: words.after(outcome.at) }) }}</span></span>
  </p>
  <p v-if="answers > 0 && !beforeNew" class="answers">{{ t('chat.talk.replies', answers) }}</p>
</template>

<style scoped>
.note { display: flex; align-items: center; gap: var(--ui-space-1); margin: var(--ui-space-1) 0 0; color: var(--ui-muted); font-size: var(--ui-text-xs); }
/* From the first message to its answers: a line from edge to edge with the number on it. */
.answers { display: flex; align-items: center; gap: var(--ui-space-3); margin: var(--ui-space-4) 0 0; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.answers::after { content: ""; flex: 1; border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.marks { margin-block-start: var(--ui-space-1); }
.thread, .outcome { margin: var(--ui-space-1) 0 0; font-size: var(--ui-text-sm); }
.thread { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-1) var(--ui-space-2); margin-block-start: var(--ui-space-2); color: var(--ui-muted); }
.thread a, .outcome a { color: var(--ui-link); font-weight: var(--ui-weight-medium); }
.outcome { display: flex; gap: var(--ui-space-2); max-width: var(--ui-measure); }
.outcome :deep(.ui-icon) { flex: none; margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); color: var(--ui-muted); }
.label, .by { color: var(--ui-muted); }
.by { margin-inline-start: var(--ui-space-2); white-space: nowrap; }
@media (pointer: coarse) {
  .thread a, .outcome a { padding-block: var(--ui-space-3); }
  .outcome:has(> a) :deep(.ui-icon) { margin-block-start: calc(var(--ui-space-3) + (1lh - var(--ui-icon-sm)) / 2); }
}
</style>
