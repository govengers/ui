<script setup lang="ts">
// The frame of Loftbell: the workspace, the areas, your conversations and yourself around every view;
// the search over everything; the banner when the line is cut. It starts the day (begin.ts).
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import AppShell, { type NavEntry } from '../../../../ui/AppShell/AppShell.vue'
import Banner from '../../../../ui/Banner/Banner.vue'
import Button from '../../../../ui/Button/Button.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import Kbd from '../../../../ui/Kbd/Kbd.vue'
import CommandPalette from '../../../../ui/blocks/CommandPalette/CommandPalette.vue'
import { ariaKeys, useShortcuts } from '../../../../ui/shortcuts'
import { commandsIn } from '../palette'
import { useSample, type SampleNavItem } from '../sample'
import { begin } from './begin'
import { openDirect } from './commands/channels'
import ConversationList from './ConversationList.vue'
import { findGroups, placeFound, type Found } from './find'
import { addressOf } from './places'
import { useRegions } from './regions'
import { usePhone } from './room'
import { state } from './state'
import { useWaiting } from './store'
import { useAccount } from './account'
import WorkspaceMenu from './WorkspaceMenu.vue'
import { useWords, writeAsTheOffice } from './words'

const props = defineProps<{ title: string; nav: SampleNavItem[] }>()
begin()
writeAsTheOffice()
useRegions()

const { t } = useI18n()
const { look, show } = useSample()
const router = useRouter()
const words = useWords()
const waiting = useWaiting()
const account = useAccount()

// A phone shows one region at a time: the list of conversations is an area there. An open one covers the frame (Panes).
const phone = usePhone()

const areas = computed<NavEntry[]>(() => {
  const all = props.nav.map(({ name, label, icon, to }) => ({ name, label, icon, to: to ?? { name }, ...(name === 'catchUp' ? { count: waiting.here.value } : {}) }))
  if (!phone.value) return all
  // Four tabs: all channels are behind the list of one's own.
  const [first, ...rest] = all.filter(({ name }) => name !== 'channels')
  return [
    first!,
    { label: t('chat.nav.chats'), icon: 'message-square', to: '/chats', match: ['/c', '/d', '/channels'] },
    { label: t('chat.results.title'), icon: 'search', to: { name: 'search' } },
    ...rest,
  ]
})

const searching = ref(false)
const groups = computed(() => findGroups(t, words))
function go({ group, id }: { group: string; id: string }): void {
  if (group === 'all') return void router.push({ name: 'search', query: { q: id } })
  const found = placeFound(group as Found, id)
  const place = found?.place ?? { conversation: openDirect({ people: [id] }).id }
  void router.push(addressOf(place, found?.message))
}
useShortcuts(() => t('chat.keys.everywhere'), () => [{ keys: '/', label: t('chat.results.field'), run: () => void router.push({ name: 'search' }) }])
</script>

<template>
  <AppShell :title="title" :nav="areas" :layout="look.shell" :account="account" remember="chat.sections">
    <template #brand><WorkspaceMenu /></template>
    <template #actions>
      <Button v-if="!phone" class="find" :data-shell="look.shell" variant="ghost" :aria-keyshortcuts="ariaKeys('mod+k')" @click="searching = true"><template #icon><Icon name="search" /></template>{{ t('chat.search.open') }}<Kbd keys="mod+k" hint /></Button>
    </template>
    <template v-if="!phone" #navList><ConversationList /></template>
    <template v-if="show === 'offline'" #banners><Banner variant="warning" data-stays>{{ t('chat.talk.offline') }}</Banner></template>
    <slot />
  </AppShell>
  <CommandPalette v-model:open="searching" :groups="groups" :commands="commandsIn(account.menu)" :nav="areas" :placeholder="t('chat.search.placeholder')" :storage-key="`chat.${state.workspace}`" @select="go" />
</template>

<style scoped>
/* The word and its keys. */
.find :deep(.ui-button__label) { display: flex; align-items: center; gap: var(--ui-space-3); }
/* In the look with one column the search is as wide as the areas below it: the first thing one reaches for. */
@media (min-width: 64.0625rem) {
  .find[data-shell="sidebar"] { justify-content: flex-start; width: calc(var(--ui-sidebar-w) - 2 * var(--ui-nav-inset) - var(--ui-border-width)); margin-inline: calc(var(--ui-space-1) * -1.5); border-color: var(--ui-nav-line); background: var(--ui-nav-hover); }
  .find[data-shell="sidebar"] :deep(.ui-button__label) { flex: 1; justify-content: space-between; }
}
</style>
