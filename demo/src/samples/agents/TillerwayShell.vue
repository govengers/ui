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
import { useConfirm } from '../../../../ui/Dialog/confirm'
import ConnectionBanner from '../../../../ui/blocks/ConnectionBanner/ConnectionBanner.vue'
import CommandPalette from '../../../../ui/blocks/CommandPalette/CommandPalette.vue'
import { useShortcuts, type Keys } from '../../../../ui/shortcuts'
import { commandsIn, placesIn } from '../palette'
import { useSample, type SampleNavItem } from '../sample'
import { useAct } from './act'
import { useNews } from './news'
import NewTask from './parts/NewTask.vue'
import { useWords } from './parts/words'
import { canStart, you } from './rules/runs'
import { yourTurn } from './rules/desk'
import { resultLink, searchGroups } from './search'
import { useStore } from './store'

const props = defineProps<{ nav: SampleNavItem[]; title: string }>()
const { t, locale } = useI18n({ useScope: 'global' })
const router = useRouter()
const sample = useSample()
const { state, heldSince, hold, lostSince } = useStore()
const held = computed(() => heldSince.value !== null)
const { act, busy } = useAct()
const { time, when, name } = useWords()

const isRead = computed(() => sample.show.value !== 'loading' && sample.show.value !== 'error')
const items = computed<NavItem[]>(() => props.nav.map(({ name: area, label, icon }) => ({
  label, icon, to: { name: area },
  // A run is opened from the Desk and leads back to it.
  ...(area === 'desk' ? { match: '/runs', count: isRead.value ? yourTurn(state.value) : 0 } : {}),
})))
const paused = computed(() => state.value.fleet[0]!.paused)
const refused = ref('')
async function resume(): Promise<void> { refused.value = (await act('resumeFleet', {}))?.text ?? '' }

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

const news = useNews()

/** Somebody has to be there who can take it: a first agent that is only a draft cannot. */
const takers = computed(() => state.value.agents.some(canStart))
const letters: Record<string, Keys> = { desk: 'g d', fleet: 'g f', chat: 'g c', agents: 'g a', tests: 'g t', costs: 'g m' }
useShortcuts(() => t('agents.keys.go'), () => props.nav.map(({ name: area, label }) => ({ keys: letters[area]!, label, run: () => void router.push({ name: area }) })))
useShortcuts(() => t('agents.keys.everywhere'), () => (takers.value ? [{ keys: 'c', label: t('agents.task.new'), run: () => { asking.value = true } }] : []))

const { theme, dark, density, shortcutsOpen } = sample
const confirm = useConfirm()
const startOver = (): Promise<boolean> => confirm({ title: t('agents.account.overTitle'), text: t('agents.account.overText'), action: t('agents.account.startOver'), danger: true, run: () => sample.startOver() })
const account = computed<Account>(() => ({ name: name(you(state.value)), detail: 'Ormsund Ferries', menu: [
  { label: t(dark.value ? 'agents.account.light' : 'agents.account.dark'), icon: dark.value ? 'sun' : 'moon', run: () => { theme.value = dark.value ? 'light' : 'dark' } },
  { label: t(density.value === 'compact' ? 'agents.account.comfortable' : 'agents.account.compact'), icon: 'sliders-horizontal', run: () => { density.value = density.value === 'compact' ? 'comfortable' : 'compact' } },
  { label: t(held.value ? 'agents.live.go' : 'agents.live.hold'), icon: held.value ? 'play' : 'radio', run: () => hold(!held.value) },
  { label: locale.value === 'de' ? 'English' : 'Deutsch', icon: 'globe', run: () => { locale.value = locale.value === 'de' ? 'en-GB' : 'de' } },
  { label: t('agents.account.shortcuts'), icon: 'circle-question-mark', run: () => { shortcutsOpen.value = true } },
  { label: '-' },
  { label: t('agents.account.startOver'), icon: 'undo-2', run: () => void startOver() },
] }))
const commands = computed(() => [
  ...(takers.value ? [{ id: 'new', label: t('agents.task.new'), icon: 'plus' as const, keys: 'c' as const, run: () => { asking.value = true } }] : []),
  ...commandsIn(account.value.menu),
])
</script>

<template>
  <AppShell :title="title" wide :nav="items" :account="account" :layout="sample.look.value.shell">
    <template #actions>
      <Button v-if="state.agents.length > 0" class="live" variant="ghost" data-action="hold" :label="t(held ? 'agents.live.go' : 'agents.live.hold')" @click="hold(!held)"><template #icon><Icon :name="held ? 'play' : 'radio'" /></template></Button>
      <Button v-if="takers" variant="ghost" :label="t('agents.task.new')" keys="c" @click="asking = true"><template #icon><Icon name="plus" /></template></Button>
      <Button variant="ghost" :label="t('agents.search.open')" keys="mod+k" @click="searching = true"><template #icon><Icon name="search" /></template></Button>
    </template>
    <template #banners>
      <ConnectionBanner :still="lostSince === null ? undefined : t('agents.offline')" />
      <Banner v-if="heldSince !== null">{{ t('agents.live.held', { time: time(heldSince) }) }}<template #action><Button size="sm" @click="hold(false)">{{ t('agents.live.go') }}</Button></template></Banner>
      <Banner v-if="paused" variant="warning">{{ t('agents.desk.empty.paused', { time: time(paused.at) }) }} <strong v-if="refused" role="alert">{{ refused }}</strong><template #action><Button size="sm" data-action="resumeFleet" :loading="busy" @click="resume">{{ t('agents.desk.empty.resume') }}</Button></template></Banner>
    </template>
    <slot />
  </AppShell>
  <NewTask v-model="asking" />
  <CommandPalette v-model:open="searching" :groups="groups" :commands="commands" :nav="placesIn(nav, letters)" :placeholder="t('agents.search.placeholder')" storage-key="tillerway.recent" @select="go" />
  <p class="ui-visually-hidden" role="status">{{ news }}</p>
</template>

<style scoped>
/* On a phone it is in the menu of the account. */
@media (max-width: 48rem) { .live { display: none; } }
/* On a phone the bar of a decision has three buttons in two rows, and a toast stands above both. */
@media (max-width: 48rem) { :global(:root:has([data-request] ~ .ui-pane-foot .buttons > :nth-child(3))) { --ui-toast-lift: calc(var(--ui-control-h) * 2 + var(--ui-space-3) * 3); } }
</style>
