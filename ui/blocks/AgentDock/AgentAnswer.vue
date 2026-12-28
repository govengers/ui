<script setup lang="ts">
// AgentAnswer: what the agent said and did for one question, over the whole width: the line of its
// work, the text with its sources, writes that wait for the person, a plan, and under the newest answer
// Copy and Try again. A link into the app goes to the page as a path. A run that failed says why
// under what it wrote.
import { computed, getCurrentInstance, toRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MutationTarget } from '@/api/runtime'
import Button from '../../Button/Button.vue'
import CitationText from '../../Citation/CitationText.vue'
import type { CitationSource } from '../../Citation/citations'
import CopyButton from '../../CopyButton/CopyButton.vue'
import Icon from '../../Icon/Icon.vue'
import type { DrivePlan } from '../../agent/types'
import { formatTime } from '../../format'
import MarkdownView from '../Markdown/MarkdownView.vue'
import AgentApproval from './AgentApproval.vue'
import AgentPlan from './AgentPlan.vue'
import AgentSteps from './AgentSteps.vue'
import type { AgentApproval as Approval } from './approval'
import { copyOf, failed, partial, streams, written, type ChatMessage } from './dock'
import { useReveal } from './reveal'
import type { AgentStep, PlanRun } from './steps'

const props = defineProps<{
  message: ChatMessage
  /** The newest message of the thread: it can be tried again. */
  newest?: boolean | undefined
  steps?: readonly AgentStep[] | undefined
  sources?: readonly CitationSource[] | undefined
  approval?: Approval | undefined
  /** The call that answers the approval. */
  decide?: MutationTarget<{ id: string }, { confirm: boolean }, unknown> | undefined
  plan?: DrivePlan | undefined
  /** How far this answer's plan got. */
  run?: PlanRun | undefined
  /** The name of the call that runs an answer again; without it there is no such Button. */
  retry?: string | undefined
  /** Pressed, and the thread shows nothing of it yet. */
  retrying?: boolean | undefined
  /** Why the server did not take it. */
  refused?: string | undefined
}>()
const emit = defineEmits<{ start: [way: PlanRun['way']]; stop: []; resume: []; navigate: [path: string]; retry: []; source: [source: CitationSource] }>()
defineSlots<{ /** What came of it beside its words: a document, a chart. */ default?: () => unknown; approval?: () => unknown; foot?: () => unknown }>()

const { t, locale } = useI18n()
/** Only what somebody listens to is offered: without it a source that has no address has no Open, and a link is the browser's. */
const instance = getCurrentInstance()
const listens = (event: 'onSource' | 'onNavigate'): boolean => instance?.vnode.props?.[event] !== undefined
const opens = listens('onSource') ? { open: (source: CitationSource) => emit('source', source) } : {}
const message = toRef(props, 'message')
const live = computed(() => streams(message.value))
const text = useReveal(() => message.value.text, () => live.value)

/** A plain press on a link into the app is the router's; every other one stays the browser's. */
function onClick(event: MouseEvent): void {
  const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  if (!listens('onNavigate') || link.target === '_blank' || link.hasAttribute('download') || link.origin !== location.origin || link.pathname.startsWith('/api/')) return
  event.preventDefault()
  emit('navigate', link.pathname + link.search + link.hash)
}
</script>

<template>
  <div class="ui-agent-answer">
    <AgentSteps v-if="steps?.length" :steps="steps" :started-at="message.createdAt" :ended-at="message.endedAt" />
    <div v-if="written(message)" class="ui-agent-answer__text" :data-live="live || undefined" :data-broken="partial(message) || undefined" @click="onClick">
      <!-- Around every text: sources that come with the end must not draw it anew under somebody's selection.
           One that broke off is closed as one that is still written: no half table, no open mark. -->
      <CitationText :sources="sources ?? []" :list="!live" v-on="opens"><MarkdownView data-spoken :source="text" :streaming="live || partial(message)" :aria-busy="live || undefined" /></CitationText>
    </div>
    <div v-if="partial(message)" class="ui-agent-answer__cut" :data-failed="failed(message) || undefined">
      <p data-spoken><Icon :name="failed(message) ? 'circle-exclamation-point' : 'pause'" size="sm" /><span>{{ [failed(message) ? message.error : t('ui.agentStopped'), written(message) && t('ui.agentBrokeOff')].filter(Boolean).join(' ') }}</span></p>
      <Button v-if="retry && newest && approval?.status !== 'pending'" size="sm" :data-action="retry" :loading="retrying" @click="emit('retry')"><template #icon><Icon name="refresh-cw" /></template>{{ t('ui.retry') }}</Button>
    </div>
    <slot />
    <slot name="approval"><AgentApproval v-if="approval" :id="message.id" :approval="approval" :decide="decide" /></slot>
    <AgentPlan v-if="plan" :plan="plan" :run="run" @start="emit('start', $event)" @stop="emit('stop')" @resume="emit('resume')" />
    <p v-if="refused" class="ui-agent-answer__refused" role="alert">{{ refused }}</p>
    <div v-if="newest && written(message) && !live && !partial(message)" class="ui-agent-answer__foot">
      <CopyButton :value="copyOf(message, sources)" :label="t('ui.agentCopy')" icon-only />
      <Button v-if="retry && approval?.status !== 'pending'" size="sm" variant="ghost" :label="t('ui.agentAgain')" :data-action="retry" :loading="retrying" @click="emit('retry')"><template #icon><Icon name="refresh-cw" /></template></Button>
      <slot name="foot" />
      <time :datetime="message.createdAt">{{ formatTime(message.createdAt, locale) }}</time>
    </div>
  </div>
</template>

<style scoped>
.ui-agent-answer { display: flex; flex-direction: column; gap: var(--ui-space-2); min-width: 0; }
/* The line of the work is as high as a Button, its words stand where a first line would. */
.ui-agent-answer > .ui-agent-steps:first-child { margin-block-start: calc(-1 * var(--ui-space-1)); }
.ui-agent-answer__text { font-size: var(--ui-messages-text, var(--ui-text-md)); }
/* It broke off: half a sentence is no answer, and does not look like one. */
.ui-agent-answer__text[data-broken] { color: var(--ui-muted); }
/* A block that comes in while the text is written fades in; a word does not. */
.ui-agent-answer__text[data-live] :deep(.ui-markdown > *) { animation: ui-agent-answer-block var(--ui-duration) var(--ui-ease-out) backwards; }
@keyframes ui-agent-answer-block { from { opacity: 0; } }
/* In the width of a dock a table keeps what it says rather than the air between: closer columns, none after the last,
   and a name takes a second line before an amount leaves the picture. */
@container ui-agent-dock (width < 32rem) {
  .ui-agent-answer__text :deep(.ui-markdown table :is(th, td)) { padding-inline: 0 var(--ui-space-3); }
  .ui-agent-answer__text :deep(.ui-markdown table :is(th, td):not([align="right"], :has(> a:only-child))) { min-width: 0; white-space: normal; }
  .ui-agent-answer__text :deep(.ui-markdown table [data-long]) { min-width: 7rem; overflow-wrap: anywhere; }
  .ui-agent-answer__text :deep(.ui-markdown table :is(th, td):last-child) { padding-inline-end: 0; }
}
/* The one link of a list item or a table cell names a record: a target of its own, not a link in a sentence (D87). */
@media (pointer: coarse) {
  .ui-agent-answer__text :deep(.ui-markdown :is(li, td) > a:only-child) { display: inline-flex; align-items: center; min-width: var(--ui-touch-min); min-height: var(--ui-touch-min); }
  .ui-agent-answer__text :deep(.ui-markdown td) { vertical-align: middle; }
}
.ui-agent-answer__cut { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-1) var(--ui-space-3); font-size: var(--ui-text-sm); }
.ui-agent-answer__cut[data-failed] { color: var(--ui-danger); }
.ui-agent-answer__cut > p { display: flex; gap: var(--ui-space-2); min-width: 0; overflow-wrap: break-word; }
.ui-agent-answer__cut > p > .ui-icon { margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); }
.ui-agent-answer__refused { font-size: var(--ui-text-sm); color: var(--ui-danger); }
/* The icons stand on the edge of the text. */
.ui-agent-answer__foot { display: flex; align-items: center; margin-inline-start: calc((var(--ui-icon-sm) - var(--ui-control-h-sm)) / 2); color: var(--ui-muted); font-size: var(--ui-text-xs); }
.ui-agent-answer__foot > time { margin-inline-start: var(--ui-space-2); }
</style>
