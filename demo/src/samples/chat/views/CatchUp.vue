<script setup lang="ts">
// The start: the conversations that wait for you, each with the reason, and the open one beside them to
// read and answer. Done and Later take it off the list and open the next one.
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Menu, { type MenuItem } from '../../../../../ui/Menu/Menu.vue'
import Page from '../../../../../ui/Page/Page.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import { ariaKeys, useShortcuts } from '../../../../../ui/shortcuts'
import { useAct } from '../act'
import { followThread } from '../commands/decide'
import { threadOf } from '../derive/places'
import LaterMenu from '../parts/LaterMenu.vue'
import Talk from '../parts/Talk.vue'
import { addressOf } from '../places'
import { tight, useRoom } from '../room'
import { useLoading, type Loading } from '../server'
import { state } from '../state'
import type { Moment } from '../types'
import { useWords } from '../words'
import CatchUpList from './catchup/CatchUpList.vue'
import { useTriage } from './catchup/triage'

const { t } = useI18n()
const router = useRouter()
const words = useWords()
const { act } = useAct()
const view = useTemplateRef<HTMLElement>('view')
const alone = useRoom(view)
const loading = useLoading()
/** When the list could not be read, the one that stands there still opens. */
const reading: Loading = { state: ref('ready'), retry: loading.retry }
const triage = useTriage(() => alone.value)
const { open, entry, place, newFrom, tab } = triage

const list = useTemplateRef<InstanceType<typeof CatchUpList>>('list')
const talk = useTemplateRef<InstanceType<typeof Talk>>('talk')
const later = useTemplateRef<InstanceType<typeof LaterMenu>>('later')

/** Answered or decided: what is left to do here is Done. A question still open for you comes first. */
const answered = computed(() => ['answered', 'decided'].includes(entry.value?.reason.kind ?? ''))

const waits = computed(() => entry.value !== undefined && tab.value === 'waiting')
const finish = (): void => { if (open.value !== undefined) void triage.finish(open.value) }
const snooze = (until: Moment | undefined): void => { if (open.value !== undefined) void triage.snooze(open.value, until) }
const reopen = (): void => { if (open.value !== undefined) void triage.reopen(open.value) }
const unread = (from?: string): void => { if (open.value !== undefined) void triage.markUnread(open.value, from) }
async function sendAndFinish(): Promise<void> {
  if (await talk.value?.submit()) finish()
}
function move(step: 1 | -1): void {
  const ids = list.value?.ids() ?? []
  const next = ids[ids.indexOf(open.value ?? '') + step]
  if (next === undefined) return
  triage.choose(next)
  void list.value?.focusRow(next)
}
function back(): void {
  const from = open.value
  if (typeof history.state?.back === 'string') router.back()
  else triage.choose(undefined)
  void list.value?.focusRow(from)
}

const more = computed<MenuItem[]>(() => {
  const at = place.value
  if (at === undefined) return []
  const follows = at.thread !== undefined && threadOf(state, at.thread).followers.includes(state.me)
  return [
    { label: t('chat.item.unread'), action: 'markUnread', run: () => unread() },
    { label: t('chat.talk.openIn', { place: words.where(at.conversation) }), to: addressOf({ conversation: at.conversation }, at.thread) },
    ...(at.thread === undefined ? [] : [{ label: t(follows ? 'chat.talk.unfollow' : 'chat.talk.follow'), action: 'followThread', run: () => void act(t(follows ? 'chat.talk.unfollowed' : 'chat.talk.followed'), () => followThread({ thread: at.thread!, follow: !follows })) }]),
  ]
})

useShortcuts(() => t('chat.keys.list'), () => [
  { keys: ['j', 'arrowdown'], label: t('chat.keys.next'), run: () => move(1), repeat: true },
  { keys: ['k', 'arrowup'], label: t('chat.keys.previous'), run: () => move(-1), repeat: true },
  { keys: 'r', label: t('chat.keys.reply'), run: () => talk.value?.write(), when: place.value !== undefined },
  { keys: 'e', label: t('chat.item.done'), run: finish, when: waits.value },
  { keys: 'h', label: t('chat.item.later'), run: () => later.value?.open(), when: waits.value },
  { keys: 'u', label: t('chat.item.unread'), run: () => unread(), when: place.value !== undefined },
  { keys: 'mod+j', label: t('chat.keys.firstNew'), run: () => talk.value?.toNew(), when: newFrom.value !== undefined, inFields: true },
  { keys: 'mod+shift+enter', label: t('chat.keys.sendDone'), run: () => void sendAndFinish(), when: waits.value, inFields: true },
])
</script>

<template>
  <Page class="page" width="fill" data-page="chat.catch-up">
    <div ref="view" class="catch-up" :data-alone="alone || undefined">
      <CatchUpList v-show="!alone || !place" ref="list" class="list" :triage="triage" :loading="loading" @write="talk?.write()" />
      <div v-if="loading.state.value === 'loading'" v-show="!alone" class="talk coming"><Skeleton shape="row" :count="4" /></div>
      <Talk
        v-else-if="place" ref="talk" class="talk" :place="place" :loading="reading" :new-from="newFrom" :heading="alone"
        :send-options="waits ? [{ label: t('chat.talk.sendDone'), icon: 'check', action: 'sendMessage', run: () => void sendAndFinish() }] : undefined"
        @read="newFrom = undefined" @unread="unread"
      >
        <template v-if="alone" #lead><Button variant="ghost" :label="t('chat.talk.back')" @click="back"><template #icon><Icon name="arrow-left" /></template></Button></template>
        <template #actions>
          <template v-if="waits">
            <LaterMenu ref="later" :short="tight" @choose="snooze" />
            <Button :variant="answered ? 'primary' : tight ? 'ghost' : 'secondary'" :label="tight ? t('chat.item.done') : undefined" data-action="finishItem" :aria-keyshortcuts="ariaKeys('e')" @click="finish"><template #icon><Icon name="check" /></template><template v-if="!tight" #default>{{ t('chat.item.done') }}</template></Button>
          </template>
          <Button v-else-if="entry" data-action="reopenItem" @click="reopen">{{ t('chat.catchUp.reopen') }}</Button>
          <Menu :items="more" :label="t('chat.talk.more')" />
        </template>
      </Talk>
      <p v-else-if="!alone" class="none">{{ triage.entries.value.length > 0 ? t('chat.catchUp.choose') : '' }}</p>
    </div>
  </Page>
</template>

<style scoped>
.page { --ui-page-p: 0px; }
.catch-up { --ui-page-p: var(--ui-space-5); display: grid; grid-template-columns: minmax(18rem, 22rem) minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); min-height: 0; }
.catch-up[data-alone] { --ui-page-p: var(--ui-space-4); grid-template-columns: minmax(0, 1fr); }
.talk, .none { border-inline-start: var(--ui-border-width) solid var(--ui-divider); background: var(--ui-surface); }
.coming { padding: calc(var(--ui-topbar-h) + var(--ui-space-4)) var(--ui-page-p); }
.none { display: grid; place-items: center; margin: 0; padding: var(--ui-page-p); color: var(--ui-muted); }
/* On a phone an open conversation is a screen of its own: one row at the top, the messages, one row to write in. */
.catch-up[data-alone] > .talk { position: fixed; inset: 0; z-index: calc(var(--ui-z-sticky) + 1); border: 0; }
</style>
