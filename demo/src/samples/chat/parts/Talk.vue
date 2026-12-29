<script setup lang="ts">
// A conversation or a thread, from its head to the field one answers in. The same in Catch up beside
// the list and as a view of its own; what differs hangs in the slots.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Composer from '../../../../../ui/blocks/Composer/Composer.vue'
import type { ComposerMessage, ComposerSendOption } from '../../../../../ui/blocks/Composer/composer'
import MessageList from '../../../../../ui/blocks/MessageList/MessageList.vue'
import { useSample } from '../../sample'
import { useAct } from '../act'
import { isNew } from '../commands/receive'
import { deliver, deleteMessage, editId, editMessage, saveEdit } from '../commands/write'
import { urgentIn } from '../derive/decisions'
import { personIn, personOf, placeId, placeOf } from '../derive/places'
import type { Loading } from '../server'
import { addressOf } from '../places'
import { useCovers } from '../room'
import { state } from '../state'
import { places } from '../store'
import { useTalk } from '../talk'
import { useTalking } from '../talking'
import type { Id, Message, Place } from '../types'
import { useWords } from '../words'
import Beginning from './Beginning.vue'
import FirstWords from './FirstWords.vue'
import HuddleBar from './HuddleBar.vue'
import { useArrival, useNews } from './arrival'
import { useLetters } from './letters'
import { useLift, useRoomForNews, useRoomForOffer } from './lift'
import FilesLarge from './FilesLarge.vue'
import MessageActions from './MessageActions.vue'
import MessageExtras from './MessageExtras.vue'
import MessageText from './MessageText.vue'
import PersonName from './PersonName.vue'
import { useSigns } from './signs'
import TalkHead from './TalkHead.vue'
import Write from './Write.vue'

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
  sendOptions?: ComposerSendOption[] | undefined
  /** 1 where the conversation is what the page is about. */
  level?: 1 | 2 | undefined
  /** A narrow place: the head says how many are in a channel instead of what it is for. */
  brief?: boolean | undefined
  /** It stands next to its channel: its head does not name that again, and toasts leave it free. */
  beside?: boolean
  /** What there is to know about the channel stands beside it. */
  known?: boolean
  /** Closed on a phone: it slides out, and is drawn until the next one comes. */
  away?: boolean
  /** Letters act on the message that has the focus. Without it they are left to the page; `again` where they stand in the overview for the conversation beside it. */
  letters?: boolean | 'again' | undefined
}>()
const emit = defineEmits<{ read: []; /** The newest message has stood in front of somebody. */ seen: []; unread: [message: Id]; /** Out of the thread, to its first message. */ out: [] }>()
defineSlots<{ actions?: () => unknown }>()

const { t } = useI18n()
const words = useWords()
const { act, quietly } = useAct()
const { show } = useSample()
const talk = useTalk(() => props.place)
const signs = useSigns(() => talk.conversation.value)
const head = useTemplateRef('head')
const list = useTemplateRef('list')
const field = useTemplateRef<InstanceType<typeof Write>>('field')
useRoomForNews(() => (props.loading.state.value === 'ready' ? talk.messages.value.at(-1) : undefined))
const offered = useRoomForOffer(() => talk.id.value)

const authorOf = (from: Id): { name: string } => ({ name: personOf(state, from).name })
const channel = computed(() => { const at = talk.conversation.value; return at?.kind === 'channel' && props.place.thread === undefined ? at : undefined })
/** The one other person of a direct conversation. */
const person = computed(() => (props.place.thread === undefined ? personIn(state, props.place.conversation) : undefined))
/** Its thread may be the one that is open beside it. */
const urgent = computed(() => { const asked = channel.value && urgentIn(state, channel.value.id); return asked?.thread !== undefined && asked.thread === props.marked ? undefined : asked })
const { opened: talks } = useTalking()
const page = useTemplateRef<HTMLElement>('page')
const covers = useCovers(() => page.value)
useLift(useTemplateRef<HTMLElement>('foot'), () => ({ beside: props.beside, covers: covers.value, away: props.away }))
const { news, passed } = useNews({ talk, page, loading: () => props.loading.state.value, newFrom: () => props.newFrom })
const older = computed(() => (talk.fetching.value ? 'loading' : talk.hidden.value > 0 ? 'more' : undefined))

/** A refused message goes back into the field, a question into its form; it is not sent twice. */
function recall(id: Id): void {
  const message = state.messages[id]
  if (message === undefined) return
  if (message.decision) return field.value?.ask(message)
  if (message.call) return edit(message)
  void quietly(() => deleteMessage({ id }))
  talk.takeBack(message)
  void nextTick(() => field.value?.focus())
}

// ---- changing what one wrote ----
const editing = ref<Id>()
/** Of a talk it is what was noted down. */
const textOf = (id: Id): string => state.messages[id]?.call?.notes ?? state.messages[id]?.text ?? ''
/** It is kept with its message until it is saved: whoever closes the thread to look something up goes on with it. */
const edited = computed({
  get: () => (editing.value === undefined ? '' : state.drafts[editId(editing.value)]?.text ?? textOf(editing.value)),
  set: (text) => { const id = editing.value; if (id !== undefined) saveEdit({ id, text: text === textOf(id) ? undefined : text }) },
})
/** One that was left half changed, when somebody comes back to it. */
const halfway = ref<Id>()
watch(talk.id, () => {
  halfway.value = [...(talk.root.value ? [talk.root.value] : []), ...(places.value.get(talk.id.value) ?? [])].find(({ id, deletedAt }) => deletedAt === undefined && state.drafts[editId(id)] !== undefined)?.id
  editing.value = halfway.value
}, { immediate: true })
function edit(message: Message): void {
  halfway.value = undefined
  editing.value = message.id
}
function cancel(): void {
  if (editing.value !== undefined) saveEdit({ id: editing.value, text: undefined })
  editing.value = undefined
}
function editLast(): void {
  const mine = talk.messages.value.filter(({ from, deletedAt, call, decision }) => from === state.me && deletedAt === undefined && call === undefined && decision === undefined).at(-1)
  if (mine !== undefined) edit(mine)
}
const editor = ref<InstanceType<typeof Composer>>()
watch(editing, async (id) => {
  // Where one was is shown by useArrival, and the focus stays with whoever has just come.
  if (id !== undefined && id === halfway.value) return
  halfway.value = undefined
  await nextTick()
  if (id === undefined) field.value?.focus()
  else {
    list.value?.show(id)
    editor.value?.focus()
  }
})
async function save({ text }: ComposerMessage): Promise<void> {
  const id = editing.value!
  // A refusal goes to the field, which keeps the text and says why.
  await act(t('chat.talk.changed'), () => editMessage({ id, text }), 'throw')
  editing.value = undefined
}

/** The picture or drawing that is shown large. */
const large = ref<Id>()

const found = useArrival({ talk, list, loading: () => props.loading.state.value, goTo: () => props.goTo ?? halfway.value, newFrom: () => props.newFrom })
/** What could not be read is not there; what one writes meanwhile is. */
const messages = computed(() => (props.loading.state.value === 'ready' ? talk.messages.value : props.loading.state.value === 'failed' ? talk.messages.value.filter(isNew) : []))
const toNew = (): void => { if (props.newFrom !== undefined) list.value?.show(props.newFrom) }

// ---- keys ----
const current = ref<Id>()
/** Only the message under the hand has its actions. */
const actions = new Map<Id, InstanceType<typeof MessageActions>>()
const keep = (id: Id) => (each: unknown): void => { if (each) actions.set(id, each as InstanceType<typeof MessageActions>); else actions.delete(id) }
if (props.letters) {
  useLetters({
    scope: () => (list.value as { $el?: HTMLElement } | null)?.$el ?? null, message: () => (current.value === undefined ? undefined : state.messages[current.value]), inThread: () => props.place.thread !== undefined,
    actions: () => actions.get(current.value ?? ''), edit, unread: ({ id }) => emit('unread', id), out: () => emit('out'), again: props.letters === 'again',
  })
}
defineExpose({
  /** To one message, with the focus on it. */
  async show(id: Id): Promise<void> {
    talk.reveal(id)
    await nextTick()
    list.value?.show(id)
  },
  /** Into the field one answers in. */
  write: () => field.value?.focus(),
  /** To answer, or to the newest message where nobody can. */
  enter: () => (talk.closed.value === undefined ? field.value?.focus() : list.value?.focus()),
  /** `then` follows once it has left the field, also when it waited for its files. */
  submit: (then?: () => void) => field.value?.submit(then),
  /** Whether what was sent last has got there. */
  arrived: talk.arrived,
  /** Files for the message one writes. */
  take: (files: readonly File[]) => field.value?.take(files),
  /** To the first new message. */
  toNew,
  /** A new name for the thread, written where the old one stands. */
  rename: () => head.value?.rename(),
})
</script>

<template>
  <section ref="page" class="talk" :data-place="placeId(place)" :aria-label="words.titleOf(place)">
    <TalkHead ref="head" :talk="talk" :place="place" :level="level" :brief="brief" :beside="beside" :news="passed ? news : 0" @news="toNew" @asked="list?.show($event)"><template v-if="$slots.actions" #default><slot name="actions" /></template></TalkHead>
    <!-- The conversation lies over the frame and its banner: the line that is cut is said here. -->
    <Banner v-if="covers && show === 'offline'" variant="warning" wide>{{ t('chat.talk.offline') }}</Banner>
    <!-- Who opens the channel begins at what is new, and what waits for them may stand far below or in a thread: it comes before the photographs. -->
    <div v-if="urgent" class="urgent">
      <Icon name="clock" />
      <p><strong>{{ words.begin(t('chat.about.yours', { time: words.by(urgent.decision.until) })) }}</strong> <span>{{ words.puts(urgent) }}</span></p>
      <Button size="sm" :to="addressOf(placeOf(urgent), urgent.id)">{{ t('chat.asked.answer') }}</Button>
    </div>
    <MessageList
      ref="list" :key="talk.id.value" class="messages" :messages="messages" :author-of="authorOf" :me="state.me" :label="t('chat.talk.log', { name: words.titleOf(place) })"
      :new-from="newFrom" :opening="place.thread" :typing="talk.typing.value.map(({ name }) => name)" :older="older" :loading="loading.state.value === 'loading'" :error="loading.state.value === 'failed' ? t('chat.talk.loadFailed') : undefined" :marked="found ?? marked" :place-key="talk.id.value"
      @update:current="current = $event" @older="talk.loadOlder" @reload="loading.retry" @read="emit('read')" @seen="loading.state.value === 'ready' && emit('seen')" @retry="deliver" @recall="recall" @leave="field?.focus()"
    >
      <template #author="{ message }"><PersonName :id="message.from" /></template>
      <template #text="{ message }">
        <Composer v-if="editing === message.id" ref="editor" v-model="edited" editing :label="t(message.call ? 'chat.huddle.editNotes' : 'chat.talk.edit')" name="edited" :triggers="signs" :send="save" action="editMessage" @cancel="cancel" />
        <template v-else>
          <p v-if="place.thread === undefined && message.thread" class="from">
            <i18n-t keypath="chat.send.from" scope="global"><template #title><RouterLink :to="addressOf({ conversation: message.in, thread: message.thread }, message.id)">{{ words.titleOf({ conversation: message.in, thread: message.thread }) }}</RouterLink></template></i18n-t>
          </p>
          <MessageText :text="message.text" />
        </template>
      </template>
      <template #extras="{ message }"><MessageExtras :message="message" :changing="editing === message.id" :thread="place.thread" :before-new="talk.messages.value[1]?.id === newFrom" @open="large = $event" /></template>
      <!-- What is being changed has its own Buttons. -->
      <template #actions="{ message }"><MessageActions v-if="editing !== message.id" :ref="keep(message.id)" :message="message" :thread="place.thread" @edit="edit(message)" @unread="emit('unread', message.id)" /></template>
      <template #empty><Beginning v-if="channel" :channel="channel" :known="known" :closed="talk.closed.value !== undefined" @write="field?.focus()" /><FirstWords v-else-if="person" :person="person" /><EmptyState v-else icon="message-square" :title="t('chat.talk.empty')" /></template>
      <template v-if="offered" #end><div class="offered" /></template>
    </MessageList>
    <div ref="foot" class="write">
      <!-- Where the conversation covers the frame, the talk that runs stands over the field; opened, it has the bar at its own foot. -->
      <HuddleBar v-if="covers && !talks" foot class="talking" />
      <Write ref="field" :talk="talk" :place="place" :signs="signs" :send-options="sendOptions" @last="editLast" />
    </div>
    <FilesLarge v-model="large" :files="talk.messages.value.flatMap(({ files, call }) => [...(files ?? []), ...(call?.files ?? [])])" :label="t('chat.file.all', { name: words.titleOf(place) })" />
  </section>
</template>

<style scoped>
.talk { display: flex; flex-direction: column; min-width: 0; height: 100%; min-height: 0; background: var(--ui-surface); }
.from { margin: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.from :deep(a) { color: inherit; }
/* What one came for, right under the name of the channel: until when, then what. */
.urgent { flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); padding: var(--ui-space-2) var(--ui-page-p); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.urgent p { display: grid; flex: 1 1 0; min-width: min(100%, 8rem); margin: 0; font-variant-numeric: tabular-nums; }
.urgent strong { font-weight: var(--ui-weight-semibold); }
.urgent span { color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.urgent > * { flex: none; }
.messages { --ui-messages-p: var(--ui-page-p); flex: 1; min-height: 0; }
/* As high as a toast on a phone with the gap under it. */
.offered { height: calc(var(--ui-control-h) + 2 * var(--ui-space-4)); }
.talking { margin-block-end: var(--ui-space-2); }
.write { flex: none; padding: var(--ui-space-2) var(--ui-page-p) calc(var(--ui-space-4) + env(safe-area-inset-bottom, 0px)); }
/* On paper nobody writes or answers. */
@media print { .write, .urgent > :last-child { display: none; } }
</style>
