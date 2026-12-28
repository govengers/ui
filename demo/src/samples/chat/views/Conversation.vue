<script setup lang="ts">
// A channel or a direct conversation, and beside it the thread that is open. Where there is no room for
// both the thread lies over it; on a phone the list, the conversation and the thread are a screen each.
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import Panes from '../../../../../ui/Panes/Panes.vue'
import type { PaneName } from '../../../../../ui/Panes/panes'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { useAct } from '../act'
import { followThread } from '../commands/decide'
import { markUnread } from '../commands/triage'
import ConversationList from '../ConversationList.vue'
import { threadOf } from '../derive/places'
import Talk from '../parts/Talk.vue'
import { addressOf } from '../places'
import { useReading } from '../reading'
import { usePhone } from '../room'
import { useLoading } from '../server'
import { state } from '../state'
import type { Id, Place } from '../types'
import { useWords } from '../words'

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
const known = computed(() => (state.conversations[asked.value] === undefined ? undefined : asked.value))
const main = computed<Place | undefined>(() => (known.value === undefined ? undefined : { conversation: known.value }))
const side = computed<Place | undefined>(() => {
  const thread = route.params['thread']
  return known.value === undefined || typeof thread !== 'string' || state.messages[thread]?.in !== known.value ? undefined : { conversation: known.value, thread }
})
/** The message a search or a link led to. */
const meant = computed(() => (typeof route.query['m'] === 'string' ? route.query['m'] : undefined))
const page = computed(() => (asked.value === '' ? 'chats' : side.value ? 'thread' : state.conversations[asked.value]?.kind === 'direct' ? 'direct' : 'channel'))
/** On a phone a conversation that slides out is still in its pane. */
const shown = ref(main.value)
watch([main, phone], ([now, list]) => { if (now !== undefined || !list) shown.value = now })

/** Where the person is. What is closed leads back to where one came from, without a step more in the history. */
const pane = computed<PaneName>({
  get: () => (side.value !== undefined ? 'side' : asked.value === '' && phone.value ? 'list' : 'main'),
  set(name) {
    if (name === 'list' && asked.value !== '') back('/chats')
    else if (name === 'main' && side.value !== undefined) back(addressOf({ conversation: side.value.conversation }))
  },
})
function back(to: RouteLocationRaw): void {
  const before: unknown = history.state?.back
  if (typeof before === 'string' && router.resolve(before).path === router.resolve(to).path) router.back()
  else void router.push(to)
}

// ---- reading ----
const inMain = useReading(() => (single.value && side.value !== undefined ? undefined : main.value))
const inSide = useReading(() => side.value)
function unread(place: Place, from: Id, reading: typeof inMain): void {
  reading.leaveUnread(from)
  void act(t('chat.item.markedUnread', { title: words.titleOf(place) }), () => markUnread({ place, message: from }))
}

const follows = computed(() => side.value !== undefined && threadOf(state, side.value.thread!).followers.includes(state.me))
const follow = (): void => { const thread = side.value!.thread!, next = !follows.value; void act(t(next ? 'chat.talk.followed' : 'chat.talk.unfollowed'), () => followThread({ thread, follow: next })) }

const talks = { main: useTemplateRef<InstanceType<typeof Talk>>('mainTalk'), side: useTemplateRef<InstanceType<typeof Talk>>('sideTalk') }
useShortcuts(() => (main.value === undefined ? '' : words.titleOf(main.value)), () => [
  { keys: 'r', label: t('chat.keys.reply'), run: () => (talks.side.value ?? talks.main.value)?.write(), when: main.value !== undefined },
  { keys: 'mod+j', label: t('chat.keys.firstNew'), run: () => (talks.side.value ?? talks.main.value)?.toNew(), when: main.value !== undefined, inFields: true },
])
</script>

<template>
  <Page width="fill" :data-page="`chat.${page}`">
    <EmptyState v-if="asked !== '' && known === undefined" kind="not-found" page :title="t('chat.talk.unknown')" :description="t('chat.talk.unknownText')"><template #action><Button :to="{ name: 'catchUp' }">{{ t('chat.nav.catchUp') }}</Button></template></EmptyState>
    <Panes
      v-else ref="panes" v-model="pane" covers="opened" remember="chat.conversation" :list="phone ? { label: t('chat.nav.chats'), size: 16 } : undefined"
      :main="{ label: shown ? words.where(shown.conversation) : t('chat.nav.conversations'), bare: true }" :side="{ label: side ? words.titleOf(side) : '', size: 24, min: 20, bare: true, closes: true }"
    >
      <template v-if="phone" #list><PaneHead :title="t('chat.nav.chats')" :level="main ? 2 : 1"><template #actions><Button size="sm" :to="{ name: 'channels' }">{{ t('chat.channels.browse') }}</Button></template></PaneHead><ConversationList class="chats" /></template>
      <template #main>
        <Talk v-if="shown" ref="mainTalk" :level="1" :place="shown" :loading="loading" :new-from="inMain.newFrom.value" :marked="side?.thread" :go-to="side ? undefined : meant" @read="inMain.newFrom.value = undefined" @unread="unread(shown, $event, inMain)" />
        <p v-else class="none">{{ t('chat.catchUp.choose') }}</p>
      </template>
      <template v-if="side" #side>
        <Talk ref="sideTalk" :place="side" :loading="loading" :new-from="inSide.newFrom.value" :go-to="meant" @read="inSide.newFrom.value = undefined" @unread="unread(side, $event, inSide)">
          <template #actions><Button size="sm" variant="ghost" :aria-pressed="follows" data-action="followThread" @click="follow">{{ t(follows ? 'chat.talk.following' : 'chat.talk.followIt') }}</Button></template>
        </Talk>
      </template>
    </Panes>
  </Page>
</template>

<style scoped>
.chats { padding: 0 var(--ui-space-2) var(--ui-space-6); }
.none { display: grid; place-items: center; height: 100%; margin: 0; color: var(--ui-muted); }
</style>
