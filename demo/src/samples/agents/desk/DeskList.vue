<script setup lang="ts">
// The list of the Desk: your turn, working, finished. A row that is answered travels to its new group.
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../ui/Input/Input.vue'
import ItemList from '../../../../../ui/ItemList/ItemList.vue'
import type { ItemGroup, ListItem } from '../../../../../ui/ItemList/items'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import type { Agent } from '../model'
import AgentMark from '../parts/AgentMark.vue'
import { useStore } from '../store'
import { useDeskLines } from './lines'
import type { DeskChoice } from './useDesk'

const props = defineProps<{ choice: DeskChoice; loading: boolean; /** Nothing stands beside it. */ single: boolean }>()
const { t } = useI18n()
const { state } = useStore()
const { desk, rows, chosen, search, choose, to } = props.choice
const lineOf = useDeskLines()

type Line = ListItem & { agent: Agent; at: string; run: string }
/** While the fleet rests nobody works, and the head of the group does not say so. */
const nameOf = (group: 'yours' | 'working' | 'finished'): string => t(group === 'working' && state.value.fleet[0]!.paused !== null ? 'agents.state.paused' : `agents.desk.groups.${group}`)
/** Beside the list the pane says that nothing waits. */
const groups = computed(() => (['yours', 'working', 'finished'] as const).map((group): ItemGroup<Line> => ({
  id: group, label: nameOf(group), items: desk.value[group].map((row) => ({ ...lineOf(row, group), to: to(row.id), agent: row.agent, at: row.id, run: row.run.id })),
  ...(group === 'yours' && props.single && !search.value ? { empty: t('agents.desk.empty.yours') } : {}),
})))
/** One that somebody else has answered meanwhile stays open beside the list, though it stands no longer in it: the page never goes on to another request by itself. */
const current = computed(() => (props.single ? undefined : rows.value.find(({ key }) => key === chosen.value?.key))?.key ?? null)
/** Beside the list the keys show what they come to; on a phone it is a screen of its own. */
function follow(key: string | null | undefined): void {
  const row = rows.value.find((each) => each.key === key)
  if (row && !props.single && row.id !== chosen.value?.id) void choose(row.id)
}

const find = useTemplateRef<InstanceType<typeof Input>>('find')
const list = useTemplateRef<{ focus(key?: string): void }>('list')
defineExpose({ focus: (key: string) => { list.value?.focus(key) } })
useShortcuts(() => t('agents.nav.desk'), () => [{ keys: '/', label: t('agents.desk.keys.find'), run: () => find.value?.focus() }])
</script>

<template>
  <PaneHead :title="t('agents.nav.desk')" :level="1" />
  <div class="find"><Input ref="find" v-model="search" type="search" name="find" size="sm" :aria-label="t('agents.desk.find')" :placeholder="t('agents.desk.find')"><template #prefix><Icon name="search" size="sm" /></template></Input></div>
  <ItemList ref="list" :model-value="current" :label="t('agents.nav.desk')" :groups="loading ? [] : groups" :of="search" :follow="!single" :loading="loading" :level="2" :row-attrs="({ at, run }) => ({ 'data-item': at, 'data-of': run })" @update:model-value="follow">
    <template #lead="{ item }"><AgentMark :agent="item.agent" /></template>
    <template #empty><EmptyState :query="search"><template #action><Button size="sm" @click="search = ''">{{ t('agents.desk.empty.clear') }}</Button></template></EmptyState></template>
  </ItemList>
</template>

<style scoped>
.find { padding: var(--ui-space-3) var(--ui-page-p) var(--ui-space-1); }
</style>
