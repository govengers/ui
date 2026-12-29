<script setup lang="ts">
// A new issue from anywhere: the title first, the plan in one block below it, filled from the page
// it was opened on (`given`: a column's status, a project). A closed form keeps what somebody changed in it.
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import Banner from '../../../../ui/Banner/Banner.vue'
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
const { me, person, projects, teamOf, failed, retry } = useDirectory()
const { createIssue } = useCommands()
const counts = useLive(live.issueCounts)

const fresh = ({ project = null, assignee = null, cycle = null, status }: IssuePatch = {}) => ({
  title: '', text: '', team: (person(assignee)?.team ?? me.value?.team ?? 'FW') as Team, project, assignee, estimate: 1 as number | null, cycle, priority: 'medium' as Priority, status,
})
const draft = reactive(fresh())
/** What stood in it when it was opened: as long as nobody changed that, the next place fills it anew. */
let filled = JSON.stringify(draft)
const another = ref(false)
const round = ref(0)
watch([isOpen, () => props.given], ([now, given], [was, before]) => {
  if (!now) return
  const pristine = JSON.stringify(draft) === filled
  if (!was && !pristine) return
  // While it is open: what the place says a moment later goes where nobody has changed anything yet.
  const [then, first] = [fresh(given), fresh(before)] as Record<string, unknown>[]
  Object.assign(draft, was ? Object.fromEntries(Object.entries(then!).filter(([field]) => draft[field as keyof typeof draft] === first![field])) : then)
  if (pristine) filled = JSON.stringify(draft)
})
/** A person takes only issues of the own team. */
watch(() => draft.team, (team) => { if (!teamOf(team).some(({ id }) => id === draft.assignee)) draft.assignee = null })

const again = (): void => { if (failed.value) retry(); if (counts.error.value) counts.retry() }
const options = computed(() => {
  const { current, next } = counts.data.value?.cycles ?? { current: null, next: null }
  return {
    teams: teams.map((value) => ({ value, label: t(`projects.teams.${value}`) })),
    projects: projects.value.map(({ id, name }) => ({ value: id, label: name })),
    people: teamOf(draft.team).sort((left, right) => Number(right.id === leads[draft.team]) - Number(left.id === leads[draft.team])).map(({ id, name }) => ({ value: id, label: name })),
    cycles: [current, next].flatMap((number) => (number === null ? [] : [{ value: number, label: `${t('projects.fields.cycle')} ${number}` }])),
    priorities: priorities.map((value) => ({ value, label: t(marks.priority[value].word) })),
  }
})

const { form, busy, error, errors, clear } = useSubmit(async () => {
  const { title, text, team, project, assignee, estimate, cycle, priority, status } = draft
  await createIssue({
    title: title.trim(), team, priority, project, assignee, estimate: estimate ?? 1,
    ...(text.trim() === '' ? {} : { text: text.trim() }), ...(cycle === null ? {} : { cycle, ...(status === undefined ? {} : { status }) }),
  }, { onFailure: 'throw' })
  Object.assign(draft, { title: '', text: '' })
  filled = JSON.stringify(draft)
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
        <Field :label="t('projects.fields.project')"><Select v-model="draft.project" name="project" :options="options.projects" :none="t('projects.fields.noProject')" /></Field>
        <Field :label="t('projects.fields.person')"><Select v-model="draft.assignee" name="assignee" :options="options.people" :none="t('projects.fields.nobody')" /></Field>
        <Field :label="t('projects.fields.cycle')"><Select v-model="draft.cycle" name="cycle" :options="options.cycles" :none="t('projects.fields.noCycle')" /></Field>
        <Field :label="t('projects.fields.days')" :error="errors.estimate"><NumberField v-model="draft.estimate" name="estimate" :min="0.5" :max="20" :step="0.5" block required /></Field>
        <Field :label="t('projects.fields.priority')"><Select v-model="draft.priority" name="priority" :options="options.priorities" /></Field>
      </div>
      <Banner v-if="failed || counts.error.value" variant="warning">{{ t('projects.newIssue.unread') }}<template #action><Button size="sm" @click="again">{{ t('ui.retry') }}</Button></template></Banner>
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
