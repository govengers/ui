<script setup lang="ts">
// AgentSteps: the steps of an agent message (D110), closed under one line: the running step while
// the agent works, else how many there were. It opens by itself when a step fails, unless the user
// has already opened or closed it.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../Icon/Icon.vue'
import type { IconName } from '../../Icon/icons'
import { failedSteps, runningStep, type AgentStep, type StepStatus } from './steps'

const props = defineProps<{
  steps: AgentStep[]
  /** What a plan is for, in front of the count. */
  goal?: string | undefined
}>()

const { t } = useI18n()
const icons: Record<StepStatus, IconName> = { waiting: 'clock', running: 'loader-circle', done: 'check', failed: 'circle-exclamation-point', declined: 'x' }
const running = computed(() => runningStep(props.steps))
const failures = computed(() => failedSteps(props.steps))
const count = computed(() => t('ui.agentSteps', { n: props.steps.length }, props.steps.length))

const open = ref(false)
// The press, not the toggle event: that one also fires when the script opens the list.
let touched = false
function onPress() {
  touched = true
}
watch(failures, (now, before) => {
  if (now > before && !touched) open.value = true
})
</script>

<template>
  <details class="ui-agent-steps" :open="open" @toggle="open = ($event.target as HTMLDetailsElement).open">
    <summary class="ui-agent-steps__summary" @click="onPress">
      <template v-if="running"><Icon name="loader-circle" class="ui-agent-steps__spinner" />{{ running.label }}</template>
      <span v-else>{{ goal ? `${goal}, ${count}` : count }}<span v-if="failures > 0" class="ui-agent-steps__failed">, {{ t('ui.agentStepsFailed', { n: failures }) }}</span></span>
      <Icon name="chevron-right" class="ui-agent-steps__chevron" />
    </summary>
    <!-- role: Safari drops the list semantics of a list without markers. -->
    <ol class="ui-agent-steps__list" role="list">
      <li v-for="step in steps" :key="step.id" class="ui-agent-steps__step" :data-state="step.status" :aria-current="step.status === 'running' ? 'step' : undefined">
        <Icon :name="icons[step.status]" :class="{ 'ui-agent-steps__spinner': step.status === 'running' }" />
        <span class="ui-agent-steps__label">
          <span class="ui-visually-hidden">{{ t(`ui.${step.status}`) }}: </span>{{ step.label }}
          <span v-if="step.detail" class="ui-agent-steps__detail">{{ step.detail }}</span>
        </span>
      </li>
    </ol>
  </details>
</template>

<style scoped>
.ui-agent-steps { font-size: var(--ui-text-sm); color: var(--ui-ink-2); overflow-wrap: anywhere; }
.ui-agent-steps__summary { display: flex; align-items: center; gap: var(--ui-space-2); width: fit-content; max-width: 100%; border-radius: var(--ui-radius-sm); color: var(--ui-muted); cursor: pointer; list-style: none; }
.ui-agent-steps__summary::-webkit-details-marker { display: none; }
.ui-agent-steps[open] > .ui-agent-steps__summary > .ui-agent-steps__chevron { transform: rotate(90deg); }
.ui-agent-steps__failed { color: var(--ui-danger); }
.ui-agent-steps__list { display: flex; flex-direction: column; gap: var(--ui-space-2); margin: var(--ui-space-2) 0; padding: 0; padding-inline-start: var(--ui-space-3); border-inline-start: var(--ui-border-width) solid var(--ui-divider); list-style: none; }
.ui-agent-steps__step { position: relative; display: flex; gap: var(--ui-space-2); color: var(--ui-ink-2); }
.ui-agent-steps__step > .ui-icon { margin-block-start: calc((1lh - var(--ui-icon-md, 1.25rem)) / 2); color: var(--ui-muted); }
.ui-agent-steps__step[data-state="failed"] > .ui-icon { color: var(--ui-danger); }
.ui-agent-steps__label { min-width: 0; }
.ui-agent-steps__detail { display: block; color: var(--ui-muted); }
@media (hover: hover) {
  .ui-agent-steps__summary:hover { color: var(--ui-ink); }
}
@media (pointer: coarse) {
  .ui-agent-steps__summary { min-height: var(--ui-touch-min); }
}
@media (prefers-reduced-motion: no-preference) {
  .ui-agent-steps__spinner { animation: ui-agent-steps-spin 0.8s linear infinite; }
}
@keyframes ui-agent-steps-spin { to { transform: rotate(360deg); } }
</style>
