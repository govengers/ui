<script setup lang="ts">
// Who takes a report, and when: filled in already, so that accepting it is one press. The names say who has
// room in the week it would begin. The same on Today, beside the list and on the page of the report, with
// what was changed about it (talk.ts).
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import Field from '../../../../../ui/Field/Field.vue'
import NumberField from '../../../../../ui/NumberField/NumberField.vue'
import Select from '../../../../../ui/Select/Select.vue'
import { marks } from '../marks'
import { priorities, type Priority } from '../model'
import type { Acceptance, IssueRecord } from '../server/reads'
import { useWords } from '../words'
import { live } from '../world'
import { useLevel } from './level'
import { useTalk } from '../issue/talk'
import { isEstimate } from '../rules/issues'

const props = defineProps<{ record: IssueRecord }>()
const talk = useTalk()
const begun = computed(() => talk.of(props.record.issue.id))
/** What it is accepted with. Every report begins with what the server suggests, and keeps what was changed about it. */
const given = computed(() => begun.value.given)
watch(begun, (now) => { now.given ??= props.record.plan ? { ...props.record.plan } : undefined }, { immediate: true })
const set = (part: Partial<Acceptance>): void => { begun.value.given = { ...given.value!, ...part } }

// The days are typed: they are looked at before the report is accepted, by a press and by the key alike.
const root = useTemplateRef<HTMLElement>('root')
const refused = ref(false)
watch(() => given.value?.estimate, () => { refused.value = false })
function check(): boolean {
  const days = root.value?.querySelector<HTMLInputElement>('input[name="estimate"]')
  refused.value = days?.validity.valid === false || !isEstimate(given.value?.estimate ?? 0)
  if (refused.value) days?.focus()
  return !refused.value
}
let end: (() => void) | undefined
watch(() => props.record.issue.id, (id) => { end?.(); end = talk.plan(id, check) }, { immediate: true })
onBeforeUnmount(() => end?.())

const { t } = useI18n()
const level = useLevel()
const words = useWords()
const load = useLive(live.workload, () => ({ team: props.record.issue.team }))
const room = useLive(live.room)

/** 0 is the backlog: a list has no value for none. */
const cycles = computed(() => [
  ...(room.data.value?.cycles ?? []).map(({ number, start, end }) => ({ value: number, label: `${number}, ${words.span(start, end)}` })),
  { value: 0, label: t('projects.fields.noCycle') },
])
/** Its first week that is not over: that is where it would be planned. */
const people = computed(() => {
  const first = (load.data.value?.weeks ?? []).findIndex(({ cycle }) => cycle === given.value?.cycle)
  return (load.data.value?.rows ?? []).map(({ person, cells }) => {
    const cell = cells[first]
    const left = cell === undefined ? undefined : cell.free - cell.days
    return { value: person.id, label: left === undefined ? person.name : t(cell!.free === 0 ? 'projects.request.away' : left > 0 ? 'projects.request.free' : 'projects.request.full', { name: person.name, days: words.days(Math.max(0, left)) }) }
  })
})
</script>

<template>
  <section v-if="given" ref="root" class="accept">
    <component :is="`h${level}`" class="heading">{{ t('projects.request.plan') }}</component>
    <!-- What is on its way is what stood here: until the answer it cannot be changed any more. -->
    <fieldset class="fields" :disabled="begun.sending !== undefined">
      <Field :label="t('projects.fields.person')"><Select :model-value="given.assignee" name="assignee" :options="people" @update:model-value="set({ assignee: String($event) })" /></Field>
      <Field :label="t('projects.fields.cycle')"><Select :model-value="given.cycle ?? 0" name="cycle" :options="cycles" @update:model-value="set({ cycle: Number($event) || null })" /></Field>
      <Field :label="t('projects.fields.days')" :error="refused ? t('projects.choose.daysWrong') : undefined"><NumberField :model-value="given.estimate" name="estimate" :min="0.5" :max="20" :step="0.5" block required @update:model-value="set({ estimate: $event })" /></Field>
      <Field :label="t('projects.fields.priority')"><Select :model-value="given.priority" name="priority" :options="priorities.map((value) => ({ value, label: t(marks.priority[value].word) }))" @update:model-value="set({ priority: $event as Priority })" /></Field>
    </fieldset>
  </section>
</template>

<style scoped>
.accept { container: accept / inline-size; display: grid; gap: var(--ui-space-3); }
.heading { font-size: var(--ui-text-md); }
/* Nothing is cut: a name with its room and a cycle with its days need what they have here. */
.fields { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: var(--ui-space-4); min-width: 0; margin: 0; padding: 0; border: 0; }
.fields > :nth-child(-n + 2) { grid-column: 1 / -1; }
@container accept (min-width: 28rem) { .fields { grid-template-columns: minmax(0, 1.45fr) 6.5rem minmax(0, 1fr); } .fields > :nth-child(2) { grid-column: auto; } }
@container accept (min-width: 44rem) { .fields { grid-template-columns: minmax(0, 1fr) 11.5rem 6.5rem 8.5rem; } .fields > :first-child { grid-column: auto; } }
</style>
