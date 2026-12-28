<script setup lang="ts">
// The frame of Tillerway: what waits as a count, a new task, the search, live updates, whoever sits here,
// and the notices that hold on every view.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import type { Account } from '../../../../ui/AppShell/AppShell.vue'
import Banner from '../../../../ui/Banner/Banner.vue'
import Button from '../../../../ui/Button/Button.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import CommandPalette from '../../../../ui/blocks/CommandPalette/CommandPalette.vue'
import { ariaKeys, useShortcuts, type Keys } from '../../../../ui/shortcuts'
import { useSample, type SampleNavItem } from '../sample'
import SampleShell from '../SampleShell.vue'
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
const { t } = useI18n()
const router = useRouter()
const sample = useSample()
const { state, held, hold, lostSince } = useStore()
const { act } = useAct()
const { time, when, name } = useWords()

const counts = computed(() => (sample.show.value === 'loading' || sample.show.value === 'error' ? {} : { desk: yourTurn(state.value) }))
const paused = computed(() => state.value.fleet[0]!.paused)

const searching = ref(false)
const asking = ref(false)
const groups = computed(() => searchGroups(() => state.value, (key) => t(`agents.search.${key}`), when))
function go({ group, id }: { group: string; id: string }): void {
  const to = resultLink(group, id)
  if (to) void router.push(to)
}

// A request that comes by itself is said once, for whoever does not see the count.
const news = ref('')
watch(() => state.value.requests.filter(isPending), (now, before) => {
  const fresh = now.find((request) => !before.some((other) => other.id === request.id) && request.askedAt > sample.clock.now() - 5000)
  if (fresh) news.value = t('agents.asks', { agent: name(get(state.value, 'runs', fresh.run).agent), title: wordsOf(fresh, fresh.title) })
})

const letters: Record<string, Keys> = { desk: 'g d', fleet: 'g f', chat: 'g c', agents: 'g a', tests: 'g t', costs: 'g m' }
useShortcuts(() => t('agents.keys.go'), () => props.nav.map(({ name: area, label }) => ({ keys: letters[area]!, label: t('agents.keys.goTo', { area: label }), run: () => void router.push({ name: area }) })))
useShortcuts(() => t('agents.keys.everywhere'), () => [{ keys: 'c', label: t('agents.task.new'), run: () => { asking.value = true } }])

const { theme, density, shortcutsOpen } = sample
const system = matchMedia('(prefers-color-scheme: dark)')
const dark = computed(() => theme.value === 'dark' || (theme.value === 'auto' && system.matches))
const account = computed<Account>(() => ({ name: name(you(state.value)), detail: 'Ormsund Ferries', menu: [
  { label: t(dark.value ? 'agents.account.light' : 'agents.account.dark'), icon: dark.value ? 'sun' : 'moon', run: () => { theme.value = dark.value ? 'light' : 'dark' } },
  { label: t(density.value === 'compact' ? 'agents.account.comfortable' : 'agents.account.compact'), icon: 'sliders-horizontal', run: () => { density.value = density.value === 'compact' ? 'comfortable' : 'compact' } },
  { label: t(held.value ? 'agents.live.go' : 'agents.live.hold'), icon: held.value ? 'play' : 'pause', run: () => hold(!held.value) },
  { label: t('agents.account.shortcuts'), icon: 'circle-question-mark', run: () => { shortcutsOpen.value = true } },
  { label: '-' },
  { label: t('agents.account.startOver'), icon: 'undo-2', run: () => sample.startOver() },
] }))
const desk = linkTo('desk')!
</script>

<template>
  <SampleShell :title="title" :nav="nav" :counts="counts" :account="account">
    <template #actions>
      <Button v-if="held" variant="ghost" :label="t('agents.live.go')" @click="hold(false)"><template #icon><Icon name="play" /></template></Button>
      <Button variant="ghost" :label="t('agents.task.new')" :aria-keyshortcuts="ariaKeys('c')" @click="asking = true"><template #icon><Icon name="plus" /></template></Button>
      <Button variant="ghost" :label="t('agents.search.open')" :aria-keyshortcuts="ariaKeys('mod+k')" @click="searching = true"><template #icon><Icon name="search" /></template></Button>
    </template>
    <template #banners>
      <Banner v-if="lostSince !== null" variant="warning">{{ t('agents.offline', { time: time(lostSince) }) }}</Banner>
      <Banner v-else-if="paused" variant="warning">{{ t('agents.desk.empty.paused', { time: time(paused.at) }) }}<template #action><Button size="sm" data-action="resumeFleet" @click="act('resumeFleet', {})">{{ t('agents.desk.empty.resume') }}</Button></template></Banner>
    </template>
    <slot />
  </SampleShell>
  <NewTask v-model="asking" />
  <CommandPalette v-model:open="searching" :groups="groups" :placeholder="t('agents.search.placeholder')" storage-key="tillerway.recent" @select="go" />
  <p class="news" role="status">{{ news }}</p>
</template>

<style scoped>
.news { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
