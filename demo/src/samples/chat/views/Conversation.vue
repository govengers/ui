<script setup lang="ts">
// A channel or a direct conversation, and beside it the thread that is open. Where there is no room for
// both the thread lies over it; on a phone the list, the conversation and the thread are a screen each.
import { computed, nextTick, onScopeDispose, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Menu, { type MenuItem } from '../../../../../ui/Menu/Menu.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PaneFoot from '../../../../../ui/Panes/PaneFoot.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import Panes from '../../../../../ui/Panes/Panes.vue'
import type { PaneName, SidePane } from '../../../../../ui/Panes/panes'
import DropOverlay from '../../../../../ui/blocks/FileUpload/DropOverlay.vue'
import { usePhone } from '../../../../../ui/media'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { useAct } from '../act'
import { followThread } from '../commands/decide'
import { markUnread } from '../commands/triage'
import ConversationList from '../ConversationList.vue'
import { isMine, threadOf, unreadFrom } from '../derive/places'
import HuddleBar from '../parts/HuddleBar.vue'
import HuddleButton from '../parts/HuddleButton.vue'
import HuddlePane from '../parts/HuddlePane.vue'
import PeopleButton from '../parts/PeopleButton.vue'
import Talk from '../parts/Talk.vue'
import { addressOf } from '../places'
import { useReading } from '../reading'
import { useTalking } from '../talking'
import { useLoading } from '../server'
import { state } from '../state'
import { lines } from '../store'
import type { Id, Place } from '../types'
import { useWords } from '../words'
import About from './about/About.vue'
import AboutDirect from './about/AboutDirect.vue'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const words = useWords()
const { act } = useAct()
const loading = useLoading()
const phone = usePhone()
const panes = useTemplateRef<InstanceType<typeof Panes>>('panes')
const single = computed(() => panes.value?.room === 'narrow')

// ---- what the address says ----
const asked = computed(() => String(route.params['id'] ?? ''))
/** There, and yours to read: of a private channel others do not know that it exists. */
const known = computed(() => {
  const at = state.conversations[asked.value]
  return at === undefined || (at.kind === 'channel' && at.private && !isMine(state, at.id)) ? undefined : at.id
})
// Whoever leaves a private channel has nothing left to read in it.
watch(known, (now, was) => { if (now === undefined && was === asked.value) void router.replace({ name: 'catchUp' }) })
const main = computed<Place | undefined>(() => (known.value === undefined ? undefined : { conversation: known.value }))
const side = computed<Place | undefined>(() => {
  const thread = route.params['thread']
  return known.value === undefined || typeof thread !== 'string' || state.messages[thread]?.in !== known.value ? undefined : { conversation: known.value, thread }
})
/** The talk of this conversation, beside it. */
const talking = useTalking()
const huddling = computed(() => side.value === undefined && route.query['side'] === 'huddle' && known.value !== undefined && talking.talk.value?.id === known.value)
/** The message a search or a link led to. */
const meant = computed(() => (typeof route.query['m'] === 'string' ? route.query['m'] : undefined))
const page = computed(() => (asked.value === '' ? 'chats' : side.value ? 'thread' : state.conversations[asked.value]?.kind === 'direct' ? 'direct' : 'channel'))
/** On a phone a conversation that slides out is still in its pane. */
const shown = ref(main.value)
watch([main, phone], ([now, list]) => { if (now !== undefined || !list) shown.value = now })

/** Where the person is. What is closed leads back to where one came from, without a step more in the history. */
const pane = computed<PaneName>({
  get: () => (side.value !== undefined || huddling.value || looking.value ? 'side' : asked.value === '' && phone.value ? 'list' : 'main'),
  set(name) {
    if (name === 'list' && asked.value !== '') leave()
    else if (name === 'main' && side.value !== undefined) back(addressOf({ conversation: side.value.conversation }))
    else if (name === 'main' && huddling.value) closeTalk()
    looking.value = name === 'side' && side.value === undefined && !huddling.value
  },
})
/** The talk goes on without its pane; a call that nobody took is over with it. */
function closeTalk(): void {
  if (talking.talk.value?.state === 'unanswered') void talking.leave()
  else withoutTalk()
}
/** Its pane was a step of its own: with it the step goes, or Back would lead from the conversation to the same conversation. */
function withoutTalk(): void {
  const before: unknown = history.state?.back
  const at = typeof before === 'string' ? router.resolve(before) : undefined
  if (at?.path === route.path && at.query['side'] === undefined) router.back()
  else void router.replace(addressOf({ conversation: known.value! }))
}
watch(huddling, (now, was) => { if (was && !now && route.query['side'] === 'huddle' && side.value === undefined && known.value !== undefined) withoutTalk() })
function back(to: RouteLocationRaw): void {
  const before: unknown = history.state?.back
  if (typeof before === 'string' && router.resolve(before).path === router.resolve(to).path) router.back()
  else void router.replace(to) // Nobody comes back to what they closed; before it is where they came from.
}

/** Where it was opened from, when that was no other conversation: the results of a search, the files, all channels. There leads the way back, and it says so. */
const from = computed(() => {
  void route.fullPath
  const before: unknown = history.state?.back
  const at = typeof before === 'string' ? router.resolve(before) : undefined
  return at === undefined || /^\/[cd]\//.test(at.path) ? undefined : at
})
function leave(): void {
  if (from.value !== undefined) router.back()
  else void router.push('/chats')
}

// ---- reading ----
const inMain = useReading(() => (single.value && side.value !== undefined ? undefined : main.value))
const inSide = useReading(() => side.value)
async function unread(place: Place, message: Id, reading: typeof inMain): Promise<void> {
  const from = unreadFrom(state, place, message)
  if (from !== undefined && await act(t('chat.item.markedUnread', { title: words.titleOf(place) }), () => markUnread({ place, message: from }))) reading.leaveUnread(from)
}

// ---- beside the channel ----
/** A thread, else what there is to know about the channel. The person puts that away, and it stays so. */
const channel = computed(() => { const at = state.conversations[shown.value?.conversation ?? '']; return at?.kind === 'channel' ? at : undefined })
/** With whom one writes here. */
const direct = computed(() => { const at = state.conversations[shown.value?.conversation ?? '']; return at?.kind === 'direct' ? at : undefined })
const about = useTemplateRef<InstanceType<typeof About>>('about')
/** Where it does not fit beside the messages it was asked for. */
const looking = ref(false)
watch(known, () => { looking.value = false })
// A pin or a file leads to its message, here too, and to the same one again: it is not behind this.
onScopeDispose(router.afterEach(() => { looking.value = false }))
const beside = computed<SidePane | undefined>(() => {
  if (side.value !== undefined) return { label: words.titleOf(side.value), of: side.value.thread, size: 24, min: 20, bare: true, closes: true }
  if (huddling.value) return { label: t('chat.huddle.huddle'), of: known.value, size: 24, min: 20, closes: true }
  if (direct.value) return { label: t('chat.about.short'), of: direct.value.id, size: 24, min: 20, folds: true }
  return channel.value && { label: t('chat.about.short'), of: channel.value.id, size: 24, min: 20, folds: true }
})
async function toPeople(): Promise<void> {
  if (side.value !== undefined) await router.push(addressOf({ conversation: side.value.conversation }))
  panes.value?.open('side')
  await nextTick()
  about.value?.toPeople()
}

const follows = computed(() => side.value !== undefined && threadOf(state, side.value.thread!).followers.includes(state.me))
const follow = (): void => { const thread = side.value!.thread!, next = !follows.value; void act(t(next ? 'chat.talk.followed' : 'chat.talk.unfollowed'), () => followThread({ thread, follow: next })) }

/** On a phone the name has the room: what one seldom does stands behind the dots. */
const threadActs = computed<MenuItem[]>(() => [
  { label: t(follows.value ? 'chat.talk.unfollow' : 'chat.talk.follow'), action: 'followThread', run: follow },
  { label: t('chat.thread.change'), action: 'renameThread', run: () => talks.side.value?.rename() },
])

// ---- keys ----
const talks = { main: useTemplateRef<InstanceType<typeof Talk>>('mainTalk'), side: useTemplateRef<InstanceType<typeof Talk>>('sideTalk') }
/** Out of the thread to the message it hangs on; where only one of them has room the thread closes. */
function out(): void {
  if (panes.value?.room === 'wide') void talks.main.value?.show(side.value!.thread!)
  else pane.value = 'main'
}
// Whoever opens a thread wants to answer in it, and goes on at its first message when it is closed, however that
// happens. A finger gets no keyboard over the replies it came to read.
watch(() => side.value?.thread, async (now, was) => {
  const wasIn = document.activeElement?.closest('[data-pane="side"]')
  await nextTick()
  requestAnimationFrame(() => {
    if (now !== undefined) { if (meant.value === undefined && matchMedia('(pointer: fine)').matches) talks.side.value?.enter() }
    else if (was !== undefined && wasIn) void talks.main.value?.show(was)
  })
})
/** The next conversation with something new, round and round. */
const nextNew = computed(() => {
  const at = lines.value.findIndex(({ conversation }) => conversation.id === known.value)
  return [...lines.value.slice(at + 1), ...lines.value.slice(0, Math.max(0, at))].find(({ unread, count }) => unread || count > 0)?.conversation.id
})
const searched = computed(() => from.value?.name === 'search')
/** Escape, in a field, too: a result one looked into leads back to the results. Else out of the thread, whose draft stays; then what is new here is read. */
function leaveField(): void {
  if (searched.value) router.back()
  else if (side.value !== undefined && document.activeElement?.closest('[data-pane="side"]')) pane.value = 'main'
  else inMain.read()
}
useShortcuts(() => (main.value === undefined ? '' : words.titleOf(main.value)), () => [
  { keys: 'r', label: t('chat.keys.reply'), run: () => (talks.side.value ?? talks.main.value)?.write(), when: main.value !== undefined },
  { keys: 'n', label: t('chat.keys.nextNew'), run: () => void router.push(addressOf({ conversation: nextNew.value! })), when: nextNew.value !== undefined },
  { keys: 'mod+j', label: t('chat.keys.firstNew'), run: () => (talks.side.value ?? talks.main.value)?.toNew(), when: main.value !== undefined, inFields: true },
  { keys: 'escape', label: t(searched.value ? 'chat.keys.results' : 'chat.keys.read'), run: leaveField, when: searched.value || side.value !== undefined || inMain.newFrom.value !== undefined, inFields: true },
])
</script>

<template>
  <Page width="fill" :data-page="`chat.${page}`" :data-title="side ? `${words.titleOf(side)}, ${words.where(side.conversation)}` : undefined">
    <EmptyState v-if="asked !== '' && known === undefined" kind="not-found" page :title="t('chat.talk.unknown')" :description="t('chat.talk.unknownText')"><template #action><Button variant="primary" :to="{ name: 'channels' }">{{ t('chat.channels.browse') }}</Button><Button :to="{ name: 'catchUp' }">{{ t('chat.nav.catchUp') }}</Button></template></EmptyState>
    <Panes
      v-else ref="panes" v-model="pane" covers="opened" remember="chat.conversation" :list="phone ? { label: t(from?.meta.title as string | undefined ?? 'chat.nav.chats'), size: 16 } : undefined"
      :main="{ label: shown ? words.where(shown.conversation) : t('chat.nav.conversations'), bare: true }" :side="beside"
    >
      <template v-if="phone" #list><PaneHead :title="t('chat.nav.chats')" :level="main ? 2 : 1"><template #actions><Button size="sm" :to="{ name: 'channels' }">{{ t('chat.channels.browse') }}</Button></template></PaneHead><ConversationList class="chats" /></template>
      <template #main>
        <Talk v-if="shown" ref="mainTalk" letters :level="1" :brief="single" :place="shown" :loading="loading" :new-from="inMain.newFrom.value" :known="!single && panes?.isSeen('side') === true && !huddling && side === undefined" :marked="side?.thread" :go-to="side ? undefined : meant" @read="inMain.read" @seen="inMain.seen" @unread="unread(shown, $event, inMain)">
          <template #actions><PeopleButton v-if="channel && !single" :channel="channel" @click="toPeople" /><HuddleButton :conversation="shown.conversation" :short="single || channel !== undefined" :open="huddling" /></template>
        </Talk>
        <div v-else class="none"><h1 class="ui-visually-hidden">{{ t('chat.nav.chats') }}</h1>{{ t('chat.catchUp.choose') }}</div>
      </template>
      <template v-if="beside" #side>
        <Talk v-if="side" ref="sideTalk" letters="again" :level="single ? 1 : 2" :brief="single" :beside="panes != null && !single" @out="out" :place="side" :loading="loading" :new-from="inSide.newFrom.value" :go-to="meant" @read="inSide.read" @seen="inSide.seen" @unread="unread(side, $event, inSide)">
          <template v-if="single" #actions><Menu :items="threadActs" :label="t('chat.talk.more')" /></template>
          <template v-else #actions><Button variant="ghost" :label="t(follows ? 'chat.thread.follow' : 'chat.thread.followNot')" :data-off="!follows || undefined" data-action="followThread" @click="follow"><template #icon><Icon :name="follows ? 'bell' : 'bell-off'" /></template></Button></template>
        </Talk>
        <HuddlePane v-else-if="huddling" @write="talks.main.value?.write()" />
        <AboutDirect v-else-if="direct" :key="direct.id" :conversation="direct" />
        <About v-else-if="channel" ref="about" :key="channel.id" :channel="channel" :beside="panes?.room === 'wide'" />
        <!-- It covers the field with its bar: mute and leave come along. -->
        <PaneFoot v-if="single && !side && !huddling && (talking.talk.value || talking.ended.value)"><HuddleBar foot class="along" /></PaneFoot>
      </template>
    </Panes>
    <DropOverlay v-if="main" :title="t('chat.send.drop', { name: words.titleOf(side ?? main) })" :paste="false" @files="(talks.side.value ?? talks.main.value)?.take($event)" />
  </Page>
</template>

<style scoped>
.chats { padding: 0 var(--ui-space-2) var(--ui-space-6); }
.along { flex: 1; }
.none { display: grid; place-items: center; height: 100%; margin: 0; color: var(--ui-muted); }
</style>
