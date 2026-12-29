<script setup lang="ts">
// When the agent runs by itself, and what its last runs were.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Switch from '../../../../../ui/Switch/Switch.vue'
import Table, { type TableColumn } from '../../../../../ui/Table/Table.vue'
import RuleDates from '../../../../../ui/blocks/RecurrenceField/RuleDates.vue'
import { accepted, useAct, type Refused } from '../act'
import RuleSheet from '../fleet/RuleSheet.vue'
import { markOf } from '../marks'
import type { Agent, Schedule } from '../model'
import StateMark from '../parts/StateMark.vue'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { useStore } from '../store'

const props = defineProps<{ agent: Agent }>()
const { t } = useI18n()
const { state } = useStore()
const { act } = useAct()
const { when, euro } = useWords()
const refused = ref<Refused | null>(null)

const schedules = computed(() => state.value.schedules.filter((each) => each.agent === props.agent.id))
const last = computed(() => state.value.runs.filter((run) => run.agent === props.agent.id).sort((left, right) => right.startedAt - left.startedAt))
const shown = 8
const columns = computed<TableColumn[]>(() => [
  { key: 'title', label: t('agents.agent.runs.run'), wrap: true, phone: 'title' }, { key: 'result', label: t('agents.agent.runs.result'), wrap: true, phone: 'detail' }, { key: 'at', label: t('agents.agent.runs.started'), from: 34, figures: true },
  { key: 'cost', label: t('agents.agent.runs.cost'), align: 'end', phone: 'figure' },
])
const rows = computed(() => last.value.slice(0, shown).map((run) => ({ id: run.id, title: run.title, run, at: when(run.startedAt), cost: euro(run.cost) })))
const save = (schedule: Schedule) => (on: boolean): Promise<void> => accepted(act('updateSchedule', { schedule: schedule.id, on }))
const open = ref(false)
const edited = ref<Schedule>()
const edit = (schedule: Schedule): void => { edited.value = schedule; open.value = true }
const start = async (schedule: Schedule): Promise<void> => { refused.value = await act('runNow', { schedule: schedule.id }) }
</script>

<template>
  <div class="runs">
    <section>
      <article v-for="schedule in schedules" :key="schedule.id" class="rule">
        <h2>{{ schedule.title }}</h2>
        <Switch :model-value="schedule.on" size="sm" label-side="start" :label="t('agents.fleet.rules.on')" data-action="updateSchedule" :save="save(schedule)" />
        <p v-if="'event' in schedule.rule" class="when">{{ schedule.rule.event }}</p>
        <RuleDates v-else class="when" :rule="schedule.rule" :count="2" :off="!schedule.on || agent.paused !== null" />
        <div class="acts">
          <Button size="sm" @click="edit(schedule)">{{ t('agents.agent.runs.change') }}</Button>
          <Button size="sm" variant="ghost" data-action="runNow" @click="start(schedule)"><template #icon><Icon name="play" /></template>{{ t('agents.fleet.planned.now') }}</Button>
        </div>
      </article>
      <p v-if="schedules.length === 0" class="none">{{ t('agents.agent.runs.never') }}</p>
      <p v-if="refused" class="refused" role="alert">{{ refused.text }}</p>
    </section>
    <section v-if="rows.length > 0">
      <Table :columns="columns" :rows="rows" row-key="id" :caption="t('agents.agent.runs.caption', { agent: agent.name })" frameless density="compact" :row-to="(row) => linkTo('runs.detail', { id: row.id })">
        <template #toolbar><h2>{{ t('agents.agent.runs.last', { n: rows.length, of: last.length }) }}</h2></template>
        <!-- The normal case is plain: only what is not done has a sign. -->
        <template #cell-result="{ row }"><span class="result"><StateMark v-if="row.run.state !== 'done'" :mark="markOf(state, row.run)" />{{ row.run.line }}</span></template>
      </Table>
    </section>
    <RuleSheet v-model="open" :schedule="edited" />
  </div>
</template>

<style scoped>
.runs { display: grid; gap: var(--ui-space-8); }
.rule { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: var(--ui-space-2) var(--ui-space-6); padding-block-end: var(--ui-space-4); }
.when { grid-column: 1 / -1; }
.acts { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
.rule > .acts { padding-block-start: var(--ui-space-1); }
h2 { margin: 0; font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
p { margin: 0; }
.result { display: inline-flex; gap: var(--ui-space-2); color: var(--ui-ink-2); }
.none { color: var(--ui-muted); }
.refused { color: var(--ui-danger); font-size: var(--ui-text-sm); }
</style>
