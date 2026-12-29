<script setup lang="ts">
// The assistant beside every view. It answers from what the application says at that moment, shows on the page
// how something is done, and asks before it changes anything (server/answers.ts, server/assistant.ts).
import { watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import AgentDock from '../../../../ui/blocks/AgentDock/AgentDock.vue'
import { calls, live } from './world'

const running = defineModel<boolean>('running', { required: true })
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const router = useRouter()
const route = useRoute()

/** On a phone it lies over what a link leads to, its own or one of the search and the bell. */
function uncover(): void {
  if (document.querySelector('.ui-app-shell')?.getAttribute('data-size') === 'phone') emit('close')
}
function go(path: string): void {
  void router.push(path)
  if (!running.value) uncover()
}
watch(() => route.fullPath, () => { if (!running.value) uncover() })
function ran(now: boolean, ended?: 'done' | 'stopped' | 'failed'): void {
  running.value = now
  if (ended === 'done') uncover()
}
</script>

<template>
  <AgentDock :conversation="live.conversation" :send="calls.sendMessage" :cancel="calls.cancelAnswer" :retry="calls.retryAnswer" :renew="calls.renewConversation"
    :plan-of="({ plan }) => plan" :modes="[]" :steps-of="({ steps }) => steps" :approval-of="({ approval }) => approval" :decide="calls.decideWrites"
    :title="t('projects.agent.name')" :hint="t('projects.agent.hint')" :suggestions="(['freeze', 'move', 'room'] as const).map((key) => t(`projects.agent.ask.${key}`))"
    @navigate="go" @running="ran" @close="emit('close')" />
</template>
