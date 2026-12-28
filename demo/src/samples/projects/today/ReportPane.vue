<script setup lang="ts">
// A report from outside: what was seen, and a plan that is filled in already. The names say who has
// room in the week it would begin.
import { computed, reactive } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import Field from '../../../../../ui/Field/Field.vue'
import NumberField from '../../../../../ui/NumberField/NumberField.vue'
import Select from '../../../../../ui/Select/Select.vue'
import { useCommands } from '../commands'
import { useDirectory } from '../directory'
import { marks } from '../marks'
import { priorities, type Priority } from '../model'
import IssueFacts from '../parts/IssueFacts.vue'
import type { Request } from '../rules/today'
import type { IssueRecord, TodayRead } from '../server/reads'
import { useWords } from '../words'
import { live } from '../world'
import Answer from './Answer.vue'
import Pane from './Pane.vue'

const props = defineProps<{ request: Request; record: IssueRecord; plan: TodayRead['plan'] }>()
const word = defineModel<string | undefined>()
const { t } = useI18n()
const { nameOf } = useDirectory()
const words = useWords()
const { acceptIssue, declineIssue } = useCommands()
const load = useLive(live.workload, () => ({ team: props.record.issue.team }))

const given = reactive({ assignee: props.plan?.assignee ?? '', estimate: 1 as number | null, cycle: props.plan?.cycle ?? 0, priority: 'medium' as Priority })
const weeks = computed(() => load.data.value?.weeks ?? [])
const cycles = computed(() => [...new Set(weeks.value.flatMap(({ cycle }) => (cycle === null ? [] : [cycle])))].map((number) => ({ value: number, label: `${t('projects.fields.cycle')} ${number}` })))
/** The first week of the cycle that is not over: that is where it would be planned. */
const people = computed(() => {
  const first = weeks.value.findIndex(({ cycle }) => cycle === given.cycle)
  return (load.data.value?.rows ?? []).map(({ person, cells }) => {
    const cell = cells[first]
    const room = cell === undefined ? undefined : cell.free - cell.days
    return { value: person.id, label: room === undefined ? person.name : t(cell!.free === 0 ? 'projects.request.away' : room > 0 ? 'projects.request.free' : 'projects.request.full', { name: person.name, days: words.days(Math.max(0, room)) }) }
  })
})
const report = computed(() => props.record.entries.find(({ text }) => text !== undefined))
const strict = { onFailure: 'throw' } as const
</script>

<template>
  <Pane :title="record.issue.title" :issue="record.issue.id" :asked="{ by: request.by, at: request.at, says: t('projects.today.report', { name: nameOf(request.by) }), text: report?.text }">
    <template #facts><IssueFacts :issue="record.issue" :without="['status', 'assignee']" /></template>
    <section class="plan">
      <h3>{{ t('projects.request.plan') }}</h3>
      <Field :label="t('projects.fields.person')"><Select v-model="given.assignee" name="assignee" :options="people" /></Field>
      <Field :label="t('projects.fields.cycle')"><Select v-model="given.cycle" name="cycle" :options="cycles" /></Field>
      <Field :label="t('projects.fields.days')"><NumberField v-model="given.estimate" name="estimate" :min="0.5" :max="20" :step="0.5" block /></Field>
      <Field :label="t('projects.fields.priority')"><Select v-model="given.priority" name="priority" :options="priorities.map((value) => ({ value, label: t(marks.priority[value].word) }))" /></Field>
    </section>
    <template #answer>
      <Answer v-model="word" :label="t('projects.request.word')"
        :first="{ action: 'acceptIssue', label: t('projects.request.takeIn'), run: (text) => acceptIssue(record.issue, { ...given, estimate: given.estimate ?? 1, text }, strict) }"
        :second="{ action: 'declineIssue', label: t('projects.request.decline'), missing: t('projects.request.declineMissing'), run: (text) => declineIssue(record.issue, text, strict) }" />
    </template>
  </Pane>
</template>

<style scoped>
.plan { display: grid; grid-template-columns: minmax(0, 1fr) 7.5rem 5.5rem 8.5rem; gap: var(--ui-space-4); }
h3 { grid-column: 1 / -1; font-size: var(--ui-text-md); }
@container pane (max-width: 36rem) {
  .plan { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .plan > :nth-child(2), .plan > :last-child { grid-column: 1 / -1; }
}
</style>
