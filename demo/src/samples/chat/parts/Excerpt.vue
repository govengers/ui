<script setup lang="ts">
// A piece of a conversation, to read and not to write in: what was said around one message, or last. The
// way into the conversation stands in its head.
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import MessageList from '../../../../../ui/blocks/MessageList/MessageList.vue'
import { personOf, placeId } from '../derive/places'
import { around } from '../derive/search'
import { state } from '../state'
import { places } from '../store'
import type { Id, Message, Place } from '../types'
import { useWords } from '../words'
import { markFound } from './found'
import FilesLarge from './FilesLarge.vue'
import MessageExtras from './MessageExtras.vue'
import MessageText from './MessageText.vue'
import PersonName from './PersonName.vue'

const props = defineProps<{ place: Place; /** The one it is about; without it the last ones stand there. */ message?: Id | undefined; /** The words it was found with: they are marked in it. */ query?: string | undefined }>()
defineSlots<{ actions?: () => unknown }>()
const { t } = useI18n()
const words = useWords()

const all = computed<readonly Message[]>(() => {
  const root = props.place.thread === undefined ? undefined : state.messages[props.place.thread]
  return [...(root === undefined ? [] : [root]), ...(places.value.get(placeId(props.place)) ?? [])].filter(({ deletedAt }) => deletedAt === undefined)
})
const messages = computed(() => (props.message === undefined ? all.value.slice(-5) : around(all.value, props.message)))
const title = computed(() => words.titleOf(props.place))
const under = computed(() => {
  const at = state.conversations[props.place.conversation]
  return props.place.thread !== undefined ? t('chat.results.threadIn', { place: words.where(props.place.conversation) }) : at?.kind === 'channel' ? at.purpose : undefined
})
const large = ref<Id>()

/** The message it is about in the middle; the focus stays in the list. */
const log = useTemplateRef<HTMLElement>('log')
watch(() => props.message, async (id) => {
  await nextTick()
  if (id !== undefined) requestAnimationFrame(() => log.value?.querySelector(`[data-message="${id}"]`)?.scrollIntoView({ block: 'center' }))
}, { immediate: true, flush: 'post' })
/** After the names in it have become links. */
watch([() => props.query, messages], async ([query = '']) => {
  await nextTick()
  requestAnimationFrame(() => markFound(log.value?.querySelectorAll('[data-message] :is(.text, .ui-decision-card, .call)') ?? [], query))
}, { immediate: true, flush: 'post' })
onBeforeUnmount(() => markFound([], ''))
</script>

<template>
  <section ref="log" class="excerpt" :aria-label="title">
    <PaneHead :title="title" :subtitle="under"><template v-if="$slots.actions" #actions><slot name="actions" /></template></PaneHead>
    <MessageList :key="`${placeId(place)} ${message}`" class="messages" :messages="messages" :author-of="(from) => ({ name: personOf(state, from).name })" :me="state.me" :label="t('chat.talk.log', { name: title })" :marked="message">
      <template #author="{ message: one }"><PersonName :id="one.from" /></template>
      <template #text="{ message: one }"><MessageText :text="one.text" /></template>
      <template #extras="{ message: one }"><MessageExtras :message="one" :thread="place.thread" quoted @open="large = $event" /></template>
      <template #empty><EmptyState :title="t('chat.talk.empty')" /></template>
    </MessageList>
    <FilesLarge v-model="large" :files="messages.flatMap(({ files }) => files ?? [])" :label="t('chat.file.all', { name: title })" />
  </section>
</template>

<style scoped>
.excerpt { display: flex; flex-direction: column; min-width: 0; height: 100%; min-height: 0; }
.messages { --ui-messages-p: var(--ui-space-4); flex: 1; min-height: 0; }
</style>

<style>
/* The found words, wherever `markFound` laid the highlight. */
::highlight(chat-found) { text-decoration: underline 0.14em var(--ui-accent); }
</style>
