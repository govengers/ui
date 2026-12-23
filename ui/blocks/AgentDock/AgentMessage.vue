<script setup lang="ts">
// AgentMessage: one row of the AgentDock's thread. The text (an agent's as markdown, a
// user's as typed), its age and, under an agent message with a plan, "Show me" and "Do it". A link
// to the app's own pages goes to the page as a path. The dock runs what the row emits.
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import MarkdownView from '../Markdown/MarkdownView.vue'
import type { DrivePlan } from '../../agent/types'
import { formatAge } from '../../format'
import type { AgentMode, ChatMessage } from './dock'

defineProps<{
  message: ChatMessage
  plan?: DrivePlan | undefined
  /** Guide shows only "Show me", Drive only "Do it". */
  mode: AgentMode
}>()

const emit = defineEmits<{ showMe: [plan: DrivePlan]; doIt: [plan: DrivePlan]; navigate: [path: string] }>()
const { t, locale } = useI18n()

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
  <div class="ui-agent-message" :data-variant="message.role">
    <div class="ui-agent-message__text" @click="onClick">
      <MarkdownView v-if="message.role === 'agent'" :source="message.text" />
      <template v-else>{{ message.text }}</template>
    </div>
    <time class="ui-agent-message__time" :datetime="message.createdAt">{{ formatAge(message.createdAt, locale) }}</time>
    <div v-if="plan" class="ui-agent-message__plan">
      <Button v-if="mode !== 'drive'" size="sm" @click="emit('showMe', plan)">
        <template #icon><Icon name="sparkles" /></template>{{ t('ui.showMe') }}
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
.ui-agent-message__time { font-size: var(--ui-text-xs); color: var(--ui-muted); }
.ui-agent-message__plan { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
</style>
