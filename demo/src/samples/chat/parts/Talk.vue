<script setup lang="ts">
// A conversation or a thread, from its head to the field one answers in. The same in Catch up beside
// the list and as a view of its own; what differs hangs in the slots.
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import type { MenuItem } from '../../../../../ui/Menu/Menu.vue'
import Composer from '../../../../../ui/blocks/Composer/Composer.vue'
import type { ComposerMessage } from '../../../../../ui/blocks/Composer/composer'
import MessageList from '../../../../../ui/blocks/MessageList/MessageList.vue'
import { useAct } from '../act'
import { joinChannel } from '../commands/channels'
import { deliver, editMessage, deleteMessage } from '../commands/write'
import { personOf } from '../derive/places'
import type { Loading } from '../server'
import { state } from '../state'
import { useTalk } from '../talk'
import type { Id, Message, Place } from '../types'
import { useWords } from '../words'
import { useAttached } from './attached'
import { useLift } from './lift'
import FilesLarge from './FilesLarge.vue'
import MessageActions from './MessageActions.vue'
import MessageExtras from './MessageExtras.vue'
import MessageText from './MessageText.vue'
import PersonName from './PersonName.vue'
import { useSigns } from './signs'
import TalkHead from './TalkHead.vue'

const props = defineProps<{
  place: Place
  loading: Loading
  /** The first message that is new: the line stands above it. */
  newFrom?: Id | undefined
  /** Its thread is open beside it. */
  marked?: Id | undefined
  /** A search or a link leads to this one. */
  goTo?: Id | undefined
  /** More ways to send, behind the arrow beside Send. */
  sendOptions?: MenuItem[] | undefined
  /** 1 where the conversation is what the page is about. */
  level?: 1 | 2 | undefined
}>()
const emit = defineEmits<{ read: []; unread: [message: Id] }>()
defineSlots<{ actions?: () => unknown }>()

const { t } = useI18n()
const words = useWords()
const { ask, act, quietly } = useAct()
const talk = useTalk(() => props.place)
const { chips, take } = useAttached(() => talk.id.value)
const signs = useSigns(() => talk.conversation.value)
const list = useTemplateRef('list')
const composer = useTemplateRef<InstanceType<typeof Composer>>('composer')
useLift(useTemplateRef<HTMLElement>('foot'))

const authorOf = (from: Id): { name: string } => ({ name: personOf(state, from).name })
/** How many are new from the line on, your own left out. */
const news = computed(() => {
  const from = talk.messages.value.findIndex(({ id }) => id === props.newFrom)
  return from < 0 ? 0 : talk.messages.value.slice(from).filter((message) => message.from !== state.me && message.deletedAt === undefined).length
})
/** The line of the new ones is above the screen: only then the head leads back to it. */
const passed = ref(false)
const page = useTemplateRef<HTMLElement>('page')
watch(() => [props.newFrom, props.loading.state.value, talk.id.value], async (_, __, onCleanup) => {
  passed.value = false
  let observer: IntersectionObserver | undefined
  onCleanup(() => observer?.disconnect())
  await nextTick()
  const row = props.newFrom === undefined ? null : page.value?.querySelector(`[data-message="${props.newFrom}"]`)
  if (!row || typeof IntersectionObserver === 'undefined') return
  observer = new IntersectionObserver(([entry]) => { passed.value = !entry!.isIntersecting && entry!.boundingClientRect.top < entry!.rootBounds!.top }, { root: row.closest('[role="log"]') })
  observer.observe(row)
}, { immediate: true, flush: 'post' })
const older = computed(() => (talk.fetching.value ? 'loading' : talk.hidden.value > 0 ? 'more' : undefined))
const closed = computed(() => (talk.closed.value === undefined ? undefined : t(`chat.closed.${talk.closed.value}`, { name: poster.value })))
const poster = computed(() => {
  const at = talk.conversation.value
  return at?.kind === 'channel' && at.postOnly?.[0] !== undefined ? words.who(at.postOnly[0]) : ''
})

async function send({ text, chips: files }: ComposerMessage): Promise<void> {
  await ask(() => talk.send({ text, files: files.map(({ id }) => id) }))
}
/** From reading to writing: the field stands where the Button was. */
async function join(): Promise<void> {
  const id = props.place.conversation
  if (!await act(t('chat.channels.wasJoined', { name: words.where(id) }), () => joinChannel({ id }))) return
  await nextTick()
  composer.value?.focus()
}
/** A refused message goes back into the field; it is not sent twice. */
function recall(id: Id): void {
  const message = state.messages[id]
  if (message === undefined) return
  void quietly(() => deleteMessage({ id }))
  talk.draft.value = message.text
  void nextTick(() => composer.value?.focus())
}

// ---- changing what one wrote ----
const editing = ref<Id>()
const edited = ref('')
function edit(message: Message): void {
  edited.value = message.text
  editing.value = message.id
}
function editLast(): void {
  const mine = talk.messages.value.filter(({ from, deletedAt, call }) => from === state.me && deletedAt === undefined && call === undefined).at(-1)
  if (mine !== undefined) edit(mine)
}
const editor = ref<InstanceType<typeof Composer>>()
watch(editing, async (id) => {
  await nextTick()
  if (id === undefined) composer.value?.focus()
  else {
    list.value?.show(id)
    editor.value?.focus()
  }
})
async function save({ text }: ComposerMessage): Promise<void> {
  const id = editing.value!
  if (await act(t('chat.talk.changed'), () => editMessage({ id, text }))) editing.value = undefined
}
watch(talk.id, () => { editing.value = undefined })

/** The picture or drawing that is shown large. */
const large = ref<Id>()

// ---- where one begins to read ----
/** The question that waits here for you, when it is the last thing said. */
const asked = computed(() => {
  const last = talk.messages.value.at(-1)
  return last?.decision?.of === state.me && last.decision.status === 'open' ? last.id : undefined
})
// MessageList begins at the first new message. A question comes first: everything it takes stands on its card, what led to it above.
watch(() => [talk.id.value, props.loading.state.value], async () => {
  if (asked.value === undefined || props.loading.state.value !== 'ready' || props.goTo !== undefined) return
  await nextTick()
  requestAnimationFrame(() => list.value?.toEnd())
}, { immediate: true, flush: 'post' })
/** The one that was looked for stands out for a moment. */
const found = ref<Id>()
let fading: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => clearTimeout(fading))
watch(() => [talk.id.value, props.goTo, props.loading.state.value], async () => {
  const id = props.goTo
  if (id === undefined || props.loading.state.value !== 'ready') return
  talk.reveal(id)
  found.value = id
  clearTimeout(fading)
  fading = setTimeout(() => { found.value = undefined }, 2000)
  await nextTick()
  requestAnimationFrame(() => list.value?.show(id))
}, { immediate: true, flush: 'post' })
const toNew = (): void => { if (props.newFrom !== undefined) list.value?.show(props.newFrom) }
defineExpose({
  /** Into the field one answers in. */
  write: () => composer.value?.focus(),
  submit: () => composer.value?.submit(),
  /** To the first new message. */
  toNew,
})
</script>

<template>
  <section ref="page" class="talk" :aria-label="words.titleOf(place)">
    <TalkHead :talk="talk" :place="place" :level="level" :news="passed ? news : 0" @news="toNew"><template v-if="$slots.actions" #default><slot name="actions" /></template></TalkHead>
    <MessageList
      ref="list" :key="talk.id.value" class="messages" :messages="loading.state.value === 'ready' ? talk.messages.value : []" :author-of="authorOf" :me="state.me" :label="t('chat.talk.log', { name: words.titleOf(place) })"
      :new-from="newFrom" :typing="talk.typing.value.map(({ name }) => name)" :older="older" :loading="loading.state.value === 'loading'" :error="loading.state.value === 'failed' ? t('chat.talk.loadFailed') : undefined" :marked="found ?? marked"
      @older="talk.loadOlder" @reload="loading.retry" @read="emit('read')" @retry="deliver" @recall="recall" @leave="composer?.focus()"
    >
      <template #author="{ message }"><PersonName :id="message.from" /></template>
      <template #text="{ message }">
        <Composer v-if="editing === message.id" ref="editor" v-model="edited" editing :label="t('chat.talk.edit')" name="edited" :triggers="signs" :send="save" action="editMessage" @cancel="editing = undefined" />
        <MessageText v-else :text="message.text" />
      </template>
      <template #extras="{ message }"><MessageExtras :message="message" :thread="place.thread" @open="large = $event" /></template>
      <template #actions="{ message }"><MessageActions :message="message" :thread="place.thread" @edit="edit(message)" @unread="emit('unread', message.id)" /></template>
      <template #empty><EmptyState icon="message-square" :title="t('chat.talk.empty')" /></template>
    </MessageList>
    <div ref="foot" class="write">
      <Composer
        ref="composer" :closed="closed" :key="talk.id.value" v-model="talk.draft.value" v-model:chips="chips" :name="place.thread === undefined ? 'message' : 'reply'" :label="words.readers(talk.conversation.value, place.thread !== undefined)"
        :send="send" action="sendMessage" :triggers="signs" attach :autofocus="place.thread !== undefined && talk.messages.value.length < 2" :formats="['bold', 'italic', 'link']" :send-options="sendOptions" @files="take" @last="editLast"
      >
        <template v-if="talk.closed.value === 'notMember'" #closed><Button size="sm" variant="primary" data-action="joinChannel" @click="join">{{ t('chat.channels.join') }}</Button></template>
      </Composer>
    </div>
    <FilesLarge v-model="large" :files="talk.messages.value.flatMap(({ files }) => files ?? [])" :label="t('chat.file.all', { name: words.titleOf(place) })" />
  </section>
</template>

<style scoped>
.talk { display: flex; flex-direction: column; min-width: 0; height: 100%; min-height: 0; background: var(--ui-surface); }
.messages { --ui-messages-p: var(--ui-page-p); flex: 1; min-height: 0; }
.write { flex: none; padding: var(--ui-space-2) var(--ui-page-p) calc(var(--ui-space-4) + env(safe-area-inset-bottom, 0px)); }
</style>
