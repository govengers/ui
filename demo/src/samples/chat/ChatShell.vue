<script setup lang="ts">
// The frame of Loftbell: the workspace, the areas, your conversations and yourself around every view;
// the search over everything; the banner when the line is cut. It starts the day (begin.ts) and says what
// comes in while one is elsewhere (notices.ts).
import { computed, onScopeDispose, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router'
import AppShell, { type NavEntry } from '../../../../ui/AppShell/AppShell.vue'
import Banner from '../../../../ui/Banner/Banner.vue'
import Button from '../../../../ui/Button/Button.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import Kbd from '../../../../ui/Kbd/Kbd.vue'
import CommandPalette from '../../../../ui/blocks/CommandPalette/CommandPalette.vue'
import { usePhone } from '../../../../ui/media'
import { ariaKeys, useShortcuts } from '../../../../ui/shortcuts'
import { commandsIn } from '../palette'
import { useSample, type SampleNavItem } from '../sample'
import { begin } from './begin'
import { openWorkspace } from './commands/settings'
import ConversationList from './ConversationList.vue'
import { findGroups, placeFound, type Found } from './find'
import { useNotices } from './notices'
import { useDirect } from './parts/direct'
import { addressOf } from './places'
import { useRegions } from './regions'
import { useWidth } from './room'
import FoundSign from './parts/FoundSign.vue'
import HuddleBar from './parts/HuddleBar.vue'
import { isMine } from './derive/places'
import { Refused } from './server'
import { state } from './state'
import { atFoot, callable, inColumn, useTalking } from './talking'
import { useWaiting } from './store'
import { useAccount } from './account'
import { useAct } from './act'
import WorkspaceMenu from './WorkspaceMenu.vue'
import { useWords } from './words'

const props = defineProps<{ title: string; nav: SampleNavItem[] }>()
begin()
useRegions()
useNotices()

const { t } = useI18n()
const { look, show } = useSample()
const router = useRouter()
const route = useRoute()
const words = useWords()
const waiting = useWaiting()
const account = useAccount()

// A phone shows one region at a time: the list of conversations is an area there. An open one covers the frame (Panes).
const phone = usePhone()

/** On a phone a tap on the tab one is on goes back to its top: what was looked for there is not lost with it. */
function toTab(name: string): RouteLocationRaw {
  if (!phone.value || route.name !== name || !['search', 'files'].includes(name)) return { name }
  const { row: _, file: __, ...query } = route.query
  return { name, query }
}
const areas = computed<NavEntry[]>(() => {
  const all = props.nav.map(({ name, label, icon, to }) => ({ name, label, icon, to: to ?? toTab(name), ...(name === 'catchUp' ? { count: waiting.here.value, countLabel: waiting.here.value > 0 ? t('chat.catchUp.waiting', waiting.here.value) : undefined } : {}) }))
  if (!phone.value) return all
  // Four tabs: all channels are behind the list of one's own.
  const [first, ...rest] = all.filter(({ name }) => name !== 'channels')
  return [
    first!,
    { label: t('chat.nav.chats'), icon: 'message-square', to: '/chats', match: ['/c', '/d', '/channels'] },
    { label: t('chat.results.title'), icon: 'search', to: toTab('search') },
    ...rest,
  ]
})

/** The conversation on the screen: the search offers to look in it. */
const here = computed(() => { const id = route.params['id']; return typeof id === 'string' && isMine(state, id) ? id : undefined })

/** Back, a link or the bar of a huddle can lead into a conversation of the other workspace: then that is where one is. */
const placed = computed(() => state.items[String(route.query['open'] ?? '')]?.conversation ?? String(route.params['id'] ?? ''))
watch(() => state.conversations[placed.value]?.workspace ?? state.files[String(route.query['file'] ?? '')]?.workspace, (id) => { if (id !== undefined && id !== state.workspace) openWorkspace({ id }) }, { immediate: true })

// An address like /files does not say whose files: each entry of the history keeps the workspace it was left in, and Back leads into it.
const stamp = (): void => history.replaceState({ ...history.state, workspace: state.workspace }, '')
watch(() => state.workspace, stamp, { flush: 'sync', immediate: true })
onScopeDispose(router.afterEach(() => {
  const kept: unknown = history.state?.workspace
  if (typeof kept === 'string' && kept !== state.workspace && state.workspaces[kept] !== undefined) openWorkspace({ id: kept })
  else stamp()
}))

const write = useDirect()
const { quietly } = useAct()
const searching = ref(false)
const groups = computed(() => findGroups(t, words, here.value))
function go({ group, id }: { group: string; id: string }): void {
  if (group === 'all') return void router.push({ name: 'search', query: Object.fromEntries(new URLSearchParams(id)) })
  if (group === 'people') return void write(id)
  void quietly(async () => {
    const found = placeFound(group as Exclude<Found, 'people' | 'all'>, id)
    if (found === undefined) throw new Refused('gone')
    await router.push(addressOf(found.place, found.message))
  })
}
// ---- the talk that runs ----
const talking = useTalking()
/** There is a bar to show. */
const rings = computed(() => (talking.talk.value !== undefined && talking.talk.value.state !== 'unanswered') || talking.ended.value !== undefined)
talking.followMissed()
const foot = useTemplateRef<HTMLElement>('foot')
const footWidth = useWidth(() => foot.value, foot)
/** A column that is folded, a rail or not there has no room for it. */
watch([footWidth, rings], () => { inColumn.value = footWidth.value >= 12 }, { flush: 'post' })
/** On a phone an open conversation lies over the frame and has the bar at its own foot. */
const covered = computed(() => phone.value && (route.params['id'] !== undefined || (route.name === 'catchUp' && route.query['open'] !== undefined)))
const over = computed(() => rings.value && !inColumn.value && !talking.opened.value && !(covered.value && atFoot.value > 0))

/** On a phone the conversation one has left is still in its pane, beside the list one sees. */
const calls = computed(() => (phone.value && !covered.value ? undefined : callable.value))
/** The same as the Button of the conversation on the screen, which asks before it leaves a talk elsewhere; where that talk runs, or none can begin, it ends it. */
function startOrLeave(): void {
  const running = talking.talk.value?.state === 'unanswered' ? undefined : talking.talk.value
  if (calls.value !== undefined && calls.value.id !== running?.id) void talking.start(calls.value.id)
  else if (running !== undefined) void talking.leave()
}
useShortcuts(() => t('chat.keys.everywhere'), () => [
  { keys: '/', label: t('chat.keys.filters'), run: () => void router.push({ name: 'search' }) },
  { keys: 'ctrl+shift+h', label: t('chat.huddle.keyStart'), run: startOrLeave, when: talking.talk.value !== undefined || calls.value !== undefined, inFields: true },
  { keys: 'ctrl+shift+space', label: t('chat.huddle.keyMute'), run: () => { talking.muted.value = !talking.muted.value }, when: talking.runs.value, inFields: true },
])
</script>

<template>
  <AppShell :title="title" :nav="areas" wide :layout="look.shell" :account="account" remember="chat.sections">
    <template #brand><WorkspaceMenu /></template>
    <template #actions>
      <Button v-if="!phone" class="find" :data-shell="look.shell" variant="ghost" data-action="openSearch" :aria-keyshortcuts="ariaKeys('mod+k')" :aria-current="route.name === 'search' ? 'page' : undefined" @click="searching = true"><template #icon><Icon name="search" /></template>{{ t('chat.search.open') }}<Kbd keys="mod+k" hint /></Button>
    </template>
    <template v-if="!phone" #navList><ConversationList /></template>
    <template v-if="!phone && rings" #navFooter><div ref="foot" class="foot"><HuddleBar v-if="inColumn && !talking.opened.value" /></div></template>
    <template #banners>
      <Banner v-if="show === 'offline'" variant="warning" data-stays>{{ t('chat.talk.offline') }}</Banner>
      <div v-if="over" class="over" data-stays><HuddleBar /></div>
    </template>
    <slot />
  </AppShell>
  <CommandPalette v-model:open="searching" :groups="groups" :commands="commandsIn(account.menu)" :nav="areas" :placeholder="t('chat.search.placeholder')" :storage-key="`chat.${state.workspace}`" @select="go"><template #mark="{ pick }"><FoundSign :pick="pick" /></template></CommandPalette>
</template>

<style scoped>
.over { display: grid; justify-items: end; padding: var(--ui-space-2) var(--ui-page-p); background: var(--ui-bg); }
.over > * { width: min(100%, 22rem); }
@media (max-width: 48rem) { .over > * { width: 100%; } }
/* The word and its keys. */
.find :deep(.ui-button__label) { display: flex; align-items: center; gap: var(--ui-space-3); }
/* Its view is no area of the list: the way there says that one is in it. */
.find[aria-current].ui-button { border-color: transparent; background: var(--ui-nav-current); color: var(--ui-on-nav-current); }
/* In the look with one column the search is as wide as the areas below it: the first thing one reaches for. */
@media (min-width: 64.0625rem) {
  .find[data-shell="sidebar"] { justify-content: flex-start; width: calc(var(--ui-sidebar-w) - 2 * var(--ui-nav-inset) - var(--ui-border-width)); margin-inline: calc(var(--ui-space-1) * -1.5); border-color: var(--ui-nav-line); background: var(--ui-nav-hover); }
  .find[data-shell="sidebar"] :deep(.ui-button__label) { flex: 1; justify-content: space-between; }
}
</style>
