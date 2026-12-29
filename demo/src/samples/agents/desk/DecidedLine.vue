<script setup lang="ts">
// What became of a request, by whom and when.
import { useI18n } from 'vue-i18n'
import { requestMarks } from '../marks'
import type { Request } from '../model'
import StateMark from '../parts/StateMark.vue'
import { useWords } from '../parts/words'

defineProps<{ request: Request }>()
const { t } = useI18n()
const { name, when } = useWords()
</script>

<template>
  <span class="decided">
    <StateMark :mark="requestMarks[request.state]" />
    {{ t(`agents.desk.decided.${request.state}`, { name: name(request.decidedBy), time: when(request.decidedAt!) }) }}
    <strong v-if="request.body.kind === 'question' && request.state === 'answered'">{{ request.answer }}</strong>
    <template v-if="request.reason">{{ t('agents.desk.decided.reason', { reason: request.reason }) }}</template>
  </span>
</template>

<style scoped>
strong { font-weight: var(--ui-weight-medium); color: var(--ui-ink); }
.decided { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-1) var(--ui-space-2); }
</style>
