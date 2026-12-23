<script setup lang="ts">
// AgentMessage: one row of the AgentDock's thread. The text, its age and, under an agent message
// with a plan, "Show me" and "Do it". The dock runs what the row emits.
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import type { DrivePlan } from '../../agent/types'
import { formatAge } from '../../format'
import type { AgentMode, ChatMessage } from './dock'

defineProps<{
  message: ChatMessage
  plan?: DrivePlan | undefined
  /** Guide shows only "Show me", Drive only "Do it". */
  mode: AgentMode
}>()

const emit = defineEmits<{ showMe: [plan: DrivePlan]; doIt: [plan: DrivePlan] }>()
const { t, locale } = useI18n()
</script>

<template>
  <div class="ui-agent-message" :data-variant="message.role">
    <p class="ui-agent-message__text">{{ message.text }}</p>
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
.ui-agent-message__text { padding: var(--ui-space-2) var(--ui-space-3); border-radius: var(--ui-radius-card); background: var(--ui-surface-2); font-size: var(--ui-text-sm); white-space: pre-wrap; overflow-wrap: anywhere; }
.ui-agent-message[data-variant="user"] .ui-agent-message__text { background: var(--ui-accent-soft); color: var(--ui-on-accent-soft); }
.ui-agent-message__time { font-size: var(--ui-text-xs); color: var(--ui-muted); }
.ui-agent-message__plan { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
</style>
