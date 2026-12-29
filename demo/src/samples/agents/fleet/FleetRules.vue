<script setup lang="ts">
// The rules: what runs by itself, when, and how the last times went. Off and on in the row, the rest in a sheet.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import CellGrid from '../../../../../ui/CellGrid/CellGrid.vue'
import type { CellGroup, CellState } from '../../../../../ui/CellGrid/cells'
import Menu from '../../../../../ui/Menu/Menu.vue'
import Switch from '../../../../../ui/Switch/Switch.vue'
import Table, { type TableColumn } from '../../../../../ui/Table/Table.vue'
import { accepted, useAct, type Refused } from '../act'
import { runMarks } from '../marks'
import type { Agent, Id, Run, Schedule } from '../model'
import AgentCell from '../parts/AgentCell.vue'
import { useWords } from '../parts/words'
import { plannedOf } from '../rules/schedule'
import { get } from '../rules/tables'
import { addDays } from '../rules/time'
import { useStore } from '../store'
import RuleSheet from './RuleSheet.vue'
import { usePlanned } from './usePlanned'

const props = defineProps<{ loading: boolean; error: boolean }>()
/** The one that is open to be changed; the address names it. */
const rule = defineModel<Id | undefined>('rule', { required: true })
const emit = defineEmits<{ retry: [] }>()
const { t } = useI18n()
const { state } = useStore()
const { act } = useAct()
const { when, now } = useWords()
const refused = ref<Refused | null>(null)
const { ruleText } = usePlanned((answer) => { refused.value = answer })

const cellStates = computed<CellState[]>(() => [
  // What went well is the ground the rest stands out from: it has no sign.
  { key: 'done', label: t(runMarks.done.word), tone: 'success' },
  ...(['yours', 'stuck', 'working', 'stopped', 'failed'] as const).map((key) => ({ key, label: t(runMarks[key].word), icon: runMarks[key].icon, ...(key === 'stopped' ? {} : { tone: runMarks[key].tone as 'info' }) })),
])
const stateOf = ({ state: run }: Run): string => (run === 'waiting' ? 'working' : run === 'declined' ? 'stopped' : run)
interface Row { id: Id; schedule: Schedule; agent: Agent; task: string; when: string; next: string; cells: CellGroup[]; last: number }
/** In the order of the lanes. */
const schedules = computed(() => { const order = state.value.agents.map(({ id }) => id); return [...state.value.schedules].sort((left, right) => order.indexOf(left.agent) - order.indexOf(right.agent)) })
const rows = computed<Row[]>(() => schedules.value.map((schedule) => {
  const agent = get(state.value, 'agents', schedule.agent)
  const at = now.value.getTime()
  const next = plannedOf(state.value, at, addDays(at, 40)).find((each) => each.schedule.id === schedule.id && !each.skipped)
  const last = state.value.runs.filter((run) => run.agent === agent.id && run.from !== 'person').sort((left, right) => left.startedAt - right.startedAt).slice(-14)
  return {
    id: schedule.id, schedule, agent, task: schedule.title, when: ruleText(schedule.rule), last: last.length,
    next: agent.paused !== null ? t('agents.fleet.rules.paused') : !schedule.on ? t('agents.fleet.rules.off') : 'event' in schedule.rule ? t('agents.fleet.rules.event') : next ? when(next.at) : '',
    cells: [{ key: 'last', cells: last.map((run) => ({ key: run.id, label: `${when(run.startedAt)}, ${run.title}`, state: stateOf(run) })) }],
  }
}))
const columns = computed<TableColumn[]>(() => [
  { key: 'task', label: t('agents.fleet.rules.task'), wrap: true, phone: 'title' },
  { key: 'when', label: t('agents.fleet.rules.when'), wrap: true, phone: 'detail' },
  { key: 'next', label: t('agents.fleet.rules.next'), hideOnPhone: true },
  { key: 'last', label: t('agents.fleet.rules.last'), from: 58 },
  { key: 'on', label: t('agents.fleet.rules.on'), phone: 'figure' },
])
const save = (row: Row) => (on: boolean): Promise<void> => accepted(act('updateSchedule', { schedule: row.id, on }))
const open = computed({ get: () => rule.value !== undefined && !props.loading && !props.error, set: (next) => { if (!next) rule.value = undefined } })
/** Kept while the sheet goes. */
const edited = computed<Schedule | undefined>((was) => state.value.schedules.find(({ id }) => id === rule.value) ?? was)
function edit(row: Row): void { rule.value = row.id }
</script>

<template>
  <div class="rules">
    <p v-if="refused" role="alert">{{ refused.text }}</p>
    <Table :columns="columns" :rows="rows" row-key="id" :caption="t('agents.fleet.rules.caption')" :loading="loading" :loading-rows="8" v-bind="error ? { error: t('agents.fleet.rules.unread') } : {}" frameless @row-click="edit" @retry="emit('retry')">
      <template #cell-task="{ row }"><AgentCell :agent="row.agent" :text="row.task" /></template>
      <template #cell-when="{ row }"><AgentCell :under="row.when" /></template>
      <template #cell-last="{ row }"><CellGrid v-if="row.last > 0" show="cells" :label="t('agents.fleet.rules.lastLabel', { n: row.last, agent: row.agent.name })" :groups="row.cells" :states="cellStates" /><span v-else class="none">{{ t('agents.fleet.rules.none') }}</span></template>
      <template #cell-on="{ row }"><Switch :model-value="row.schedule.on" size="sm" data-action="updateSchedule" :aria-label="t('agents.fleet.rules.switch', { agent: row.agent.name, task: row.task })" :save="save(row)" /></template>
      <template #actions="{ row }"><Menu :label="t('agents.fleet.rules.more', { agent: row.agent.name })" :items="[{ label: t('agents.fleet.planned.now'), icon: 'play', action: 'runNow', run: () => act('runNow', { schedule: row.id }).then((answer) => { refused = answer }) }, { label: t('agents.fleet.rules.change'), icon: 'pencil', run: () => edit(row) }]" /></template>
    </Table>
    <RuleSheet v-model="open" :schedule="edited" />
  </div>
</template>

<style scoped>
.none { color: var(--ui-muted); }
p { margin: 0 0 var(--ui-space-3); color: var(--ui-danger); font-size: var(--ui-text-sm); }
</style>
