<script setup lang="ts">
// AgentPlan: what an answer offers to do on the page: its steps, "Show me" and "Do it"; while it runs
// where it stands and how to stop it, and afterwards how it ended and how to go on.
import { computed, onBeforeUpdate, onUpdated, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import type { DrivePlan } from '../../agent/types'
import AgentRunning from './AgentRunning.vue'
import AgentSteps from './AgentSteps.vue'
import { stopsOf } from '../Tour/tour'
import { placeOf, planSteps, runningStep, type PlanRun } from './steps'

const props = defineProps<{
  plan: DrivePlan
  /** How far it got, once it was started. */
  run?: PlanRun | undefined
}>()
const emit = defineEmits<{ start: [way: PlanRun['way']]; stop: []; resume: [] }>()

const { t } = useI18n()
/** Being led through it leaves nothing to say afterwards. */
const run = computed(() => (props.run?.way === 'show' && props.run.state !== 'running' ? undefined : props.run))
/** Led through it, one goes only where something is shown: the way to the page is no step then. */
const plan = computed<DrivePlan>(() => (run.value?.way === 'show' ? { ...props.plan, steps: props.plan.steps.filter(({ kind }) => kind !== 'navigate') } : props.plan))
const steps = computed(() => planSteps(plan.value, run.value?.way === 'do' ? run.value : undefined))
/** A plan that only goes to a page has nothing to be shown on it. */
const shows = computed(() => stopsOf(props.plan).length > 0)
const place = computed(() => placeOf(props.plan, run.value?.index ?? 0))
const doing = computed(() => {
  if (run.value?.way === 'show') return t('ui.agentShowing')
  if (run.value?.asks) return t('ui.agentWaits', place.value)
  const step = runningStep(steps.value)?.label
  return [t('ui.stepOf', place.value), step].filter(Boolean).join(': ')
})
/** Which one it was, not only its number. */
const broke = computed(() => [t('ui.agentPlanFailed', place.value), steps.value.find(({ status }) => status === 'failed')?.label].filter(Boolean).join(': '))
const count = computed(() => t('ui.agentSteps', { n: place.value.total }, place.value.total))

/** "Do it" goes and "Take over" stands in its place: the keys stay with it. */
const acts = ref<HTMLElement | null>(null)
let held = false
onBeforeUpdate(() => { held ||= acts.value?.contains(document.activeElement) === true }) // the first step comes with a second update
onUpdated(() => {
  if (held && document.activeElement === document.body) acts.value?.querySelector('button')?.focus({ preventScroll: true })
  held = false
})
</script>

<template>
  <div class="ui-agent-plan" role="group" :aria-label="plan.goal">
    <AgentSteps v-if="steps.length > 0" :steps="steps" :goal="plan.goal" />
    <p v-else class="ui-agent-plan__goal">{{ plan.goal }}</p>
    <div ref="acts" class="ui-agent-plan__row">
      <template v-if="!run">
        <Button v-if="shows" size="sm" @click="emit('start', 'show')"><template #icon><Icon name="mouse-pointer" /></template>{{ t('ui.showMe') }}</Button>
        <Button size="sm" @click="emit('start', 'do')"><template #icon><Icon name="play" /></template>{{ t('ui.doIt') }}</Button>
      </template>
      <template v-else-if="run.state === 'running'">
        <AgentRunning class="ui-agent-plan__state" :text="doing" :waits="run.asks" />
        <Button size="sm" @click="emit('stop')"><template #icon><Icon name="hand" /></template>{{ run.way === 'do' && !run.asks ? t('ui.takeOver') : t('ui.stop') }}</Button>
      </template>
      <template v-else>
        <p class="ui-agent-plan__state" :data-state="run.state">
          <Icon :name="run.state === 'done' ? 'check' : run.state === 'failed' ? 'circle-exclamation-point' : 'pause'" size="sm" />
          <span>{{ run.state === 'done' ? `${t('ui.done')}, ${count}` : run.state === 'failed' ? broke : t('ui.planStopped', place) }} <span v-if="run.why" class="ui-agent-plan__why">{{ run.why }}</span></span>
        </p>
        <Button v-if="run.state !== 'done'" size="sm" variant="primary" @click="emit('resume')">{{ run.state === 'failed' ? t('ui.retry') : t('ui.continue') }}</Button>
        <Button v-if="run.state !== 'done'" size="sm" variant="ghost" @click="emit('start', 'do')">{{ t('ui.tourAgain') }}</Button>
      </template>
    </div>
  </div>
</template>

<style scoped>
.ui-agent-plan { display: flex; flex-direction: column; gap: var(--ui-space-2); font-size: var(--ui-text-sm); }
.ui-agent-plan__goal { color: var(--ui-muted); }
.ui-agent-plan__row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2); }
.ui-agent-plan__state { flex: 1 1 10rem; display: flex; align-items: baseline; gap: var(--ui-space-2); min-width: 0; }
.ui-agent-plan__state:is([data-state="stopped"], [data-state="failed"]) { flex-basis: 100%; }
.ui-agent-plan__state > .ui-icon { align-self: flex-start; margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); }
.ui-agent-plan__why { display: block; color: var(--ui-muted); }
.ui-agent-plan__state[data-state="done"] > .ui-icon { color: var(--ui-success-ink); }
.ui-agent-plan__state[data-state="failed"] > .ui-icon { color: var(--ui-danger); }
</style>
