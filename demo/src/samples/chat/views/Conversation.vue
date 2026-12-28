<script setup lang="ts">
// A channel or a direct conversation, and beside it the thread that is open. Where there is no room
// for both, the thread is a screen of its own.
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Page from '../../../../../ui/Page/Page.vue'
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
const alone = useRoom(useTemplateRef<HTMLElement>('view'))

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

/** Out of the thread, back to its first message in the channel; out of the conversation, back to the list. */
function leave(): void {
  if (side.value !== undefined) void router.push(addressOf({ conversation: side.value.conversation }, side.value.thread))
  else void router.push({ name: 'chats' })
}
const talks = { main: useTemplateRef<InstanceType<typeof Talk>>('mainTalk'), side: useTemplateRef<InstanceType<typeof Talk>>('sideTalk') }
useShortcuts(() => (main.value === undefined ? '' : words.titleOf(main.value)), () => [
  { keys: 'r', label: t('chat.keys.reply'), run: () => (talks.side.value ?? talks.main.value)?.write(), when: main.value !== undefined },
  { keys: 'mod+j', label: t('chat.keys.firstNew'), run: () => (talks.side.value ?? talks.main.value)?.toNew(), when: main.value !== undefined, inFields: true },
  { keys: 'escape', label: t('chat.talk.closeThread'), run: leave, when: side.value !== undefined && !alone.value },
])
</script>

<template>
  <Page class="page" width="fill" :data-page="side ? 'chat.thread' : `chat.${kind}`">
    <div ref="view" class="talks" :data-alone="alone || undefined" :data-side="side ? '' : undefined">
      <template v-if="main">
        <Talk v-if="!alone || !side" ref="mainTalk" class="talk" :place="main" :loading="loading" :new-from="inMain.newFrom.value" :marked="side?.thread" :go-to="side ? undefined : meant" heading @read="inMain.newFrom.value = undefined" @unread="unread(main, $event, inMain)">
          <template v-if="alone" #lead><Button variant="ghost" :label="t('chat.talk.back')" @click="leave"><template #icon><Icon name="arrow-left" /></template></Button></template>
        </Talk>
        <Talk v-if="side" ref="sideTalk" class="talk side" :place="side" :loading="loading" :new-from="inSide.newFrom.value" :go-to="meant" :heading="alone" @read="inSide.newFrom.value = undefined" @unread="unread(side, $event, inSide)">
          <template v-if="alone" #lead><Button variant="ghost" :label="t('chat.talk.back')" @click="leave"><template #icon><Icon name="arrow-left" /></template></Button></template>
          <template #actions>
            <Button size="sm" variant="ghost" :aria-pressed="follows" data-action="followThread" @click="follow">{{ t(follows ? 'chat.talk.following' : 'chat.talk.followIt') }}</Button>
            <Button v-if="!alone" variant="ghost" :label="t('chat.talk.closeThread')" @click="leave"><template #icon><Icon name="x" /></template></Button>
          </template>
        </Talk>
      </template>
      <EmptyState v-else class="none" kind="not-found" page :title="t('chat.talk.unknown')" :description="t('chat.talk.unknownText')"><template #action><Button :to="{ name: 'catchUp' }">{{ t('chat.nav.catchUp') }}</Button></template></EmptyState>
    </div>
  </Page>
</template>

<style scoped>
.page { --ui-page-p: 0px; }
.talks { --ui-page-p: var(--ui-space-5); display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); min-height: 0; background: var(--ui-surface); }
.talks[data-side]:not([data-alone]) { grid-template-columns: minmax(0, 1fr) minmax(20rem, 40%); }
.side { --ui-page-p: var(--ui-space-4); border-inline-start: var(--ui-border-width) solid var(--ui-divider); }
.none { align-self: center; padding-inline: var(--ui-page-p); }
.talks[data-alone] { --ui-page-p: var(--ui-space-4); }
/* On a phone it is a screen of its own: one row at the top, the messages, one row to write in. */
.talks[data-alone] > .talk { position: fixed; inset: 0; z-index: calc(var(--ui-z-sticky) + 1); height: auto; border: 0; }
</style>
