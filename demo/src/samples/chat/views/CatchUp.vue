<script setup lang="ts">
// The start: the conversations that wait for you, each with the reason, and the open one beside them to
// read and answer. Done and Later take it off the list and open the next one.
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import MessageList from '../../../../../ui/blocks/MessageList/MessageList.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Menu, { type MenuItem } from '../../../../../ui/Menu/Menu.vue'
import Page from '../../../../../ui/Page/Page.vue'
import Panes from '../../../../../ui/Panes/Panes.vue'
import type { PaneName } from '../../../../../ui/Panes/panes'
import { usePhone } from '../../../../../ui/media'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { useAct } from '../act'
import { followThread } from '../commands/decide'
import { dueOf, isAnswered } from '../derive/catchup'
import { addresses, messagesAt, threadOf } from '../derive/places'
import HuddleButton from '../parts/HuddleButton.vue'
import LaterMenu from '../parts/LaterMenu.vue'
import { useToastsOver } from '../parts/lift'
import Talk from '../parts/Talk.vue'
import { addressOf } from '../places'
import { tight, useWidth } from '../room'
import { useLoading } from '../server'
import { state } from '../state'
import { lines } from '../store'
import { useTalking } from '../talking'
import type { Id, Moment } from '../types'
import { useWords } from '../words'
import CatchUpList from './catchup/CatchUpList.vue'
import { useTriage } from './catchup/triage'

const { t } = useI18n()
const router = useRouter()
const words = useWords()
const { act } = useAct()
const panes = useTemplateRef<InstanceType<typeof Panes>>('panes')
const phone = usePhone()
/** One of the two at a time: Panes says so, and before it has measured the screen is a good guess that saves a jump. */
const alone = computed(() => (panes.value === null ? phone.value : panes.value.room === 'narrow'))
useToastsOver(() => (alone.value ? undefined : (panes.value?.$el as Element | undefined)?.querySelector<HTMLElement>('[data-pane="list"]')))
const loading = useLoading()
const triage = useTriage(() => alone.value)
const { open, entry, place, newFrom, tab } = triage
/** Not here yet, or it could not be read: then no conversation is said to wait, and none stands open. */
const waiting = computed(() => loading.state.value !== 'ready')
/** Also during a second try: on a phone the list stays, where it is said and asked for again. */
const failed = ref(false)
watch(loading.state, (now) => { if (now !== 'loading') failed.value = now === 'failed' })

/** Nobody has written anything yet: the first channel is where one begins. */
const first = computed(() => (Object.keys(state.messages).length === 0 ? lines.value[0]?.conversation.id : undefined))

const list = useTemplateRef<InstanceType<typeof CatchUpList>>('list')
const talk = useTemplateRef<InstanceType<typeof Talk>>('talk')
const later = useTemplateRef<InstanceType<typeof LaterMenu>>('later')

/** Answered or decided: what is left to do here is Done. A question still open for you comes first. */
const answered = computed(() => entry.value !== undefined && isAnswered(entry.value))
/** A question for you is done with its answer. */
const asks = computed(() => entry.value?.reason.kind === 'decide')

/** Nothing is done to what is not on the screen yet. */
const here = computed(() => place.value !== undefined && !waiting.value)
const waits = computed(() => here.value && entry.value !== undefined && tab.value === 'waiting')
const finish = (): void => { if (open.value !== undefined) void triage.finish(open.value) }
const snooze = (until: Moment | undefined): void => { if (open.value !== undefined) void triage.snooze(open.value, until) }
const reopen = (): void => { if (open.value !== undefined) void triage.reopen(open.value) }
const unread = (from?: string): void => { if (open.value !== undefined) void triage.markUnread(open.value, from) }
/** Only what has got there is done, and only as long as nobody has asked for something else since the press. Meanwhile one may have gone on to the next. */
function sendAndFinish(): void {
  const id = open.value
  const at = place.value
  if (id === undefined || at === undefined) return
  const forMe = (): Id | undefined => messagesAt(state, at).filter((message) => addresses(state, message)).at(-1)?.id
  const last = forMe()
  void talk.value?.submit(async () => {
    if (await talk.value?.arrived() && forMe() === last && triage.forYou.value.some((each) => each.id === id)) await triage.finish(id)
  })
}
/** From anywhere in the view; in the list ItemList has the same keys. */
function move(step: 1 | -1): void {
  const ids = list.value?.ids() ?? []
  const next = ids[ids.indexOf(open.value ?? '') + step]
  if (next === undefined) return
  triage.choose(next)
  void list.value?.focusRow(next)
}

// Whoever has pressed Later or Done goes on in the list: at the head of the next conversation the same Button has
// the focus, and Enter would press it again.
watch([open, alone], async ([id, single], [before, was]) => {
  // Another width closes nothing: nobody has gone anywhere.
  if (single !== was) return
  const above = document.activeElement?.closest('[data-pane="main"] .ui-pane-head') != null
  await nextTick()
  if (!single && above) void list.value?.focusRow(id)
  // Back on a phone, from another one than the row that was pressed: Panes knows only that one.
  else if (single && id === undefined && document.activeElement?.matches('body, .ui-pane')) void list.value?.focusRow(before)
})

/** On a phone the pane that is seen; the address says what is open, so the way back of the browser closes it. */
const pane = computed<PaneName>({
  get: () => (alone.value && place.value !== undefined && !failed.value ? 'main' : 'list'),
  set(name) {
    if (name !== 'list' || !alone.value || place.value === undefined) return
    if (typeof history.state?.back === 'string') router.back()
    else triage.choose(undefined)
  },
})
/** What the pane shows: a conversation that slides out on a phone is still in it. */
const shown = shallowRef(place.value)
watch([place, alone], ([now, single]) => { if (now !== undefined || !single) shown.value = now })

const talkWidth = useWidth(() => (panes.value?.$el as Element | undefined)?.querySelector('[data-pane="main"]'))
/** Icons in place of words at the head of the conversation. */
const short = computed(() => talkWidth.value > 0 && talkWidth.value < tight)

/** Whoever asks for five minutes is called from where they ask. */
const talking = useTalking()
const direct = computed(() => { const at = state.conversations[place.value?.conversation ?? '']; return at?.kind === 'direct' ? at.id : undefined })

const more = computed<MenuItem[]>(() => {
  const at = place.value
  if (at === undefined) return []
  const follows = at.thread !== undefined && threadOf(state, at.thread).followers.includes(state.me)
  return [
    ...(short.value && direct.value ? [{ label: t('chat.huddle.start'), action: 'startHuddle', run: () => void talking.start(at.conversation) }] : []),
    { label: t('chat.item.unread'), action: 'markUnread', run: () => unread() },
    { label: t('chat.talk.openIn', { place: words.where(at.conversation) }), to: addressOf({ conversation: at.conversation }, at.thread) },
    ...(at.thread === undefined ? [] : [{ label: t(follows ? 'chat.talk.unfollow' : 'chat.talk.follow'), action: 'followThread', run: () => void act(t(follows ? 'chat.talk.unfollowed' : 'chat.talk.followed'), () => followThread({ thread: at.thread!, follow: !follows })) }, { label: t('chat.thread.change'), action: 'renameThread', run: () => talk.value?.rename() }]),
  ]
})

// The list answers these itself while the focus is in it, and lists them; so they do before anything has the focus.
// In a conversation the arrows are for reading: they scroll through what is longer than the screen.
useShortcuts(() => t('chat.keys.list'), () => {
  const arrows = document.activeElement?.closest('[data-pane="main"]') == null
  return [
    { keys: arrows ? ['j', 'arrowdown'] : 'j', label: t('chat.keys.next'), run: () => move(1), repeat: true, when: !waiting.value },
    { keys: arrows ? ['k', 'arrowup'] : 'k', label: t('chat.keys.previous'), run: () => move(-1), repeat: true, when: !waiting.value },
  ]
}, { listed: false })
useShortcuts(() => t('chat.keys.list'), () => [
  { keys: 'r', label: t('chat.keys.reply'), run: () => talk.value?.write(), when: here.value },
  { keys: 'e', label: t('chat.item.done'), run: finish, when: waits.value },
  { keys: 'h', label: t('chat.item.later'), run: () => later.value?.open(), when: waits.value },
  { keys: 'u', label: t('chat.item.unread'), run: () => unread(), when: here.value },
  { keys: 'mod+j', label: t('chat.keys.firstNew'), run: () => talk.value?.toNew(), when: here.value && newFrom.value !== undefined, inFields: true },
  { keys: 'mod+shift+enter', label: t('chat.keys.sendDone'), run: sendAndFinish, when: waits.value && !asks.value, inFields: true },
])
</script>

<template>
  <Page width="fill" data-page="chat.catch-up">
    <Panes
      ref="panes" v-model="pane" covers="opened" remember="chat.catchUp"
      :list="{ label: t('chat.nav.catchUp'), size: 22, min: 18, max: 30, bare: true }" :main="{ label: place ? words.titleOf(place) : t('chat.nav.conversations'), of: open, min: 26, bare: true }"
    >
      <template #list><CatchUpList ref="list" :triage="triage" :loading="loading" :waits="waiting" :alone="alone" :first="alone ? first : undefined" @write="talk?.write()" /></template>
      <template #main>
        <MessageList v-if="loading.state.value === 'loading'" class="coming" loading :messages="[]" :author-of="() => ({ name: '' })" :label="t('chat.nav.conversations')" />
        <div v-else-if="waiting" />
        <Talk
          v-else-if="shown" ref="talk" :level="alone ? 1 : 2" :brief="alone || short" :away="pane === 'list' && alone" :place="shown" :loading="loading" :new-from="newFrom" :go-to="entry?.item.message"
          :send-options="waits && !asks ? [{ label: t('chat.talk.sendDone'), icon: 'check', action: 'sendMessage', run: sendAndFinish }] : undefined"
          @read="triage.read" @seen="triage.seen" @unread="unread"
        >
          <template #actions>
            <HuddleButton v-if="direct && !short" :conversation="direct" />
            <template v-if="waits">
              <LaterMenu ref="later" :short="short" keys="h" :due="entry && dueOf(entry)" @choose="snooze" />
              <Button v-if="!asks" :variant="answered ? 'primary' : short ? 'ghost' : 'secondary'" :label="short ? t('chat.item.done') : undefined" data-action="finishItem" keys="e" @click="finish"><template #icon><Icon name="check" /></template><template v-if="!short" #default>{{ t('chat.item.done') }}</template></Button>
            </template>
            <Button v-else-if="entry" data-action="reopenItem" @click="reopen">{{ t('chat.catchUp.reopen') }}</Button>
            <Menu :items="more" :label="t('chat.talk.more')" />
          </template>
        </Talk>
        <EmptyState v-else-if="first" class="first" icon="message-square" :title="t('chat.catchUp.emptyWorkspace')"><template #action><Button variant="primary" :to="addressOf({ conversation: first })">{{ t('chat.talk.write', { name: words.where(first) }) }}</Button></template></EmptyState>
        <p v-else-if="triage.some.value" class="none">{{ t('chat.catchUp.choose') }}</p>
      </template>
    </Panes>
  </Page>
</template>

<style scoped>
.coming { --ui-messages-p: var(--ui-page-p); flex: 1; min-height: 0; padding-block-start: var(--ui-pane-head-h); }
.first { margin: auto; }
.none { flex: 1; display: grid; place-items: center; margin: 0; padding: var(--ui-page-p); color: var(--ui-muted); }
</style>
