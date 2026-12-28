<script setup lang="ts">
// A new issue from anywhere: the title first, the plan in one block below it, filled from the page
// it was opened on (`given`: a column's status, a project). A closed form keeps what was typed.
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import Button from '../../../../ui/Button/Button.vue'
import Checkbox from '../../../../ui/Checkbox/Checkbox.vue'
import Dialog from '../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../ui/Field/Field.vue'
import Input from '../../../../ui/Input/Input.vue'
import NumberField from '../../../../ui/NumberField/NumberField.vue'
import Select from '../../../../ui/Select/Select.vue'
import Textarea from '../../../../ui/Textarea/Textarea.vue'
import { useSubmit } from '../../../../ui/submit'
import { useCommands, type IssuePatch } from './commands'
import { useDirectory } from './directory'
import { marks } from './marks'
import { priorities, teams, type Priority, type Team } from './model'
import { leads } from './rules/people'
import { live } from './world'

const isOpen = defineModel<boolean>({ default: false })
const props = defineProps<{ given?: IssuePatch | undefined }>()
const { t } = useI18n()
const { me, projects, teamOf } = useDirectory()
const { createIssue } = useCommands()
const counts = useLive(live.issueCounts)

const none = '-' // a Select has no empty choice
const blank = () => ({ title: '', text: '', team: (me.value?.team ?? 'FW') as Team, project: none, assignee: none, estimate: 1 as number | null, cycle: none as string | number, priority: 'medium' as Priority })
const draft = reactive(blank())
const another = ref(false)
const round = ref(0)
watch(isOpen, (now) => {
  if (!now || draft.title !== '') return
  const { project, assignee, cycle } = props.given ?? {}
  Object.assign(draft, blank(), { project: project ?? none, assignee: assignee ?? none, cycle: cycle ?? none })
})
/** A person takes only issues of the own team. */
watch(() => draft.team, (team) => { if (!teamOf(team).some(({ id }) => id === draft.assignee)) draft.assignee = none })

const options = computed(() => {
  const { current, next } = counts.data.value?.cycles ?? { current: null, next: null }
  return {
    teams: teams.map((value) => ({ value, label: t(`projects.teams.${value}`) })),
    projects: [{ value: none, label: t('projects.fields.noProject') }, ...projects.value.map(({ id, name }) => ({ value: id, label: name }))],
    people: [{ value: none, label: t('projects.fields.nobody') }, ...teamOf(draft.team).sort((left, right) => Number(right.id === leads[draft.team]) - Number(left.id === leads[draft.team])).map(({ id, name }) => ({ value: id, label: name }))],
    cycles: [{ value: none as string | number, label: t('projects.fields.noCycle') }, ...[current, next].flatMap((number) => (number === null ? [] : [{ value: number as string | number, label: `${t('projects.fields.cycle')} ${number}` }]))],
    priorities: priorities.map((value) => ({ value, label: t(marks.priority[value].word) })),
  }
})

const { form, busy, error, errors, clear } = useSubmit(async () => {
  const { title, text, team, project, assignee, estimate, cycle, priority } = draft
  await createIssue({
    title: title.trim(), team, priority, project: project === none ? null : project, assignee: assignee === none ? null : assignee, estimate: estimate ?? 1,
    ...(text.trim() === '' ? {} : { text: text.trim() }), ...(cycle === none ? {} : { cycle: Number(cycle), ...(props.given?.status === undefined ? {} : { status: props.given.status }) }),
  }, { onFailure: 'throw' })
  Object.assign(draft, { title: '', text: '' })
  round.value += 1 // fresh fields, with the focus in the first one
  if (!another.value) isOpen.value = false
})
watch(isOpen, (now) => { if (now) clear() })
</script>

<template>
  <Dialog v-model="isOpen" :title="t('projects.newIssue.title')" :busy="busy">
    <form id="new-issue" :key="round" v-bind="form" class="form">
      <Field :label="t('projects.fields.title')" :error="errors.title" required><Input v-model="draft.title" name="title" autofocus /></Field>
      <Field :label="t('projects.fields.text')" :hint="t('projects.newIssue.textHint')"><Textarea v-model="draft.text" name="text" :rows="3" /></Field>
      <div class="plan">
        <Field :label="t('projects.fields.team')"><Select v-model="draft.team" name="team" :options="options.teams" /></Field>
        <Field :label="t('projects.fields.project')"><Select v-model="draft.project" name="project" :options="options.projects" /></Field>
        <Field :label="t('projects.fields.person')"><Select v-model="draft.assignee" name="assignee" :options="options.people" /></Field>
        <Field :label="t('projects.fields.cycle')"><Select v-model="draft.cycle" name="cycle" :options="options.cycles" /></Field>
        <Field :label="t('projects.fields.days')" :error="errors.estimate"><NumberField v-model="draft.estimate" name="estimate" :min="0.5" :max="20" :step="0.5" block required /></Field>
        <Field :label="t('projects.fields.priority')"><Select v-model="draft.priority" name="priority" :options="options.priorities" /></Field>
      </div>
      <p v-if="error" role="alert" class="error">{{ error }}</p>
    </form>
    <template #actions>
      <Checkbox v-model="another" class="another" name="another" :label="t('projects.newIssue.another')" />
      <Button type="submit" form="new-issue" variant="primary" data-action="createIssue" :loading="busy">{{ t('projects.newIssue.create') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.form { display: grid; gap: var(--ui-space-4); }
.plan { display: grid; grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr)); gap: var(--ui-space-4); }
.another { margin-inline-end: auto; }
.error { color: var(--ui-danger); font-size: var(--ui-text-sm); }
</style>
