<script setup lang="ts" generic="Message extends ChatMessage">
// AgentDock: the agent's panel in the AppShell's dock slot (D25, D26). The thread is a live list
// read, sending is a call with the mode; an agent message that carries a plan gets "Show me"
// (guide: Spotlight, the user acts) and "Do it" (drive: AgentCursor acts visibly). Everything the
// dock renders carries data-agent-ui, so the cursor's "user input stops the plan" skips it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ListResponse, LiveTarget, MutationTarget, NoParameters } from '@/api/runtime'
import { useLiveConnection, useLiveList } from '@/api/vue'
import AgentCursor from '../../AgentCursor/AgentCursor.vue'
import Avatar from '../../Avatar/Avatar.vue'
import Banner from '../../Banner/Banner.vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import Skeleton from '../../Skeleton/Skeleton.vue'
import Spotlight from '../../Spotlight/Spotlight.vue'
import Textarea from '../../Textarea/Textarea.vue'
import type { DrivePlan } from '../../agent/types'
import AgentMessage from './AgentMessage.vue'
import { useAnnounce } from './announce'
import { titles, type AgentApproval } from './approval'
import { useComposer } from './composer'
import { thinking, thread, type AgentMode, type ChatMessage } from './dock'
import { useFollow } from './follow'
import { usePlans } from './plans'
import { runningStep, type AgentStep } from './steps'

const props = withDefaults(defineProps<{
  /** The thread, e.g. `live.conversation`; read whole without parameters, shown oldest first. */
  conversation: LiveTarget<never, ListResponse<Message>>
  /** The call that sends a message, e.g. `calls.sendMessage`; body `{ text, mode }`. */
  send: MutationTarget<NoParameters, { text: string; mode: AgentMode }, unknown>
  /** The call that stops the answer being written, e.g. `calls.cancelAnswer`; Stop replaces Send while the agent answers. */
  cancel?: MutationTarget<NoParameters, undefined, unknown> | undefined
  /** The call that runs a failed answer again, e.g. `calls.retryAnswer`, with the message's id; Retry shows on the newest message only. */
  retry?: MutationTarget<{ id: string }, undefined, unknown> | undefined
  /** The plan attached to an agent message, if any. */
  planOf?: ((message: Message) => DrivePlan | undefined) | undefined
  /** What the agent did or is doing for an agent message, as sentences for the user (D110). */
  stepsOf?: ((message: Message) => AgentStep[] | undefined) | undefined
  /** The writes an agent message waits for or waited for (D111). */
  approvalOf?: ((message: Message) => AgentApproval | undefined) | undefined
  /** The call that answers an approval, e.g. `calls.decideWrites`, with the message's id; one answer covers all writes of the message. */
  decide?: MutationTarget<{ id: string }, { confirm: boolean }, unknown> | undefined
  /** Questions a new user can start with, translated by the page; the first three show while the thread is empty. */
  suggestions?: string[] | undefined
  /** Mutating actions drive mode may submit without a pause, from DESIGN.md (D27). */
  unattended?: string[] | undefined
  /** Default ui.agent. */
  title?: string | undefined
  /** The agent's picture; a bot icon without one. */
  avatar?: string | undefined
}>(), {})

const mode = defineModel<AgentMode>('mode', { default: 'chat' })
const emit = defineEmits<{ navigate: [path: string]; close: []; running: [running: boolean] }>()

const { t } = useI18n()
const list = useLiveList(props.conversation)
const connection = useLiveConnection()
const messages = computed(() => thread(list.items.value))
const rows = computed(() => messages.value.map(message => ({ message, plan: props.planOf?.(message), steps: props.stepsOf?.(message), approval: props.approvalOf?.(message) })))
const approval = computed(() => rows.value.filter(row => row.approval).at(-1)?.approval)
/** What the newest approval has to say: what it waits for, or why the approved write failed. */
const request = computed(() => (approval.value?.status === 'pending' ? t('ui.approvalNeeded', { writes: titles(approval.value) }) : approval.value?.error || undefined))
const newestSteps = computed(() => rows.value.at(-1)?.steps)
/** What the agent does right now; it stands in for Thinking, so only one status shows. */
const activity = computed(() => runningStep(newestSteps.value)?.label)
const heading = computed(() => props.title ?? t('ui.agent'))
const modes = computed(() => [['chat', t('ui.chat')], ['guide', t('ui.guide')], ['drive', t('ui.drive')]] as const)

// The log follows new text only while the reader is at its bottom; else Jump to latest shows (D98).
const { log, unseen, onScroll, toBottom, jump } = useFollow(() => messages.value, () => [newestSteps.value?.map(step => step.status), approval.value?.status, approval.value?.error].join())

/** The thread is read: neither loading nor refused. */
const settled = computed(() => !list.loading.value && !list.error.value)
const said = useAnnounce({ messages: () => messages.value, activity: () => activity.value, request: () => request.value, settled: () => settled.value, log: () => log.value })

// Composer: one call at a time; with a cancel call Stop replaces Send while the agent answers (D98).
const { form, field, draft, pending, stopping, failure, stoppable, asked, submit, suggest, retryAnswer, onAction, onKey } = useComposer({
  messages: () => messages.value,
  connection: () => connection.value,
  send: () => props.send,
  cancel: () => props.cancel,
  retry: () => props.retry,
  mode: () => mode.value,
  sending: toBottom,
  retried: jump,
})

// Guide and drive, one plan at a time. The shell collapses the dock while one runs (AppShell
// dockCollapsed), so the plan reaches the page.
const { guide, stop, showMe, move, driving, cursor, progress, doIt, step, ended, takeOver } = usePlans({
  navigate: path => emit('navigate', path),
  running: running => emit('running', running),
})

function planFailed() {
  ended('failed')
  failure.value = t('ui.planFailed')
}
</script>

<template>
  <section class="ui-agent-dock" data-agent-ui :aria-label="heading">
    <header class="ui-agent-dock__head">
      <Avatar v-if="avatar" :name="heading" :src="avatar" size="sm" />
      <Icon v-else name="bot" class="ui-agent-dock__bot" />
      <h2 class="ui-agent-dock__title">{{ heading }}</h2>
      <Button v-if="guide || driving" size="sm" @click="takeOver">
        <template #icon><Icon name="hand" /></template>{{ driving ? t('ui.takeOver') : t('ui.stop') }}
      </Button>
      <Button size="sm" variant="ghost" :label="t('ui.close')" @click="emit('close')"><template #icon><Icon name="x" /></template></Button>
    </header>
    <div class="ui-agent-dock__modes" role="group" :aria-label="heading">
      <Button v-for="[value, label] in modes" :key="value" size="sm" variant="ghost" class="ui-agent-dock__mode" :aria-pressed="mode === value" @click="mode = value">{{ label }}</Button>
    </div>
    <div class="ui-agent-dock__thread">
      <div ref="log" class="ui-agent-dock__log" role="log" aria-live="off" tabindex="0" :aria-label="t('ui.conversation')" :aria-busy="list.loading.value" @scroll="onScroll">
        <Banner v-if="list.error.value" variant="danger">
          {{ list.error.value.message }}
          <template #action><Button size="sm" @click="list.retry()">{{ t('ui.retry') }}</Button></template>
        </Banner>
        <Skeleton v-else-if="list.loading.value" :lines="4" />
        <div v-if="settled && rows.length === 0" class="ui-agent-dock__empty">
          <p class="ui-agent-dock__hint">{{ t('ui.agentEmpty') }}</p>
          <Button v-for="text in suggestions?.slice(0, 3)" :key="text" size="sm" class="ui-agent-dock__suggestion" :loading="asked === text" :disabled="asked !== undefined" @click="suggest(text)">{{ text }}</Button>
        </div>
        <AgentMessage
          v-for="({ message, plan, steps, approval: writes }, index) in rows" :key="message.id" :message="message" :plan="plan" :progress="progress?.id === message.id ? progress : undefined" :steps="steps" :approval="writes" :decide="decide" :mode="mode"
          :retry="index === rows.length - 1 ? retry?.name : undefined" :busy="pending"
          @show-me="showMe" @do-it="failure = ''; doIt(message.id, $event)" @navigate="emit('navigate', $event)" @retry="retryAnswer(message.id)"
        />
        <p v-if="thinking(messages) && !activity" class="ui-agent-dock__thinking">
          <span class="ui-agent-dock__dots" aria-hidden="true"><span /><span /><span /></span>{{ t('ui.thinking') }}
        </p>
      </div>
      <Button v-if="unseen" size="sm" class="ui-agent-dock__jump" @click="jump">
        <template #icon><Icon name="arrow-down" /></template>{{ t('ui.jumpToLatest') }}
      </Button>
    </div>
    <!-- The log is silent; this says Thinking and each finished answer once (announce.ts). -->
    <p class="ui-visually-hidden" aria-live="polite">{{ said }}</p>
    <p v-if="failure" class="ui-agent-dock__failure" role="alert">{{ failure }}</p>
    <form ref="form" class="ui-agent-dock__composer" @submit.prevent="submit">
      <Textarea ref="field" v-model="draft" name="message" :rows="1" :placeholder="t('ui.askAgent')" :aria-label="t('ui.askAgent')" @keydown="onKey" />
      <!-- One button for Send and Stop, so focus stays on it from Send to Stop; the way back is composer.ts's watch. -->
      <Button
        :type="stoppable ? 'button' : 'submit'" variant="primary" :data-action="stoppable ? cancel?.name : send.name"
        :label="stoppable ? t('ui.stop') : t('ui.send')" :loading="pending || stopping" :disabled="!stoppable && draft.trim() === ''" @click="onAction"
      >
        <template #icon><Icon :name="stoppable ? 'circle-stop' : 'arrow-up'" /></template>
      </Button>
    </form>
    <Spotlight
      :target="stop?.step.target ?? null"
      :text="stop?.step.say ?? ''"
      :step="guide ? guide.index + 1 : undefined"
      :total="guide?.stops.length"
      :can-back="(guide?.index ?? 0) > 0"
      :can-next="guide !== null"
      :next-label="guide && guide.index === guide.stops.length - 1 ? t('ui.done') : t('ui.next')"
      @next="move(1)"
      @back="move(-1)"
      @close="guide = null"
    />
    <AgentCursor ref="cursor" :plan="driving" :unattended="unattended" @navigate="emit('navigate', $event)" @step="step" @done="ended('done')" @stopped="ended('stopped')" @error="planFailed" />
  </section>
</template>

<style scoped>
.ui-agent-dock { display: flex; flex-direction: column; height: 100%; min-height: 0; background: var(--ui-surface); color: var(--ui-ink); }

.ui-agent-dock__head { display: flex; align-items: center; gap: var(--ui-space-2); padding: var(--ui-space-2) var(--ui-space-2) var(--ui-space-2) var(--ui-space-4); border-bottom: var(--ui-border-width) solid var(--ui-divider); }
.ui-agent-dock__bot { color: var(--ui-accent); }
.ui-agent-dock__title { flex: 1; min-width: 0; font-size: var(--ui-text-md); }

.ui-agent-dock__modes { display: flex; gap: var(--ui-space-1); padding: var(--ui-space-2) var(--ui-space-4); border-bottom: var(--ui-border-width) solid var(--ui-divider); }
.ui-agent-dock__mode { flex: 1; }
.ui-agent-dock__mode[aria-pressed="true"] { background: var(--ui-accent-soft); color: var(--ui-on-accent-soft); }

.ui-agent-dock__thread { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; }
.ui-agent-dock__log { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: var(--ui-space-3); padding: var(--ui-space-4); }
.ui-agent-dock__log:focus-visible { outline-offset: calc(var(--ui-border-width) * -2); }

.ui-agent-dock__empty { display: flex; flex-direction: column; gap: var(--ui-space-2); }
.ui-agent-dock__hint { font-size: var(--ui-text-sm); color: var(--ui-muted); }
/* A question may be longer than the dock is wide: it wraps, unlike a Button's label. */
.ui-agent-dock__empty .ui-agent-dock__suggestion.ui-button { justify-content: flex-start; padding: var(--ui-space-2) var(--ui-space-3); font-size: var(--ui-text-sm); line-height: var(--ui-leading-tight); text-align: start; white-space: normal; }

.ui-agent-dock__thinking { display: flex; align-items: center; gap: var(--ui-space-2); font-size: var(--ui-text-sm); color: var(--ui-muted); }
.ui-agent-dock__dots { display: inline-flex; gap: var(--ui-space-1); }
.ui-agent-dock__dots span { width: var(--ui-space-1); height: var(--ui-space-1); border-radius: var(--ui-radius-pill); background: currentColor; }
@media (prefers-reduced-motion: no-preference) {
  .ui-agent-dock__dots span { animation: ui-agent-dock-blink 1.2s var(--ui-ease) infinite; }
  .ui-agent-dock__dots span:nth-child(2) { animation-delay: 0.2s; }
  .ui-agent-dock__dots span:nth-child(3) { animation-delay: 0.4s; }
}
@keyframes ui-agent-dock-blink { 50% { opacity: 0.2; } }

/* Over the log's bottom edge, so the log never changes height; it goes once the reader is at the bottom. */
.ui-agent-dock__jump { position: absolute; inset-block-end: var(--ui-space-2); inset-inline: 0; width: fit-content; margin-inline: auto; box-shadow: var(--ui-shadow-md); }
.ui-agent-dock__failure { padding: 0 var(--ui-space-4); font-size: var(--ui-text-sm); color: var(--ui-danger); }
.ui-agent-dock__composer { display: flex; align-items: flex-end; gap: var(--ui-space-2); padding: var(--ui-space-3) var(--ui-space-4); border-top: var(--ui-border-width) solid var(--ui-divider); }
.ui-agent-dock__composer :deep(.ui-textarea) { flex: 1; }
</style>
