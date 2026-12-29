<script setup lang="ts">
// One field of one issue, or of several at once, changed where it stands: the same in a cell of the
// list, on the page of an issue, in the bar over ticked rows and at a card of the board. The rows of
// its list come from choices.ts, the change goes through commands.ts with its way back.
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import DateField from '../../../../../ui/DateField/DateField.vue'
import OptionFace from '../../../../../ui/OptionList/OptionFace.vue'
import Meter from '../../../../../ui/Meter/Meter.vue'
import ValuePicker from '../../../../../ui/ValuePicker/ValuePicker.vue'
import type { Keys } from '../../../../../ui/shortcuts'
import { formatNumber } from '../../../../../ui/format'
import { useCommands, type IssuePatch } from '../commands'
import type { Issue } from '../model'
import { useDirectory } from '../directory'
import { useWords } from '../words'
import { lockedBy } from '../rules/issues'
import { letters, useChoices, type LetterField, type PlanField } from './choices'

defineOptions({ inheritAttrs: false })
const props = defineProps<{
  field: PlanField
  issues: readonly Issue[]
  /** In a table: "Status of FW-214", so that no two have the same name. */
  named?: boolean | undefined
  /** How much of a person has room: the face alone, or the first name beside it; without it the whole name. */
  short?: 'face' | 'first' | undefined
  /** What stands on it instead of the value: a verb in a bar. */
  verb?: string | undefined
  /** Nothing around it says which field it is: the value does, "Due tomorrow". */
  alone?: boolean | undefined
  /** Where a column says what it is: days as a figure, a dash for no value. */
  quiet?: boolean | undefined
  /** To be read only: the row of a phone leads to the issue, and ticks change it. */
  plain?: boolean | undefined
  /** Its letter opens it from anywhere on the page. */
  keyed?: boolean | undefined
}>()
const emit = defineEmits<{ close: []; changed: [field: PlanField] }>()
const { t, locale } = useI18n()
const { optionsOf, noneOf, cycle, made } = useChoices()
const { updateIssue, bulkUpdateIssues } = useCommands()
const words = useWords()
const { firstNameOf } = useDirectory()

type Value = string | number | null
const one = computed(() => (props.issues.length === 1 ? props.issues[0] : undefined))
const several = computed(() => props.field === 'labels')
/** It cannot be set for any of them: then it is only said. */
const locked = computed(() => props.issues.length > 0 && props.issues.every((issue) => lockedBy(props.field, issue) !== undefined))
const valueOf = (issue: Issue): Value | string[] => issue[props.field]

/** What was chosen stands there at once; after a refusal the old value is back and a toast says why. */
const chosen = ref<Value | string[]>()
watch(() => props.issues.map((issue) => JSON.stringify(valueOf(issue))).join(), () => { chosen.value = undefined })
const differs = computed(() => new Set(props.issues.map((issue) => JSON.stringify(valueOf(issue)))).size > 1)
const shared = computed(() => (differs.value ? several.value ? [] : null : props.issues[0] === undefined ? null : valueOf(props.issues[0])))
const value = computed(() => (chosen.value === undefined ? shared.value : chosen.value))
async function set(next: Value | string[]): Promise<void> {
  chosen.value = next
  const patch: IssuePatch = { [props.field]: next }
  const done = one.value ? await updateIssue(one.value, patch) : await bulkUpdateIssues(props.issues.map(({ id }) => id), patch)
  if (done === undefined) chosen.value = undefined
  else emit('changed', props.field)
}

const label = computed(() => {
  const name = t(`projects.fields.${{ status: 'status', assignee: 'person', reviewer: 'reviewer', priority: 'priority', estimate: 'days', due: 'due', cycle: 'cycle', project: 'project', labels: 'labels' }[props.field]}`)
  return props.named && one.value ? t('projects.choose.of', { field: name, id: one.value.id }) : name
})
/** The day and the reviewer say nothing by themselves about what they are, under a head Days "3" says enough. */
const says = computed(() => {
  if (props.quiet && props.field === 'estimate' && typeof value.value === 'number') return formatNumber(value.value, locale.value)
  if (!props.alone || typeof value.value !== 'string') return undefined
  return props.field === 'due' ? t('projects.choose.dueOn', { day: words.day(value.value) }) : props.field === 'reviewer' ? t('projects.choose.reviewBy', { name: firstNameOf(value.value) }) : undefined
})
const letter = computed((): Keys | undefined => (props.field in letters ? letters[props.field as LetterField] : undefined))
const options = computed(() => optionsOf(props.field, props.issues))
/** What is chosen, as its options. */
const now = computed(() => options.value.filter((option) => (Array.isArray(value.value) ? value.value.includes(String(option.value)) : option.value === value.value)))
const create = computed(() => (props.field === 'estimate' || props.field === 'labels' ? (text: string) => {
  const option = made(props.field, text)
  if (option === undefined) throw new Error(t('projects.choose.daysWrong'))
  return option
} : undefined))

/** The days these issues would bring along into a cycle they are not in yet. */
const brings = (number: number): number => props.issues.reduce((sum, issue) => sum + (issue.cycle === number ? 0 : issue.estimate ?? 0), 0)

const picker = useTemplateRef<{ open: () => void; close: () => void; focus: () => void }>('picker')
function setDay(day: string | null): void {
  picker.value?.close()
  if (day !== null) void set(day)
}
defineExpose({ open: () => picker.value?.open() })
</script>

<template>
  <span v-if="plain" v-bind="$attrs" class="plain"><OptionFace v-if="now[0] && !says" :option="now[0]" />{{ says ?? (now.map((option) => option.label).join(', ') || (quiet ? '–' : noneOf(field))) }}</span>
  <ValuePicker v-else ref="picker" v-bind="$attrs" :readonly="locked" :model-value="value" :label="label" :options="options" :mixed="differs && !several && chosen === undefined" :none="several ? undefined : noneOf(field)" :placeholder="verb ?? (quiet ? '–' : noneOf(field)) ?? label" :create="create" :name="field"
    :shortcut="keyed ? letter : undefined" :outline="verb !== undefined" :aria-label="verb" :data-action="one ? 'updateIssue' : 'bulkUpdateIssues'" @update:model-value="(next) => set(next as Value | string[])" @close="emit('close')">
    <template v-if="verb !== undefined || short || says" #value>
      <span v-if="verb !== undefined" class="verb">{{ verb }}</span>
      <template v-else-if="says">{{ says }}</template>
      <template v-else-if="now[0]"><OptionFace :option="now[0]" /><span v-if="short === 'first'" class="first" aria-hidden="true">{{ firstNameOf(String(now[0].value)) }}</span><span class="ui-visually-hidden">{{ now[0].label }}</span></template>
    </template>
    <template v-if="field === 'cycle'" #option="{ option }">
      <span class="cycle">
        <span>{{ option.label }}</span>
        <Meter v-if="cycle(Number(option.value))" :label="t('projects.choose.planned', { cycle: option.label })" size="sm" :value="cycle(Number(option.value))!.days" :limit="cycle(Number(option.value))!.capacity" :preview="brings(Number(option.value)) === 0 ? undefined : cycle(Number(option.value))!.days + brings(Number(option.value))" :format="(days) => String(days)" show="bar" />
        <span v-if="cycle(Number(option.value))" class="fills">{{ t(brings(Number(option.value)) === 0 ? 'projects.choose.fill' : 'projects.choose.fillWith', { days: cycle(Number(option.value))!.days, all: words.days(cycle(Number(option.value))!.capacity), then: cycle(Number(option.value))!.days + brings(Number(option.value)) }, issues.length) }}</span>
      </span>
    </template>
    <template v-if="field === 'due'" #footer>
      <DateField :model-value="one?.due ?? null" name="due-date" size="sm" :aria-label="t('projects.choose.otherDay')" @update:model-value="setDay" />
    </template>
  </ValuePicker>
</template>

<style scoped>
/* As a ValuePicker has it. */
.plain { display: inline-flex; align-items: center; gap: var(--ui-space-2); }
/* As the Table cuts its own texts. */
.first { overflow: hidden; text-overflow: ellipsis; }
/* What is done, not a value that is missing. */
.verb { color: var(--ui-ink); }
.cycle { display: grid; gap: var(--ui-space-1); min-width: 13rem; padding-block: var(--ui-space-1); }
.fills { color: var(--ui-muted); font-size: var(--ui-text-xs); }
</style>
