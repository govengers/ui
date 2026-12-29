<script setup lang="ts">
// The agents: who there is, and beside the list the one that is open. Which one, and which of its sides,
// stands in the address.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import ItemList from '../../../../../ui/ItemList/ItemList.vue'
import type { ListItem } from '../../../../../ui/ItemList/items'
import Page from '../../../../../ui/Page/Page.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import Panes from '../../../../../ui/Panes/Panes.vue'
import { formatDateTime } from '../../../../../ui/format'
import type { Id } from '../model'
import { useWide } from '../parts/media'
import { useWords } from '../parts/words'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { linkTo } from '../routes'
import { costsOf } from '../rules/costs'
import { find } from '../rules/tables'
import { useReading, useStore } from '../store'
import AgentPane from './AgentPane.vue'
import NewAgent from './NewAgent.vue'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const { state, now, late } = useStore()
const { number, now: today } = useWords()
const { loading, failed, retry } = useReading()
const wide = useWide('48rem')
const creating = ref(false)

const agents = computed(() => [...state.value.agents].sort((left, right) => left.name.localeCompare(right.name)))
const id = computed<Id | undefined>(() => (typeof route.params['id'] === 'string' ? route.params['id'] : undefined))
const known = computed(() => id.value !== undefined && find(state.value, 'agents', id.value) !== undefined)
// Beside the list something is always open; on a phone the list is a screen of its own.
watch([id, wide, agents], () => {
  if (id.value === undefined && wide.value && agents.value[0]) void router.replace({ name: 'agents.detail', params: { id: agents.value[0].id } })
}, { immediate: true })

const pane = computed<'list' | 'main' | 'side'>({
  get: () => (id.value === undefined ? 'list' : 'main'),
  set: (next) => { if (next === 'list' && !wide.value) void router.push({ name: 'agents' }) },
})
/** From agent to agent one stays on the same side: whoever compares limits looks at limits. */
const side = computed(() => (typeof route.query['tab'] === 'string' ? { tab: route.query['tab'] } : {}))
// Beside the list a choice is no step worth going back to; on a phone the agent is a screen of its own.
const toAgent = (to: Id): RouteLocationRaw => ({ name: 'agents.detail', params: { id: to }, query: side.value, replace: wide.value })
const results = computed(() => new Map(costsOf(state.value, now(), late.value).agents.map((each) => [each.agent.id, each.results])))
/** Said once over the list: all of it is of this month. */
const month = computed(() => t('agents.agent.tool.month', { month: formatDateTime(today.value, locale.value, { month: 'long' }) }))
const items = computed<ListItem[]>(() => agents.value.map((agent) => {
  const made = results.value.get(agent.id) ?? 0
  return {
    id: agent.id, title: agent.name, icon: agent.icon, to: toAgent(agent.id),
    text: agent.live === 0 ? t('agents.agent.notLive') : `${number(made)} ${agent.makes[made === 1 ? 0 : 1]}`,
    ...(agent.paused !== null ? { note: t('agents.agent.paused'), tone: 'warning' as const } : agent.draft !== null ? { note: t('agents.agent.draft', { n: agent.draft.version }) } : {}),
  }
}))

function go(by: 1 | -1): void {
  const all = items.value
  const next = all[(all.findIndex((each) => each.id === id.value) + by + all.length) % all.length]
  if (next) void router.push(next.to!)
}
useShortcuts(() => t('agents.nav.agents'), () => (known.value ? [
  { keys: 'alt+arrowdown', label: t('agents.agent.keys.next'), run: () => go(1), repeat: true },
  { keys: 'alt+arrowup', label: t('agents.agent.keys.previous'), run: () => go(-1), repeat: true },
] : []))
</script>

<template>
  <Page width="fill" data-page="agents.detail">
    <EmptyState v-if="failed" page kind="failed" :title="t('agents.agent.failed')" :description="t('agents.desk.failed.text')"><template #action><Button @click="retry">{{ t('ui.retry') }}</Button></template></EmptyState>
    <EmptyState v-else-if="agents.length === 0" page kind="first-use" :title="t('agents.agent.empty.title')" :description="t('agents.agent.empty.text')">
      <template #action><Button variant="primary" @click="creating = true">{{ t('agents.agent.create.open') }}</Button><NewAgent v-model="creating" /></template>
    </EmptyState>
    <Panes v-else v-model="pane" :list="{ label: t('agents.nav.agents'), size: 18, min: 15, max: 24, folds: true }" :main="{ label: t('agents.agent.one'), of: id }" covers="opened" remember="agents.agents">
      <template #list>
        <PaneHead :title="t('agents.nav.agents')" v-bind="loading ? {} : { count: agents.length, subtitle: month }" :level="known ? 2 : 1">
          <template #actions><Button variant="ghost" :label="t('agents.agent.create.open')" @click="creating = true"><template #icon><Icon name="plus" /></template></Button></template>
        </PaneHead>
        <ItemList :model-value="id ?? null" :label="t('agents.nav.agents')" :items="loading ? [] : items" :loading="loading" :loading-rows="8" :follow="wide" @update:model-value="(to) => { if (to && wide) void router.push(toAgent(to)) }" />
        <NewAgent v-model="creating" />
      </template>
      <template #main>
        <AgentPane v-if="known" :id="id!" :key="id!" :loading="loading" />
        <EmptyState v-else-if="id !== undefined" kind="not-found" :title="t('agents.agent.missing')"><template #action><Button :to="linkTo('agents')!">{{ t('agents.agent.toList') }}</Button></template></EmptyState>
      </template>
    </Panes>
  </Page>
</template>
