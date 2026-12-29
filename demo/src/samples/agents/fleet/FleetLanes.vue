<script setup lang="ts">
// The lanes of a day or a week. A planned run can be dragged to another time; what is over stays where it was.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Lanes from '../../../../../ui/blocks/Lanes/Lanes.vue'
import type { LaneBar, LaneItem, LaneMove, LaneRow } from '../../../../../ui/blocks/Lanes/lanes'
import type { MenuItem } from '../../../../../ui/Menu/menu'
import { formatDateTime } from '../../../../../ui/format'
import { accepted, useAct } from '../act'
import { runMarks } from '../marks'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { plannedId, type FleetLane } from '../rules/fleet'
import { isTaken, type Planned } from '../rules/schedule'
import { useStore } from '../store'
import { rowsOf } from './rows'
import type { Fleet } from './useFleet'
import { usePlanned } from './usePlanned'

const props = defineProps<{ lanes: readonly FleetLane[]; fleet: Fleet; loading: boolean; failed: boolean }>()
const emit = defineEmits<{ retry: [] }>()
const { t, locale } = useI18n()
const router = useRouter()
const { state, now } = useStore()
const { act } = useAct()
const words = useWords()

const { item, range, view } = props.fleet
const week = computed(() => view.value === 'week')
/** The first run that could not be moved, skipped or started, in words over the lanes. */
const refused = ref('')
const planned = usePlanned((answer) => { refused.value = answer?.text ?? '' })
const byId = computed(() => new Map(props.lanes.flatMap((lane) => lane.planned.map((each) => [plannedId(each), each] as const))))

const paused = computed(() => state.value.fleet[0]!.paused)
const texts = {
  number: words.number, euro: words.euro, when: words.when,
  moved: (time: string) => t('agents.fleet.planned.moved', { time }), get skipped() { return t('agents.fleet.planned.skipped') }, get stuck() { return t(runMarks.stuck.word) },
  clash: (other: string) => t('agents.fleet.planned.with', { other }),
  get rests() { return paused.value === null ? undefined : t('agents.fleet.pausedAll', { time: words.when(paused.value.at) }) },
}
const rows = computed<LaneRow[]>(() => {
  // While it is read every agent has its line already; one that could not be read says so in it.
  if (props.loading) return state.value.agents.map((agent) => ({ id: agent.id, label: agent.name, icon: agent.icon, bars: [] }))
  const broken = props.failed ? props.lanes.find(({ agent }) => agent.id === 'night')?.agent.id : undefined
  return rowsOf(props.lanes, state.value, texts, week.value, ({ agent }) => {
    const rest = agent.paused ?? paused.value
    if (rest === null) return undefined
    // That all of them rest is said once, over the page; in the lanes the names of the runs keep their place.
    const label = agent.paused === null ? {} : { label: t('agents.fleet.pausedBy', { name: words.name(rest.by), date: words.date(rest.at) }) }
    return rest.at < range.value.to ? { start: Math.max(rest.at, range.value.from), end: range.value.to, ...label } : undefined
  }).map((row) => (row.id === broken ? { ...row, bars: [], values: {}, error: t('agents.fleet.laneFailed') } : row))
})
/** What it did and what it has cost this month: not of days to come, and not beside what is open. */
const columns = computed(() => item.value === undefined && !props.loading && range.value.from <= words.now.value.getTime() ? [
  { key: 'runs', label: t('agents.fleet.columns.runs') }, { key: 'month', label: t('agents.fleet.columns.month', { month: formatDateTime(words.now.value, locale.value, { month: 'short' }) }) },
] : [])

const startOf = (move: LaneMove): number => Number(move.shifts[0].start)
const move = (given: LaneMove): Promise<void> => {
  const { schedule, from } = byId.value.get(given.id)!
  return accepted(act('moveRun', { schedule: schedule.id, from, to: startOf(given) }))
}
const refuse = (given: LaneMove): string | undefined => {
  const { schedule, from } = byId.value.get(given.id)!
  return startOf(given) <= now() ? t('agents.refused.past') : isTaken(schedule, from, startOf(given)) ? t('agents.refused.occupied') : undefined
}
const actions = ({ id }: LaneItem): MenuItem[] => {
  const each: Planned | undefined = byId.value.get(id)
  return each === undefined ? [{ label: t('agents.fleet.run.open'), icon: 'arrow-right', run: () => { const to = linkTo('runs.detail', { id }); if (to) void router.push(to) } }] : planned.menu(each)
}
const open = ({ id }: LaneItem | LaneBar): void => { item.value = item.value === id ? undefined : id }
</script>

<template>
  <div class="lanes">
    <p v-if="refused" role="alert">{{ refused }}</p>
    <Lanes
      :label="t('agents.fleet.lanes')" :heading="t('agents.fleet.agent')" :rows="rows" :scale="week ? 'days' : 'hours'" :from="range.from" :to="range.to" :zoom="week ? 1 : 0.3" :step="15"
      :columns="columns" :selected="item" :move="move" :refuse="refuse" :resize="false" :actions="actions" :loading="loading" view="lanes"
      @open="open" @retry="emit('retry')"
    />
  </div>
</template>

<style scoped>
p { margin: 0 0 var(--ui-space-3); color: var(--ui-danger); font-size: var(--ui-text-sm); }
</style>
