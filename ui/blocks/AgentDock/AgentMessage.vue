<script setup lang="ts">
// AgentMessage: one row of the AgentDock's thread. The steps the agent took, the text (an
// agent's as markdown, a user's as typed), its age and, for a plan, what it will do, "Show me" and
// "Do it". A link into the app goes to the page as a path. A failed run says why under what it
// wrote; writes that wait for the user stand below. An answer without a word yet renders nothing:
// the dock's Thinking line stands in for it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import MarkdownView from '../Markdown/MarkdownView.vue'
import type { DrivePlan } from '../../agent/types'
import { formatAge } from '../../format'
import type { MutationTarget } from '@/api/runtime'
import AgentApproval from './AgentApproval.vue'
import AgentSteps from './AgentSteps.vue'
import type { AgentApproval as Approval } from './approval'
import { failed, written, type AgentMode, type ChatMessage } from './dock'
import { planSteps, type AgentStep, type PlanProgress } from './steps'

const props = defineProps<{
  message: ChatMessage
  plan?: DrivePlan | undefined
  /** How far "Do it" got with this message's plan. */
  progress?: PlanProgress | undefined
  steps?: AgentStep[] | undefined
  approval?: Approval | undefined
  /** The call that answers the approval. */
  decide?: MutationTarget<{ id: string }, { confirm: boolean }, unknown> | undefined
  /** Guide shows only "Show me", Drive only "Do it". */
  mode: AgentMode
  /** The name of the call that runs a failed answer again; shows Retry under the error. */
  retry?: string | undefined
  /** A call of the dock runs. */
  busy?: boolean | undefined
}>()

const emit = defineEmits<{ showMe: [plan: DrivePlan]; doIt: [plan: DrivePlan]; navigate: [path: string]; retry: [] }>()
const { t, locale } = useI18n()
const planned = computed(() => (props.plan ? planSteps(props.plan, props.progress) : []))

/** A plain press on a link into the app is the router's; every other one stays the browser's. */
function onClick(event: MouseEvent) {
  const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  if (link.target === '_blank' || link.hasAttribute('download') || link.origin !== location.origin || link.pathname.startsWith('/api/')) return
  event.preventDefault()
  emit('navigate', link.pathname + link.search + link.hash)
}
</script>

<template>
  <div v-if="written(message) || failed(message) || plan || approval || steps?.length" class="ui-agent-message" :data-variant="message.role" :data-message="message.id">
    <AgentSteps v-if="steps?.length" :steps="steps" />
    <div v-if="written(message)" class="ui-agent-message__text" data-spoken @click="onClick">
      <MarkdownView v-if="message.role === 'agent'" :source="message.text" />
      <template v-else>{{ message.text }}</template>
    </div>
    <time v-if="written(message)" class="ui-agent-message__time" :datetime="message.createdAt">{{ formatAge(message.createdAt, locale) }}</time>
    <template v-if="failed(message)">
      <p class="ui-agent-message__error" data-spoken><Icon name="circle-exclamation-point" />{{ message.error }}</p>
      <Button v-if="retry" size="sm" class="ui-agent-message__retry" :data-action="retry" :loading="busy" @click="emit('retry')">
        <template #icon><Icon name="refresh-cw" /></template>{{ t('ui.retry') }}
      </Button>
    </template>
    <AgentApproval v-if="approval" :id="message.id" :approval="approval" :decide="decide" />
    <AgentSteps v-if="plan && planned.length > 0" :steps="planned" :goal="plan.goal" />
    <p v-else-if="plan" class="ui-agent-message__goal">{{ plan.goal }}</p>
    <div v-if="plan" class="ui-agent-message__plan">
      <Button v-if="mode !== 'drive'" size="sm" @click="emit('showMe', plan)">
        <template #icon><Icon name="mouse-pointer" /></template>{{ t('ui.showMe') }}
      </Button>
      <Button v-if="mode !== 'guide'" size="sm" @click="emit('doIt', plan)">
        <template #icon><Icon name="play" /></template>{{ t('ui.doIt') }}
      </Button>
    </div>
  </div>
</template>

<style scoped>
.ui-agent-message { display: flex; flex-direction: column; gap: var(--ui-space-1); max-width: 85%; }
.ui-agent-message[data-variant="user"] { align-self: flex-end; align-items: flex-end; }
.ui-agent-message__text { padding: var(--ui-space-2) var(--ui-space-3); border-radius: var(--ui-radius-card); background: var(--ui-surface-2); font-size: var(--ui-text-sm); overflow-wrap: anywhere; }
.ui-agent-message[data-variant="user"] .ui-agent-message__text { background: var(--ui-accent-soft); color: var(--ui-on-accent-soft); white-space: pre-wrap; }
/* A heading in a chat bubble is a label, not a page title. The accent misses 4.5:1 on the bubble
   (4.05:1 in neutral dark), so a link keeps the ink and its underline; code needs a ground of its own. */
.ui-agent-message__text :deep(.ui-markdown :is(h1, h2, h3)) { font-size: var(--ui-text-md); }
.ui-agent-message__text :deep(.ui-markdown a) { color: inherit; }
.ui-agent-message__text :deep(.ui-markdown :is(code, pre)) { background: var(--ui-surface); }
.ui-agent-message__text :deep(.ui-markdown pre code) { background: none; }
/* The one link of a list item or a table cell names a record: a target of its own, not a link in a sentence (D87). */
@media (pointer: coarse) {
  .ui-agent-message__text :deep(.ui-markdown :is(li, td) > a:only-child) { display: inline-flex; align-items: center; min-width: var(--ui-touch-min); min-height: var(--ui-touch-min); }
}
.ui-agent-message__time { font-size: var(--ui-text-xs); color: var(--ui-muted); }
.ui-agent-message__error { display: flex; gap: var(--ui-space-2); font-size: var(--ui-text-sm); color: var(--ui-danger); overflow-wrap: anywhere; }
.ui-agent-message__error > .ui-icon { margin-block-start: calc((1lh - var(--ui-icon-md, 1.25rem)) / 2); }
.ui-agent-message__retry { align-self: flex-start; }
.ui-agent-message__goal { font-size: var(--ui-text-sm); color: var(--ui-muted); }
.ui-agent-message__plan { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
</style>
