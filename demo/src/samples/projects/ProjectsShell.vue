<script setup lang="ts">
// The frame of Lathwork: areas with what waits in them, the projects, search over everything, a new
// issue from anywhere, the bell, the person, and the keys that work on every view.
import { computed, inject, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useLive } from '@/api/vue'
import AppShell, { type Account, type NavEntry } from '../../../../ui/AppShell/AppShell.vue'
import Button from '../../../../ui/Button/Button.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import CommandPalette from '../../../../ui/blocks/CommandPalette/CommandPalette.vue'
import { searchGroup, type PaletteGroup } from '../../../../ui/blocks/CommandPalette/palette'
import ConnectionBanner from '../../../../ui/blocks/ConnectionBanner/ConnectionBanner.vue'
import NotificationInbox from '../../../../ui/blocks/NotificationInbox/NotificationInbox.vue'
import { useAgentAction } from '../../../../ui/agent/registry'
import { ariaKeys, useShortcuts, type Keys } from '../../../../ui/shortcuts'
import { commandsIn } from '../palette'
import { useSample, type SampleNavItem } from '../sample'
import type { StoryRun } from '../story'
import { issuesOf, open, to } from './areas'
import Assistant from './Assistant.vue'
import { provideDirectory } from './directory'
import { marks } from './marks'
import { provideNewIssue } from './newIssue'
import NewIssue from './NewIssue.vue'
import { provideChoices } from './parts/choices'
import type { Shown, Tables } from './model'
import { finishAntenna } from './server/colleagues'
import { calls, live } from './world'

defineProps<{ nav: SampleNavItem[]; title: string }>()
const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const { look, looks, wear, theme, shortcutsOpen, engine } = useSample<Tables, Shown>()

const directory = provideDirectory()
const { me, projects } = directory
provideChoices(directory)
const today = useLive(live.today)
const counts = useLive(live.issueCounts)
const cycle = computed(() => counts.data.value?.cycles.current ?? undefined)

/** The areas, for the navigation and for the search. */
const places = computed(() => open.map(({ name, icon, key }) => ({
  icon, id: name, keys: `g ${key}` as Keys, to: to(name, name === 'cycle' && cycle.value !== undefined ? { params: { number: cycle.value } } : {})!,
  label: name === 'cycle' && cycle.value !== undefined ? `${t('projects.nav.cycle')} ${cycle.value}` : t(`projects.nav.${name}`),
  count: name === 'today' ? today.data.value?.requests.length : undefined,
  ...(name === 'cycle' ? { match: '/cycles' } : {}),
})))
const nav = computed<NavEntry[]>(() => {
  const items = projects.value.flatMap((project) => {
    const address = to('timeline', { query: { project: project.id } })
    const { icon, word, tone } = marks.health[project.health]
    return address === undefined ? [] : [{ label: project.name, id: project.id, to: address, ...(project.health === 'onTrack' ? {} : { mark: { icon, label: t(word), tone: tone === 'danger' ? 'danger' as const : 'warning' as const } }) }]
  })
  return items.length === 0 ? places.value : [...places.value, { label: t('projects.nav.projects'), icon: 'layers', items }]
})

const searching = ref(false)
const assisting = ref(false)
/** The assistant shows something on the page: it makes room meanwhile. */
const showing = ref(false)
const { isOpen: creating, given, open: create } = provideNewIssue()

const groups = computed<PaletteGroup[]>(() => [
  ...(to('issue') ? [searchGroup({ key: 'issue', label: t('projects.frame.issues'), target: live.issues, limit: 6, result: ({ id, title, status, projectName, assigneeName }) => ({ id, label: `${id} ${title}`, detail: t(marks.status[status].word), icon: marks.status[status].icon, also: [projectName, assigneeName] }) })] : []),
  ...(to('timeline') ? [searchGroup({ key: 'timeline', label: t('projects.frame.projects'), target: live.projects, result: ({ id, name, leadName }) => ({ id, label: name, hint: leadName }) })] : []),
  ...(to('issues') ? [searchGroup({ key: 'issues', label: t('projects.frame.people'), target: live.people, result: ({ id, name, role }) => ({ id, label: name, hint: role }) })] : []),
])
/** A group is named after the view its picks open. */
function go({ group, id }: { group: string; id: string }): void {
  const address = group === 'issue' ? to('issue', { params: { id } }) : group === 'timeline' ? to('timeline', { query: { project: id } }) : issuesOf(id)
  if (address) void router.push(address)
}

// The board and the issue that waits show a colleague at work. Who follows the story waits for him.
const story = inject<StoryRun | undefined>('story', undefined)
watch(() => route.name === 'issues' || route.params['id'] === 'FW-214', (looks) => { if (looks) finishAntenna(engine, story?.running.value ? 5000 : 20_000) }, { immediate: true })

const system = matchMedia('(prefers-color-scheme: dark)')
const dark = computed(() => theme.value === 'dark' || (theme.value === 'auto' && system.matches))
const named = (preset: string): string => preset.charAt(0).toUpperCase() + preset.slice(1)
const account = computed<Account>(() => ({ name: me.value?.name ?? '', detail: t('projects.frame.company'), menu: [
  { label: t(dark.value ? 'projects.frame.light' : 'projects.frame.dark'), icon: dark.value ? 'sun' : 'moon', run: () => { theme.value = dark.value ? 'light' : 'dark' } },
  { label: locale.value === 'de' ? 'English' : 'Deutsch', icon: 'globe', run: () => { locale.value = locale.value === 'de' ? 'en' : 'de' } },
  { label: t('projects.frame.look'), icon: 'layout-grid', detail: named(look.value.preset), items: [{ single: true, items: looks.map(({ preset }) => ({ label: named(preset), checked: preset === look.value.preset, action: `wear-${preset}`, run: () => wear(preset) })) }] },
  { label: t('projects.frame.shortcuts'), icon: 'command', run: () => { shortcutsOpen.value = true } },
] }))

const commands = computed(() => [
  { id: 'new', label: t('projects.frame.newIssue'), icon: 'plus' as const, keys: 'c' as const, action: 'createIssue', run: () => create() },
  { id: 'assistant', label: t(assisting.value ? 'projects.agent.close' : 'projects.agent.open'), icon: 'bot' as const, run: () => { assisting.value = !assisting.value } },
  ...commandsIn(account.value.menu),
])
useShortcuts(() => t('ui.shortcutsEverywhere'), () => [
  { keys: 'c', label: t('projects.frame.newIssue'), run: () => create() },
  ...open.map(({ name, key }) => ({ keys: `g ${key}` as Keys, label: t('projects.nav.goTo', { area: t(`projects.nav.${name}`) }), run: () => void router.push(to(name)!) })),
])
useAgentAction({ name: 'createIssue', page: 'everywhere', description: 'Opens the form for a new issue', mutating: false }, () => create())
</script>

<template>
  <AppShell :title="title" :nav="nav" :layout="look.shell" :account="account" :dock-collapsed="showing" remember="lathwork.nav">
    <template #actions>
      <Button variant="ghost" :label="t('projects.frame.search')" :aria-keyshortcuts="ariaKeys('mod+k')" @click="searching = true"><template #icon><Icon name="search" /></template></Button>
      <Button variant="ghost" :label="t('projects.frame.newIssue')" :aria-keyshortcuts="ariaKeys('c')" @click="create()"><template #icon><Icon name="plus" /></template></Button>
      <Button variant="ghost" data-agent-open :label="t(assisting ? 'projects.agent.close' : 'projects.agent.open')" :aria-expanded="assisting" @click="assisting = !assisting"><template #icon><Icon name="bot" /></template></Button>
      <!-- News only: what needs an answer is in Today. -->
      <NotificationInbox :target="live.notifications" :count="live.notificationCount" :signs="({ byName }) => ({ by: { name: byName } })" :mark-read="calls.markNotificationRead" :mark-unread="calls.markNotificationUnread" :mark-all-read="calls.markAllNotificationsRead" />
    </template>
    <template #banners><ConnectionBanner /></template>
    <slot />
    <template v-if="assisting" #dock><Assistant v-model:running="showing" @close="assisting = false" /></template>
  </AppShell>
  <CommandPalette v-model:open="searching" :groups="groups" :commands="commands" :nav="places" :placeholder="t('projects.frame.search')" @select="go" />
  <NewIssue v-model="creating" :given="given" />
</template>
