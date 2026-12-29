<script setup lang="ts">
// The fleet on a phone: no lanes, one list by time. What waits for the reader on top, then what works, comes and is over.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Button from '../../../../../ui/Button/Button.vue'
import ItemList from '../../../../../ui/ItemList/ItemList.vue'
import type { ItemGroup, ListItem } from '../../../../../ui/ItemList/items'
import { formatDateTime } from '../../../../../ui/format'
import AgentMark from '../parts/AgentMark.vue'
import { runMarks } from '../marks'
import { useWords } from '../parts/words'
import type { Agent, Moment, Run } from '../model'
import { endOfPlanned, plannedId, type FleetLane } from '../rules/fleet'
import { isOver, isYours } from '../rules/runs'
import { overlapOf, type Planned } from '../rules/schedule'
import { get } from '../rules/tables'
import { startOfDay } from '../rules/time'
import { useStore } from '../store'
import type { Fleet } from './useFleet'

const props = defineProps<{ lanes: readonly FleetLane[]; fleet: Fleet; loading: boolean; failed: boolean }>()
const emit = defineEmits<{ retry: [] }>()
const { t, locale } = useI18n()
const { state } = useStore()
const { time, when } = useWords()
const { item, view, range, isNow } = props.fleet

const agentOf = (id: string): Agent => get(state.value, 'agents', id.startsWith('S-') ? get(state.value, 'schedules', id.split('@')[0]!).agent : get(state.value, 'runs', id).agent)
const runItem = (run: Run): ListItem => ({ id: run.id, title: agentOf(run.id).name, ...(isOver(run) ? { text: run.title, end: when(run.since), unread: false } : { text: run.line, end: when(run.startedAt) }), ...(run.state === 'stuck' ? { note: t(runMarks.stuck.word), tone: 'warning' as const } : {}) })
function plannedItem(planned: Planned): ListItem {
  const other = planned.skipped ? undefined : overlapOf(state.value, planned.schedule, planned.at)
  return {
    // One that began the evening before is told by its end.
    id: plannedId(planned), title: get(state.value, 'agents', planned.agent).name, text: planned.skipped ? t('agents.fleet.planned.skipped') : planned.schedule.title, end: planned.at < range.value.from ? t('agents.fleet.until', { time: time(endOfPlanned(planned)) }) : time(planned.at),
    ...(planned.skipped ? { unread: false } : {}), ...(other === undefined ? {} : { note: t('agents.fleet.planned.with', { other: get(state.value, 'agents', other.agent).name }), tone: 'warning' as const }),
  }
}
const runs = computed(() => props.lanes.flatMap((lane) => lane.runs))
const planned = computed(() => props.lanes.flatMap((lane) => lane.planned).sort((left, right) => left.at - right.at))
/** By their end: one of the night before that ended this morning is finished today. */
const earlier = computed(() => runs.value.filter(isOver).sort((left, right) => right.since - left.since))
const day = (at: Moment): string => formatDateTime(new Date(at), locale.value, { weekday: 'long', day: 'numeric', month: 'long' })

const groups = computed<ItemGroup[]>(() => {
  if (props.loading) return []
  const now = isNow.value ? [
    // What cannot go on first. A run can ask for two things: how many decisions wait stands on the Desk.
    { id: 'yours', label: t('agents.fleet.groups.yours'), count: false as const, items: runs.value.filter(isYours).sort((left, right) => Number(right.state === 'stuck') - Number(left.state === 'stuck')).map(runItem) },
    { id: 'working', label: t('agents.fleet.groups.working'), items: runs.value.filter((run) => !isOver(run) && !isYours(run)).map(runItem) },
  // Days that are over: what began then and has not ended would be missing from all of the others.
  ] : [{ id: 'open', label: t('agents.fleet.groups.open'), items: runs.value.filter((run) => !isOver(run)).map(runItem) }]
  if (view.value === 'week') {
    // What comes, a list per day, for that is what one opens the week for; then what is under way, as on the day; the days before at the end.
    const days = new Map<Moment, ListItem[]>()
    for (const each of planned.value) {
      const on = Math.max(startOfDay(each.at), range.value.from)
      days.set(on, [...(days.get(on) ?? []), plannedItem(each)])
    }
    const past = new Map<Moment, ListItem[]>()
    for (const run of earlier.value) past.set(startOfDay(run.since), [...(past.get(startOfDay(run.since)) ?? []), runItem(run)])
    return [...[...days].map(([at, items]) => ({ id: `on-${at}`, label: day(at), items })), ...now, ...[...past].map(([at, items]) => ({ id: `ran-${at}`, label: t('agents.fleet.groups.ranOn', { day: day(at) }), items, folds: true }))]
  }
  return [...now, { id: 'later', label: t('agents.fleet.groups.later'), items: planned.value.map(plannedItem) }, { id: 'earlier', label: t('agents.fleet.groups.earlier'), items: earlier.value.map(runItem), folds: true }]
})
const nothing = computed(() => !props.loading && groups.value.every((group) => group.items.length === 0))
</script>

<template>
  <EmptyState v-if="failed" kind="failed" :title="t('agents.fleet.laneFailed')"><template #action><Button @click="emit('retry')">{{ t('ui.retry') }}</Button></template></EmptyState>
  <EmptyState v-else-if="nothing" kind="all-clear" :title="t('agents.fleet.groups.none')" />
  <ItemList v-else class="list" :label="t('agents.fleet.lanes')" :groups="groups" :of="`${view}-${range.from}`" :follow="false" :loading="loading" @open="(row: ListItem) => { item = row.id }">
    <template #lead="{ item: row }"><AgentMark :agent="agentOf(row.id)" /></template>
  </ItemList>
</template>

<style scoped>
.list { margin-inline: calc(-1 * var(--ui-page-p, 0px)); }
</style>
