<script setup lang="ts">
// One phase beside the plan: its dates, tried out before they are saved, what it starts after and what
// waits for it. On a phone this is where a phase is moved, so the consequence stands under the dates.
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import DateField from '../../../../../ui/DateField/DateField.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Menu from '../../../../../ui/Menu/Menu.vue'
import PaneFoot from '../../../../../ui/Panes/PaneFoot.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import { goOnAt } from '../../../../../ui/focus'
import { useSubmit } from '../../../../../ui/submit'
import { to } from '../areas'
import { useCommands } from '../commands'
import { addDays, countWorkdays, endAfter, isWorkday, type Day } from '../days'
import { useDirectory } from '../directory'
import Mark from '../Mark.vue'
import type { Phase } from '../model'
import { conflictsIn, stateOf } from '../rules/push'
import { useWords } from '../words'
import PhaseLinks from './PhaseLinks.vue'
import { usePlan } from './plan'

const props = defineProps<{ phase: Phase }>()
const emit = defineEmits<{ open: [id: string]; rename: []; rebook: [] }>()
const { t } = useI18n()
const words = useWords()
const { projectOf, firstNameOf } = useDirectory()
const plan = usePlan()
const { movePhase, finishPhase, deletePhase } = useCommands()

const state = computed(() => stateOf(props.phase, words.today.value))
/** What it starts after and ends too late for it: the worst of them. */
const clash = computed(() => {
  const worst = conflictsIn(plan.steps.value).filter(({ phase }) => phase === props.phase.id).sort((left, right) => right.days - left.days)[0]
  return worst && t('projects.phase.clash', { phase: plan.nameOf(worst.after), days: worked(worst.days) })
})
const worked = (days: number): string => t('projects.request.slackDays', { n: days }, days)
const about = computed(() => {
  const { start, end, done } = { ...props.phase, ...tried.value }
  const left = countWorkdays(words.today.value, end)
  return !done && start <= words.today.value && left > 0 ? t('projects.timeline.left', { days: worked(left) }) : worked(countWorkdays(start, end))
})
const asked = computed(() => plan.read.value?.asked.find(({ phase }) => phase === props.phase.id))

// ---- Other dates, tried out first ----

const begun = computed(() => state.value === 'running')
const moves = computed(() => !props.phase.done && props.phase.fixed === undefined)
const start = ref<Day | null>(props.phase.start)
const end = ref<Day | null>(props.phase.end)
/** The saved dates changed while others were tried here: what somebody has put in is not taken from them, and they are told. */
const meanwhile = ref(false)
function back(): void {
  start.value = props.phase.start
  end.value = props.phase.end
  meanwhile.value = false
}
watch(() => [props.phase.start, props.phase.end] as const, ([first, last], [wasFirst, wasLast]) => {
  if (start.value === wasFirst && end.value === wasLast) return back()
  if (begun.value) start.value = first
  meanwhile.value = start.value !== first || end.value !== last
})
const tried = computed(() => (start.value !== null && end.value !== null && start.value <= end.value && (start.value !== props.phase.start || end.value !== props.phase.end) ? { id: props.phase.id, start: start.value, end: end.value } : undefined))
const follows = computed(() => (tried.value ? plan.follow(tried.value) : undefined))
watch(follows, (now) => { plan.tried.value = now?.dates ?? [] })
onBeforeUnmount(() => { plan.tried.value = [] })

/** The first day takes the last one along: a phase keeps its length until somebody changes its end. */
function begin(day: Day | null): void {
  if (day !== null && start.value !== null && end.value !== null) end.value = endAfter(day, countWorkdays(start.value, end.value))
  start.value = day
}
function shift(days: 7 | -7): void {
  if (start.value === null || end.value === null) return back()
  if (!begun.value) start.value = addDays(start.value, days)
  end.value = addDays(end.value, days)
}
/** What runs ends today at the earliest. */
const earliest = computed(() => begun.value && end.value !== null && addDays(end.value, -7) < words.today.value)
const weekend = (day: Day): string | undefined => (isWorkday(day) ? undefined : t('projects.phase.weekend'))
const weeks = useTemplateRef<HTMLElement>('weeks')
/** The Button that was pressed goes away with the answer; the ones before it stay. */
async function goOn(): Promise<void> {
  await nextTick()
  goOnAt(weeks.value)
}
const { submit, busy, error, clear } = useSubmit(async () => {
  if (tried.value) await movePhase(props.phase, { start: tried.value.start, end: tried.value.end }, { onFailure: 'throw' })
  await goOn()
})
watch([start, end], () => clear())
function putBack(): void {
  back()
  void goOn()
}

const actions = computed(() => [
  { label: t('projects.phase.rename'), icon: 'pencil' as const, action: 'updatePhase', run: () => emit('rename') },
  ...(props.phase.done ? [{ label: t('projects.phase.open'), icon: 'undo-2' as const, action: 'updatePhase', run: () => void finishPhase(props.phase, false) }] : []),
  // A slot somebody outside has kept for us does not go with a press here.
  ...(props.phase.fixed && !props.phase.done ? [] : [{ label: '-' }, { label: t('projects.phase.delete'), icon: 'trash' as const, danger: true, action: 'deletePhase', run: () => void deletePhase(props.phase) }]),
])
</script>

<template>
  <PaneHead :title="phase.name" :subtitle="projectOf(phase.project)">
    <template #actions><Menu :items="actions" :label="t('projects.phase.actions', { phase: phase.name })" /></template>
  </PaneHead>
  <div class="phase">
    <p class="state"><Mark kind="phase" :value="state" /><span>{{ about }}</span></p>
    <p v-if="clash && !tried" class="clash">{{ clash }}</p>

    <div v-if="asked" class="asked">
      <p>{{ t('projects.timeline.asks', { name: firstNameOf(asked.by), dates: words.span(asked.start, asked.end) }) }}</p>
      <Button size="sm" :to="to('today', { query: { item: `dates:${asked.id}` } })">{{ t('projects.phase.answer') }}</Button>
    </div>

    <section v-if="moves" class="dates" :aria-label="t('projects.phase.dates')">
      <div class="days">
        <Field :label="t('projects.phase.start')"><DateField :model-value="start" name="start" :blocked="weekend" :readonly="begun" @update:model-value="begin" /></Field>
        <Field :label="t('projects.phase.end')" :error="start !== null && end !== null && end < start ? t('projects.phase.backwards') : undefined"><DateField v-model="end" name="end" :min="begun ? words.today.value : start ?? undefined" :blocked="weekend" /></Field>
      </div>
      <div ref="weeks" class="weeks">
        <Button size="sm" data-action="earlier" :disabled="earliest" :reason="t('projects.phase.earliest')" @click="shift(-7)"><template #icon><Icon name="arrow-left" /></template>{{ t('projects.phase.earlier') }}</Button>
        <Button size="sm" data-action="later" @click="shift(7)"><template #icon><Icon name="arrow-right" /></template>{{ t('projects.phase.later') }}</Button>
      </div>
      <div class="follows" aria-live="polite">
        <template v-if="follows">
          <p>{{ follows.moves }}</p>
          <p v-if="follows.margin" class="margin" :data-short="follows.short || undefined">{{ follows.margin }}</p>
        </template>
        <p v-else-if="begun" class="quiet">{{ t('projects.phase.begun') }}</p>
        <p v-if="tried && meanwhile" class="quiet">{{ t('projects.phase.meanwhile', { dates: words.span(phase.start, phase.end) }) }}</p>
      </div>
      <p v-if="error" role="alert" class="error">{{ error }}</p>
      <div v-if="tried" class="answer">
        <Button variant="primary" data-action="movePhase" :loading="busy" @click="submit">{{ t('projects.phase.move') }}</Button>
        <Button variant="ghost" :disabled="busy" @click="putBack">{{ t('projects.phase.back') }}</Button>
      </div>
    </section>
    <section v-else class="stands">
      <p>{{ words.span(phase.start, phase.end) }}</p>
      <template v-if="phase.fixed && !phase.done">
        <p class="quiet">{{ plan.saysBooked(phase.fixed) }}</p>
        <Button v-if="phase.fixed.next" data-action="movePhase" @click="$emit('rebook')">{{ t('projects.phase.rebook', { phase: phase.name, day: plan.long(phase.fixed.next) }) }}</Button>
      </template>
    </section>

    <PhaseLinks :phase="phase" @open="$emit('open', $event)" />
  </div>
  <PaneFoot v-if="begun"><Button data-action="updatePhase" @click="finishPhase(phase)"><template #icon><Icon name="check" /></template>{{ t('projects.phase.done') }}</Button></PaneFoot>
</template>

<style scoped>
.phase { display: grid; gap: var(--ui-space-6); font-size: var(--ui-text-sm); }
.state { display: flex; flex-wrap: wrap; gap: var(--ui-space-1) var(--ui-space-3); color: var(--ui-ink-2); }
.asked { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-3); padding: var(--ui-space-3) var(--ui-space-4); border-radius: var(--ui-radius-control); background: var(--ui-surface-2); }
.dates { display: grid; gap: var(--ui-space-3); }
.days { display: grid; grid-template-columns: repeat(auto-fit, minmax(8.5rem, 1fr)); gap: var(--ui-space-3); }
.weeks, .answer { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
/* The sentence has its place before it is there: the Buttons over it do not move under the finger. */
.follows { min-height: calc(2lh + var(--ui-space-1)); display: grid; align-content: start; gap: var(--ui-space-1); line-height: var(--ui-leading); }
.margin { font-weight: var(--ui-weight-semibold); }
/* What is left stands over the plan already, where that can be seen: here it is for who listens. */
.ui-panes:not([data-room="narrow"]) .margin { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); }
.margin[data-short], .clash, .error { color: var(--ui-danger); }
.stands { display: grid; justify-items: start; gap: var(--ui-space-2); }
.stands > :first-child { font-size: var(--ui-text-md); font-weight: var(--ui-weight-medium); }
.quiet { color: var(--ui-muted); }
</style>
