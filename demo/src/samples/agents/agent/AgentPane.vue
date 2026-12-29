<script setup lang="ts">
// One agent: what it may do, what it is told, its limits, when it runs, what has happened to it. What is
// changed here goes into a draft, and the bar at the end says how far that is from going live.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Menu, { type MenuItem } from '../../../../../ui/Menu/Menu.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import TabPanel from '../../../../../ui/Tabs/TabPanel.vue'
import Tabs from '../../../../../ui/Tabs/Tabs.vue'
import { useTab } from '../../../../../ui/Tabs/tabs'
import { toast } from '../../../../../ui/Toast/toast'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { useAct } from '../act'
import type { Id } from '../model'
import AgentMark from '../parts/AgentMark.vue'
import { useWide } from '../parts/media'
import { useMonth } from '../parts/month'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import type { SetupChange } from '../rules/changes'
import { jobOf } from '../rules/words'
import { useStore } from '../store'
import AgentHistory from './AgentHistory.vue'
import AgentLimits from './AgentLimits.vue'
import AgentRules from './AgentRules.vue'
import AgentText from './AgentText.vue'
import AgentTools from './AgentTools.vue'
import DraftBar from './DraftBar.vue'
import { useSaveFirst } from './saveFirst'
import { useAgent } from './useAgent'

const props = defineProps<{ id: Id; loading: boolean }>()
const { t } = useI18n()
const route = useRoute()
const { state, lostSince, unsaved } = useStore()
const { act, busy } = useAct()
const { date, euro, name, time } = useWords()
const open = useAgent(() => props.id)
const { agent, changes, remarks } = open
const saveFirst = useSaveFirst()
/** What waited for the connection is saved when it is back, whichever tab stands here. */
watch(lostSince, (lost) => { if (lost === null) void saveFirst(props.id) })

const sides = ['tools', 'text', 'limits', 'runs', 'history'] as const
const side = useTab('tab', sides)
/** Where on the page a change of the draft was made. */
const sideOf: Partial<Record<(typeof sides)[number], SetupChange['kind']>> = { tools: 'tool', text: 'text' }
const tabs = computed(() => sides.map((value) => ({
  value, label: t(`agents.agent.tab.${value}`),
  ...(value === 'text' && remarks.value.length > 0 ? { mark: t('agents.agent.remark.mark') } : changes.value.some(({ kind }) => kind === sideOf[value]) ? { mark: t('agents.agent.changed') } : {}),
})))
const version = computed(() => state.value.versions.find((each) => each.agent === props.id && each.number === agent.value?.live))
const subtitle = computed(() => {
  if (agent.value === undefined) return ''
  if (agent.value.live === 0) return t('agents.agent.notLive')
  return version.value ? t(wide.value ? 'agents.agent.liveSince' : 'agents.agent.liveSinceOnly', { n: agent.value.live, date: date(version.value.at), name: name(version.value.by) }) : t('agents.agent.version', { n: agent.value.live })
})
const month = useMonth()
const costs = computed(() => month.of(props.id))
/** What it cost; how much it got done for that stands in the list beside it. */
const spent = computed(() => (costs.value === undefined || costs.value.spent === 0 ? '' : t('agents.agent.spent', { cost: euro(costs.value.spent) })))
const paused = computed(() => agent.value?.paused ?? null)
const wide = useWide('48rem')
const refused = ref('')
const pause = async (): Promise<void> => { refused.value = (await act('pauseAgent', { agent: props.id, paused: paused.value === null }))?.text ?? '' }
const more = computed<MenuItem[]>(() => [
  // On a phone the line under the name needs the room.
  ...(wide.value || paused.value ? [] : [{ label: t('agents.agent.pause'), icon: 'pause' as const, action: 'pauseAgent', run: () => void pause() }]),
  ...(agent.value?.live ? [{ label: t('agents.agent.ask'), icon: 'message-square' as const, to: linkTo('chat.thread', { id: 'new' }, { agent: props.id })! }] : []),
  { label: t('agents.agent.inFleet'), icon: 'chart-no-axes-gantt', to: linkTo('fleet')! },
  ...(linkTo('costs') ? [{ label: t('agents.agent.itsCosts'), icon: 'wallet' as const, to: linkTo('costs', {}, { agent: props.id })! }] : []),
])
/** The text has its own: it says so only when it was saved. */
useShortcuts(() => agent.value?.name ?? '', () => [{ keys: 'mod+s', label: t('agents.agent.save'), when: side.value !== 'text', run: () => { toast({ message: lostSince.value !== null && unsaved.has(props.id) ? t('agents.refused.offline', { time: time(lostSince.value) }) : t('agents.agent.saved'), key: 'draft' }) }, inFields: true }])
/** What the Desk or the costs have asked to look at. */
const asked = computed(() => ({ tool: String(route.query['tool'] ?? ''), perRun: Number(route.query['perRun'] ?? NaN), sameStep: Number(route.query['sameStep'] ?? NaN) }))
</script>

<template>
  <PaneHead :title="agent!.name" :subtitle="subtitle" :level="1">
    <template #lead><AgentMark :agent="agent!" framed /></template>
    <template #actions>
      <Button v-if="wide || paused" :variant="paused ? 'secondary' : 'ghost'" size="sm" data-action="pauseAgent" :loading="busy" @click="pause">
        <template #icon><Icon :name="paused ? 'play' : 'pause'" /></template>{{ t(paused ? 'agents.agent.resume' : 'agents.agent.pause') }}
      </Button>
      <Menu :label="t('agents.agent.more', { agent: agent!.name })" :items="more" />
    </template>
  </PaneHead>
  <div class="agent" :data-agent="id">
    <p class="job">{{ jobOf(agent!.job) }} <RouterLink v-if="linkTo('costs')" class="spent" :to="linkTo('costs', {}, { agent: id })!">{{ spent }}</RouterLink><template v-else>{{ spent }}</template></p>
    <p v-if="refused" class="refused" role="alert">{{ refused }}</p>
    <p v-if="paused" class="paused"><Icon name="pause" size="sm" />{{ t('agents.agent.pausedBy', { name: name(paused.by), date: date(paused.at) }) }}</p>
    <Tabs id="agent" v-model="side" :label="agent!.name" :items="tabs" />
    <Skeleton v-if="loading" shape="row" lead="none" :count="5" />
    <TabPanel v-else tabs="agent" :value="side" class="side">
      <AgentTools v-if="side === 'tools'" :open="open" :asked="asked.tool" />
      <AgentText v-else-if="side === 'text'" :open="open" />
      <AgentLimits v-else-if="side === 'limits'" :open="open" :suggested="asked" />
      <AgentRules v-else-if="side === 'runs'" :agent="agent!" />
      <AgentHistory v-else :agent="agent!" />
    </TabPanel>
  </div>
  <DraftBar v-if="!loading" :open="open" />
</template>

<style scoped>
.agent { display: grid; gap: var(--ui-space-4); align-content: start; }
p { margin: 0; }
.job { color: var(--ui-ink-2); max-inline-size: var(--ui-measure); }
/* A sum and its month are one thing: they do not part at the end of a line. */
.spent { white-space: nowrap; }
.refused { color: var(--ui-danger); }
.paused { display: flex; align-items: center; gap: var(--ui-space-2); color: var(--ui-warning-ink); }
.side { min-inline-size: 0; }
</style>
