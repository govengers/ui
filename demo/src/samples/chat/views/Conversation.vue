<script setup lang="ts">
// A channel or a direct conversation, and beside it the thread that is open. Where there is no room for
// both the thread lies over it, and on a phone it is a screen of its own.
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Page from '../../../../../ui/Page/Page.vue'
import Panes from '../../../../../ui/Panes/Panes.vue'
import type { PaneName } from '../../../../../ui/Panes/panes'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { useAct } from '../act'
import { followThread } from '../commands/decide'
import { markUnread } from '../commands/triage'
import { threadOf } from '../derive/places'
import Talk from '../parts/Talk.vue'
import { addressOf } from '../places'
import { useReading } from '../reading'
import { useRoom } from '../room'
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
const panes = useTemplateRef<InstanceType<typeof Panes>>('panes')
const alone = useRoom(() => panes.value?.$el as Element | undefined)

const known = computed(() => { const id = String(route.params['id']); return state.conversations[id] === undefined ? undefined : id })
const main = computed<Place | undefined>(() => (known.value === undefined ? undefined : { conversation: known.value }))
const side = computed<Place | undefined>(() => {
  const thread = route.params['thread']
  return known.value === undefined || typeof thread !== 'string' || state.messages[thread]?.in !== known.value ? undefined : { conversation: known.value, thread }
})
const kind = computed(() => (state.conversations[known.value ?? '']?.kind === 'direct' ? 'direct' : 'channel'))
/** The message a search or a link led to. */
const meant = computed(() => (typeof route.query['m'] === 'string' ? route.query['m'] : undefined))

const inMain = useReading(() => (alone.value && side.value !== undefined ? undefined : main.value))
const inSide = useReading(() => side.value)
function unread(place: Place, from: Id, reading: typeof inMain): void {
  reading.leaveUnread(from)
  void act(t('chat.item.markedUnread', { title: words.titleOf(place) }), () => markUnread({ place, message: from }))
}

const follows = computed(() => side.value !== undefined && threadOf(state, side.value.thread!).followers.includes(state.me))
const follow = (): void => { const thread = side.value!.thread!, next = !follows.value; void act(t(next ? 'chat.talk.followed' : 'chat.talk.unfollowed'), () => followThread({ thread, follow: next })) }

/** Where the person is; out of the thread it goes back to its first message in the channel. */
const pane = computed<PaneName>({
  get: () => (side.value === undefined ? 'main' : 'side'),
  set: (name) => { if (name === 'main' && side.value !== undefined) void router.push(addressOf({ conversation: side.value.conversation }, side.value.thread)) },
})
const talks = { main: useTemplateRef<InstanceType<typeof Talk>>('mainTalk'), side: useTemplateRef<InstanceType<typeof Talk>>('sideTalk') }
useShortcuts(() => (main.value === undefined ? '' : words.titleOf(main.value)), () => [
  { keys: 'r', label: t('chat.keys.reply'), run: () => (talks.side.value ?? talks.main.value)?.write(), when: main.value !== undefined },
  { keys: 'mod+j', label: t('chat.keys.firstNew'), run: () => (talks.side.value ?? talks.main.value)?.toNew(), when: main.value !== undefined, inFields: true },
])
</script>

<template>
  <Page width="fill" :data-page="side ? 'chat.thread' : `chat.${kind}`">
    <Panes
      v-if="main" ref="panes" v-model="pane" class="panes" :data-covers="alone || undefined" remember="chat.conversation"
      :main="{ label: words.where(main.conversation), bare: true }" :side="{ label: side ? words.titleOf(side) : '', size: 24, min: 20, bare: true, closes: true }"
    >
      <template #main>
        <h1 class="ui-visually-hidden">{{ words.where(main.conversation) }}</h1>
        <Talk ref="mainTalk" :place="main" :loading="loading" :new-from="inMain.newFrom.value" :marked="side?.thread" :go-to="side ? undefined : meant" @read="inMain.newFrom.value = undefined" @unread="unread(main, $event, inMain)">
          <template v-if="alone" #lead><Button variant="ghost" class="back" :label="t('chat.talk.back')" :to="{ name: 'chats' }"><template #icon><Icon name="arrow-left" /></template></Button></template>
        </Talk>
      </template>
      <template v-if="side" #side>
        <Talk ref="sideTalk" :place="side" :loading="loading" :new-from="inSide.newFrom.value" :go-to="meant" @read="inSide.newFrom.value = undefined" @unread="unread(side, $event, inSide)">
          <template #actions><Button size="sm" variant="ghost" :aria-pressed="follows" data-action="followThread" @click="follow">{{ t(follows ? 'chat.talk.following' : 'chat.talk.followIt') }}</Button></template>
        </Talk>
      </template>
    </Panes>
    <EmptyState v-else kind="not-found" page :title="t('chat.talk.unknown')" :description="t('chat.talk.unknownText')"><template #action><Button :to="{ name: 'catchUp' }">{{ t('chat.nav.catchUp') }}</Button></template></EmptyState>
  </Page>
</template>

<style scoped src="./panes.css"></style>
<style scoped>
/* The sign stands on the edge of the text below, not its box. */
.back { margin-inline-start: calc((var(--ui-icon-md) - var(--ui-control-h)) / 2); }
</style>
