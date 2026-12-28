<script setup lang="ts">
// AgentSteps: the steps of an agent message (D110) behind one line: what the agent does now, then how
// long it took and how many steps there were. It opens by itself when a step fails, unless the
// person has opened or closed it before.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Disclosure from '../../Disclosure/Disclosure.vue'
import Icon from '../../Icon/Icon.vue'
import type { IconName } from '../../Icon/icons'
import { formatSpan } from '../../format'
import AgentRunning from './AgentRunning.vue'
import { failedSteps, runningStep, sentenceOf, type AgentStep, type StepStatus } from './steps'

const props = defineProps<{
  steps: readonly AgentStep[]
  /** What a plan is for: the line says that, whatever runs. Where it stands and how it went is said below it. */
  goal?: string | undefined
  startedAt?: string | undefined
  endedAt?: string | undefined
}>()

const { t } = useI18n()
const words: Record<StepStatus, string> = { waiting: 'ui.waiting', running: 'ui.running', done: 'ui.done', failed: 'ui.failed', declined: 'ui.declined' }
const icons: Record<StepStatus, IconName> = { waiting: 'circle-dashed', running: 'loader-circle', done: 'check', failed: 'circle-exclamation-point', declined: 'x' }
const running = computed(() => runningStep(props.steps))
const failures = computed(() => failedSteps(props.steps))
const took = computed(() => (props.startedAt && props.endedAt ? Math.max(1, Math.round((Date.parse(props.endedAt) - Date.parse(props.startedAt)) / 1000)) : undefined))
const line = computed(() => [props.goal ?? (took.value === undefined ? undefined : t('ui.agentWorked', { time: formatSpan(took.value) })), t('ui.agentSteps', { n: props.steps.length }, props.steps.length)].filter(Boolean).join(', '))

const open = ref(false)
let touched = false
function turn(to: boolean): void {
  touched = true
  open.value = to
}
watch(failures, (now, before) => {
  if (now > before && !touched) open.value = true
})
</script>

<template>
  <Disclosure quiet class="ui-agent-steps" :open="open" @update:open="turn">
    <template #label>
      <AgentRunning v-if="running && !goal" :text="sentenceOf(running)" :since="startedAt" />
      <template v-else>{{ line }}<span v-if="failures > 0 && !goal" class="ui-agent-steps__failed">, {{ t('ui.agentStepsFailed', { n: failures }) }}</span></template>
    </template>
    <!-- role: Safari drops the list semantics of a list without markers. -->
    <ol class="ui-agent-steps__list" role="list">
      <li v-for="step in steps" :key="step.id" class="ui-agent-steps__step" :data-state="step.status" :aria-current="step.status === 'running' ? 'step' : undefined">
        <Icon :name="icons[step.status]" size="sm" :busy="step.status === 'running'" />
        <span class="ui-agent-steps__label">
          <span class="ui-visually-hidden">{{ t(words[step.status]) }}: </span>{{ sentenceOf(step) }}
          <span v-if="step.detail" class="ui-agent-steps__detail">{{ step.detail }}</span>
        </span>
      </li>
    </ol>
  </Disclosure>
</template>

<style scoped>
.ui-agent-steps { font-size: var(--ui-text-sm); }
/* The line is an aside to the answer. */
.ui-agent-steps :deep(.ui-disclosure__label) { font-weight: var(--ui-weight-normal); color: var(--ui-muted); }
.ui-agent-steps__failed { color: var(--ui-danger); }
.ui-agent-steps__list { display: flex; flex-direction: column; gap: var(--ui-space-2); margin: 0; padding: 0; list-style: none; }
.ui-agent-steps__step { display: flex; gap: var(--ui-space-2); color: var(--ui-ink-2); overflow-wrap: break-word; }
.ui-agent-steps__step > .ui-icon { margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); color: var(--ui-muted); }
.ui-agent-steps__step[data-state="failed"] > .ui-icon { color: var(--ui-danger); }
.ui-agent-steps__step[data-state="waiting"] { color: var(--ui-muted); }
.ui-agent-steps__label { min-width: 0; }
.ui-agent-steps__detail { display: block; color: var(--ui-muted); }
</style>
