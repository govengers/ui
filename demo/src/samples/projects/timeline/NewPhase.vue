<script setup lang="ts">
// A new phase, or another name for one. It begins where the project ends today, after what is last there:
// usually only the name is typed.
import { computed, reactive, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import DateField from '../../../../../ui/DateField/DateField.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import Select from '../../../../../ui/Select/Select.vue'
import { useSubmit } from '../../../../../ui/submit'
import { useCommands } from '../commands'
import { addDays, countWorkdays, endAfter, fridayOf, isWorkday, mondayOf, nextWorkday, type Day } from '../days'
import { useDirectory } from '../directory'
import { useWords } from '../words'
import { usePlan } from './plan'

const isOpen = defineModel<boolean>({ default: false })
const props = defineProps<{ project?: string | undefined }>()
const emit = defineEmits<{ created: [id: string] }>()
const { t } = useI18n()
const words = useWords()
const { projects, projectOf } = useDirectory()
const { phases } = usePlan()
const { createPhase } = useCommands()

const draft = reactive({ project: '', name: '', start: null as Day | null, end: null as Day | null, after: null as string | null })
/** Two weeks from the Monday after what is last in the project, or from the next one. */
function place(project: string): void {
  const last = phases.value.filter((phase) => phase.project === project).sort((left, right) => left.end.localeCompare(right.end)).at(-1)
  const start = last && last.end >= words.today.value ? nextWorkday(last.end) : addDays(mondayOf(words.today.value), 7)
  Object.assign(draft, { project, start, end: addDays(fridayOf(mondayOf(start)), 7), after: last?.id ?? null })
}
watch(isOpen, (now) => {
  if (!now) return
  clear()
  draft.name = ''
  place(props.project ?? projects.value[0]?.id ?? '')
})
function follow(after: string | number | null): void {
  draft.after = after === null ? null : String(after)
  const end = phases.value.find(({ id }) => id === draft.after)?.end
  if (end !== undefined && draft.start !== null && draft.start <= end) begin(nextWorkday(end))
}
function begin(day: Day | null): void {
  if (day !== null && draft.start !== null && draft.end !== null && draft.end >= draft.start) draft.end = endAfter(day, countWorkdays(draft.start, draft.end))
  draft.start = day
}
const options = computed(() => ({
  projects: projects.value.map(({ id, name }) => ({ value: id, label: name })),
  phases: [...phases.value].sort((left, right) => Number(right.project === draft.project) - Number(left.project === draft.project)).map(({ id, name, project }) => ({ value: id, label: name, hint: projectOf(project) })),
}))
const weekend = (day: Day): string | undefined => (isWorkday(day) ? undefined : t('projects.phase.weekend'))
const backwards = computed(() => (draft.start !== null && draft.end !== null && draft.end < draft.start ? t('projects.phase.backwards') : undefined))

const { form, busy, error, errors, clear } = useSubmit(async () => {
  const { project, name, start, end, after } = draft
  if (start === null || end === null || end < start) throw Object.assign(new Error(backwards.value ?? t('projects.phase.dayMissing')))
  const made = await createPhase({ project, name: name.trim(), start, end, after: after === null ? [] : [after] }, { onFailure: 'throw' })
  isOpen.value = false
  if (made) emit('created', made.id)
})
</script>

<template>
  <Dialog v-model="isOpen" :title="t('projects.phase.newTitle')" :form="form" :busy="busy" :error="error">
    <div class="form">
      <Field :label="t('projects.phase.name')" :error="errors.name" required><Input v-model="draft.name" name="name" autofocus /></Field>
      <Field :label="t('projects.phase.project')"><Select :model-value="draft.project" name="project" :options="options.projects" @update:model-value="place(String($event))" /></Field>
      <Field :label="t('projects.phase.after')"><Select :model-value="draft.after" name="after" :options="options.phases" :none="t('projects.phase.nothing')" @update:model-value="follow" /></Field>
      <div class="days">
        <Field :label="t('projects.phase.start')" required><DateField :model-value="draft.start" name="start" :blocked="weekend" @update:model-value="begin" /></Field>
        <Field :label="t('projects.phase.end')" :error="backwards" required><DateField v-model="draft.end" name="end" :after="draft.start ?? undefined" :blocked="weekend" /></Field>
      </div>
    </div>
    <template #actions="{ close }">
      <Button @click="close">{{ t('projects.phase.cancel') }}</Button>
      <Button type="submit" variant="primary" data-action="createPhase" :loading="busy">{{ t('projects.phase.create') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.form { display: grid; gap: var(--ui-space-4); }
.days { display: grid; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); gap: var(--ui-space-4); }
</style>
