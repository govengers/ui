<script setup lang="ts">
// From a question to the switch that makes the agent ask it.
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import type { Agent, Request } from '../model'
import { linkTo } from '../routes'

defineProps<{ request: Request; agent: Agent }>()
const { t } = useI18n()
</script>

<template>
  <Button class="change" variant="ghost" size="sm" data-link="rule" :to="linkTo('agents.detail', { id: agent.id }, request.tool ? { tool: request.tool } : {})!">{{ t('agents.desk.change') }}</Button>
</template>

<style scoped>
/* Its word stands on the edge of the text over it. */
.change { margin-inline-start: calc(-1 * var(--ui-space-3)); }
</style>
