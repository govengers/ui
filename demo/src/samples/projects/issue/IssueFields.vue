<script setup lang="ts">
// The plan of an issue, each value where it stands and changed there. What is chosen shows at once;
// a refusal says why and puts the old value back.
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import Select from '../../../../../ui/Select/Select.vue'
import { useShortcuts, type Keys } from '../../../../../ui/shortcuts'
import { useCommands, type IssuePatch } from '../commands'
import { useDirectory } from '../directory'
import { marks } from '../marks'
import { priorities, statuses, type Issue, type Priority, type Status } from '../model'
import { live } from '../world'

const props = defineProps<{ issue: Issue }>()
const { t } = useI18n()
const { teamOf, projects, nameOf } = useDirectory()
const { updateIssue } = useCommands()
const counts = useLive(live.issueCounts)

const chosen = ref<IssuePatch>({})
watch(() => props.issue, () => { chosen.value = {} })
const shown = computed(() => ({ ...props.issue, ...chosen.value }))
async function set(patch: IssuePatch): Promise<void> {
  chosen.value = patch
  if (await updateIssue(props.issue, patch) === undefined) chosen.value = {}
}

const none = '-' // a Select has no empty choice
const orNull = (value: string | number): string | null => (value === none ? null : String(value))
const cycles = computed(() => {
  const { current, next } = counts.data.value?.cycles ?? { current: null, next: null }
  return [...new Set([props.issue.cycle, current, next])].filter((number) => number !== null).sort((left, right) => left - right)
})
const selects = computed(() => [
  { name: 'status', label: t('projects.fields.status'), value: shown.value.status, set: (value: string | number) => set({ status: value as Status }),
    options: statuses.filter((status) => status !== 'triage' || props.issue.status === 'triage').map((value) => ({ value, label: t(marks.status[value].word) })) },
  { name: 'assignee', label: t('projects.fields.person'), value: shown.value.assignee ?? none, set: (value: string | number) => set({ assignee: orNull(value) }),
    options: [{ value: none, label: t('projects.fields.nobody') }, ...teamOf(props.issue.team).map(({ id, name }) => ({ value: id, label: name }))] },
  ...(props.issue.status === 'review' ? [{ name: 'reviewer', label: t('projects.fields.reviewer'), value: shown.value.reviewer ?? none, set: (value: string | number) => set({ reviewer: orNull(value) }),
    options: teamOf(props.issue.team).filter(({ id }) => id !== props.issue.assignee).map(({ id }) => ({ value: id, label: nameOf(id) })) }] : []),
  { name: 'priority', label: t('projects.fields.priority'), value: shown.value.priority, set: (value: string | number) => set({ priority: value as Priority }),
    options: priorities.map((value) => ({ value, label: t(marks.priority[value].word) })) },
  { name: 'cycle', label: t('projects.fields.cycle'), value: shown.value.cycle ?? none, set: (value: string | number) => set({ cycle: value === none ? null : Number(value) }),
    options: [{ value: none, label: t('projects.fields.noCycle') }, ...cycles.value.map((value) => ({ value, label: `${t('projects.fields.cycle')} ${value}` }))] },
  { name: 'project', label: t('projects.fields.project'), value: shown.value.project ?? none, set: (value: string | number) => set({ project: orNull(value) }),
    options: [{ value: none, label: t('projects.fields.noProject') }, ...projects.value.map(({ id, name }) => ({ value: id, label: name }))] },
])

const root = useTemplateRef<HTMLElement>('root')
/** The caret into a field; a list of choices opens at once. */
function reach(name: string): void {
  const field = root.value?.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${name}"]`)
  field?.focus()
  if (field instanceof HTMLSelectElement) field.showPicker?.()
}
const letters: readonly [Keys, 'status' | 'assignee' | 'priority' | 'estimate' | 'cycle', string][] = [['s', 'status', 'status'], ['a', 'assignee', 'person'], ['p', 'priority', 'priority'], ['e', 'estimate', 'days'], ['y', 'cycle', 'cycle']]
useShortcuts(() => t('projects.nav.issue'), () => letters.map(([keys, name, label]) => ({ keys, label: t(`projects.fields.${label}`), run: () => reach(name) })))

/** Typed values are sent when somebody leaves the field or presses Enter. */
function typed(event: Event, field: 'estimate' | 'due'): void {
  const { value, validity } = event.target as HTMLInputElement
  if (!validity.valid) return
  const next = value === '' ? null : field === 'estimate' ? Number(value) : value
  if (next !== props.issue[field]) void set({ [field]: next })
}
</script>

<template>
  <div ref="root" class="fields">
    <div v-for="field in selects" :key="field.name" class="row">
      <span aria-hidden="true">{{ field.label }}</span>
      <Field :label="field.label" hide-label><Select :model-value="field.value" :name="field.name" :options="field.options" data-action="updateIssue" @update:model-value="field.set" /></Field>
    </div>
    <div class="row">
      <span aria-hidden="true">{{ t('projects.fields.days') }}</span>
      <Field :label="t('projects.fields.days')" hide-label><Input :model-value="shown.estimate" name="estimate" type="number" min="0.5" max="20" step="0.5" data-action="updateIssue" @change="typed($event, 'estimate')" /></Field>
    </div>
    <div class="row">
      <span aria-hidden="true">{{ t('projects.fields.due') }}</span>
      <Field :label="t('projects.fields.due')" hide-label><Input :model-value="shown.due" name="due" type="date" data-action="updateIssue" @change="typed($event, 'due')" /></Field>
    </div>
  </div>
</template>

<style scoped>
.fields { display: grid; gap: var(--ui-space-1); }
.row { display: grid; grid-template-columns: 6rem minmax(0, 1fr); align-items: center; font-size: var(--ui-text-sm); }
.row > span { color: var(--ui-muted); }
/* They read as values and turn into fields under the pointer and the focus. */
@media (hover: hover) { .row:not(:hover, :focus-within) { --ui-border-strong: transparent; } }
</style>
