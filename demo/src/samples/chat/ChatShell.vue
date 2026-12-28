<script setup lang="ts">
// The frame of Loftbell: the workspace, the areas, your conversations and yourself around every view;
// the search over everything; the banner when the line is cut. It starts the day (begin.ts).
import { computed, onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import AppShell, { type Account, type NavEntry } from '../../../../ui/AppShell/AppShell.vue'
import Banner from '../../../../ui/Banner/Banner.vue'
import Button from '../../../../ui/Button/Button.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import Kbd from '../../../../ui/Kbd/Kbd.vue'
import CommandPalette from '../../../../ui/blocks/CommandPalette/CommandPalette.vue'
import { ariaKeys } from '../../../../ui/shortcuts'
import { useSample, type SampleNavItem } from '../sample'
import { begin } from './begin'
import { openDirect } from './commands/channels'
import ConversationList from './ConversationList.vue'
import { findGroups, placeFound, type Found } from './find'
import { addressOf } from './places'
import { state } from './state'
import { useWaiting } from './store'
import { useAccount } from './account'
import WorkspaceMenu from './WorkspaceMenu.vue'
import { useWords } from './words'

const props = defineProps<{ title: string; nav: SampleNavItem[] }>()
begin()

const { t } = useI18n()
const { look, show } = useSample()
const route = useRoute()
const router = useRouter()
const words = useWords()
const waiting = useWaiting()
const account = computed<Account>(useAccount())

// A phone shows one region at a time: the list of conversations is an area there, an open one hides the tabs.
const narrow = matchMedia('(max-width: 48rem)')
const phone = ref(narrow.matches)
const follow = (): void => { phone.value = narrow.matches }
narrow.addEventListener('change', follow)
onBeforeUnmount(() => narrow.removeEventListener('change', follow))
const pushed = computed(() => route.meta['pushed'] === true || route.query['open'] !== undefined)

const areas = computed<NavEntry[]>(() => [
  ...props.nav.map(({ name, label, icon, to }) => ({ label, icon, to: to ?? { name }, ...(name === 'catchUp' ? { count: waiting.here.value } : {}) })),
  ...(phone.value ? [{ label: t('chat.nav.chats'), icon: 'message-square' as const, to: { name: 'chats' }, match: ['/c', '/d'] }] : []),
])

const searching = ref(false)
const groups = computed(() => findGroups(t, words))
function go({ group, id }: { group: string; id: string }): void {
  const found = placeFound(group as Found, id)
  const place = found?.place ?? { conversation: openDirect({ people: [id] }).id }
  void router.push(addressOf(place, found?.message))
}
</script>

<template>
  <AppShell :title="title" :nav="areas" :layout="look.shell" :account="account" :tabs="!pushed" remember="chat.sections">
    <template #brand><WorkspaceMenu /></template>
    <template #actions>
      <Button v-if="phone" variant="ghost" :label="t('chat.search.open')" @click="searching = true"><template #icon><Icon name="search" /></template></Button>
      <Button v-else class="find" variant="ghost" :aria-keyshortcuts="ariaKeys('mod+k')" @click="searching = true"><template #icon><Icon name="search" /></template>{{ t('chat.search.open') }}<Kbd keys="mod+k" hint /></Button>
    </template>
    <template v-if="!phone" #navList><ConversationList /></template>
    <template v-if="show === 'offline'" #banners><Banner variant="warning" data-stays>{{ t('chat.talk.offline') }}</Banner></template>
    <slot />
  </AppShell>
  <CommandPalette v-model:open="searching" :groups="groups" :placeholder="t('chat.search.placeholder')" :storage-key="`chat.${state.workspace}`" @select="go" />
</template>

<style scoped>
/* The search is as wide as the column it stands in: the first thing one reaches for. */
.find { gap: var(--ui-space-2); }
.find :deep(.ui-kbd) { margin-inline-start: auto; }
</style>
