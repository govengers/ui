<script setup lang="ts">
// The frame of Tillerway: what waits as a count, a new task, the search, live updates, whoever sits here,
// and the notices that hold on every view.
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import AppShell, { type Account, type NavItem } from '../../../../ui/AppShell/AppShell.vue'
import Banner from '../../../../ui/Banner/Banner.vue'
import Button from '../../../../ui/Button/Button.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import ConnectionBanner from '../../../../ui/blocks/ConnectionBanner/ConnectionBanner.vue'
import CommandPalette from '../../../../ui/blocks/CommandPalette/CommandPalette.vue'
import { ariaKeys, useShortcuts, type Keys } from '../../../../ui/shortcuts'
import { commandsIn, placesIn } from '../palette'
import { useSample, type SampleNavItem } from '../sample'
import { useAct } from './act'
import NewTask from './parts/NewTask.vue'
import { useWords } from './parts/words'
import { you } from './rules/runs'
import { isPending, wordsOf, yourTurn } from './rules/desk'
import { get } from './rules/tables'
import { linkTo } from './routes'
import { resultLink, searchGroups } from './search'
import { useStore } from './store'

const props = defineProps<{ nav: SampleNavItem[]; title: string }>()
const { t, locale, getLocaleMessage, setLocaleMessage } = useI18n({ useScope: 'global' })
// A European company writes 14:30 and starts the week on Monday; every piece reads that from the locale.
setLocaleMessage('en-GB', getLocaleMessage('en'))
if (locale.value === 'en') locale.value = 'en-GB'
const router = useRouter()
const sample = useSample()
const { state, heldSince, hold, lostSince } = useStore()
const held = computed(() => heldSince.value !== null)
const { act } = useAct()
const { time, when, name } = useWords()

const isRead = computed(() => sample.show.value !== 'loading' && sample.show.value !== 'error')
const items = computed<NavItem[]>(() => props.nav.map(({ name: area, label, icon }) => ({
  label, icon, to: { name: area },
  // A run is opened from the Desk and leads back to it.
  ...(area === 'desk' ? { match: '/runs', count: isRead.value ? yourTurn(state.value) : 0 } : {}),
})))
const paused = computed(() => state.value.fleet[0]!.paused)

// The state here is the application's own, so the shell tells the banner what a live connection would.
function tell(): void { window.dispatchEvent(new Event(lostSince.value === null ? 'online' : 'offline')) }
watch(lostSince, tell)
onMounted(() => { if (lostSince.value !== null) tell() })

const searching = ref(false)
const asking = ref(false)
const groups = computed(() => searchGroups(() => state.value, (key) => t(`agents.search.${key}`), when))
function go({ group, id }: { group: string; id: string }): void {
  const to = resultLink(group, id)
  if (to) void router.push(to)
}

// A request that comes by itself, or that a colleague has answered, is said once, for whoever does not see the count.
const news = ref('')
watch(() => state.value.requests, (now, before) => {
  const waited = new Set(before.filter(isPending).map(({ id }) => id))
  const fresh = now.find((request) => isPending(request) && !waited.has(request.id) && request.askedAt > sample.clock.now() - 5000)
  const settled = now.find((request) => waited.has(request.id) && !isPending(request) && request.decidedBy !== you(state.value))
  if (fresh) news.value = t('agents.asks', { agent: name(get(state.value, 'runs', fresh.run).agent), title: wordsOf(fresh, fresh.title) })
  else if (settled) news.value = t('agents.settled', { name: name(settled.decidedBy), title: wordsOf(settled, settled.title) })
})

const letters: Record<string, Keys> = { desk: 'g d', fleet: 'g f', chat: 'g c', agents: 'g a', tests: 'g t', costs: 'g m' }
useShortcuts(() => t('agents.keys.go'), () => props.nav.map(({ name: area, label }) => ({ keys: letters[area]!, label: t('agents.keys.goTo', { area: label }), run: () => void router.push({ name: area }) })))
useShortcuts(() => t('agents.keys.everywhere'), () => (state.value.agents.length > 0 ? [{ keys: 'c', label: t('agents.task.new'), run: () => { asking.value = true } }] : []))

const { theme, density, shortcutsOpen } = sample
const system = matchMedia('(prefers-color-scheme: dark)')
const dark = computed(() => theme.value === 'dark' || (theme.value === 'auto' && system.matches))
const account = computed<Account>(() => ({ name: name(you(state.value)), detail: 'Ormsund Ferries', menu: [
  { label: t(dark.value ? 'agents.account.light' : 'agents.account.dark'), icon: dark.value ? 'sun' : 'moon', run: () => { theme.value = dark.value ? 'light' : 'dark' } },
  { label: t(density.value === 'compact' ? 'agents.account.comfortable' : 'agents.account.compact'), icon: 'sliders-horizontal', run: () => { density.value = density.value === 'compact' ? 'comfortable' : 'compact' } },
  { label: t(held.value ? 'agents.live.go' : 'agents.live.hold'), icon: held.value ? 'play' : 'pause', run: () => hold(!held.value) },
  { label: locale.value === 'de' ? 'English' : 'Deutsch', icon: 'globe', run: () => { locale.value = locale.value === 'de' ? 'en-GB' : 'de' } },
  { label: t('agents.account.shortcuts'), icon: 'circle-question-mark', run: () => { shortcutsOpen.value = true } },
  { label: '-' },
  { label: t('agents.account.startOver'), icon: 'undo-2', run: () => sample.startOver() },
] }))
const desk = linkTo('desk')!
const commands = computed(() => [
  ...(state.value.agents.length > 0 ? [{ id: 'new', label: t('agents.task.new'), icon: 'plus' as const, keys: 'c' as const, run: () => { asking.value = true } }] : []),
  ...commandsIn(account.value.menu),
])
</script>

<template>
  <AppShell :title="title" :nav="items" :account="account" :layout="sample.look.value.shell">
    <template #actions>
      <Button v-if="state.agents.length > 0" class="live" variant="ghost" data-action="hold" :label="t(held ? 'agents.live.go' : 'agents.live.hold')" @click="hold(!held)"><template #icon><Icon :name="held ? 'play' : 'pause'" /></template></Button>
      <Button v-if="state.agents.length > 0" variant="ghost" :label="t('agents.task.new')" :aria-keyshortcuts="ariaKeys('c')" @click="asking = true"><template #icon><Icon name="plus" /></template></Button>
      <Button variant="ghost" :label="t('agents.search.open')" :aria-keyshortcuts="ariaKeys('mod+k')" @click="searching = true"><template #icon><Icon name="search" /></template></Button>
    </template>
    <template #banners>
      <ConnectionBanner :still="lostSince === null ? undefined : t('agents.offline', { time: time(lostSince) })" />
      <Banner v-if="heldSince !== null">{{ t('agents.live.held', { time: time(heldSince) }) }}<template #action><Button size="sm" @click="hold(false)">{{ t('agents.live.goOn') }}</Button></template></Banner>
      <Banner v-if="paused" variant="warning">{{ t('agents.desk.empty.paused', { time: time(paused.at) }) }}<template #action><Button size="sm" data-action="resumeFleet" @click="act('resumeFleet', {})">{{ t('agents.desk.empty.resume') }}</Button></template></Banner>
    </template>
    <slot />
  </AppShell>
  <NewTask v-model="asking" />
  <CommandPalette v-model:open="searching" :groups="groups" :commands="commands" :nav="placesIn(nav, letters)" :placeholder="t('agents.search.placeholder')" storage-key="tillerway.recent" @select="go" />
  <p class="news" role="status">{{ news }}</p>
</template>

<style scoped>
.news { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
/* On a phone it is in the menu of the account. */
@media (max-width: 48rem) { .live { display: none; } }
/* A toast stands above the bar a view ends in, not on its buttons. On a phone that bar takes two rows. */
:global(:root:has(article > footer)) { --ui-toast-lift: calc(var(--ui-control-h) + var(--ui-space-3) * 2); }
@media (max-width: 48rem) { :global(:root:has([data-request] > footer)) { --ui-toast-lift: calc(var(--ui-control-h) * 2 + var(--ui-space-3) * 3); } }
</style>
