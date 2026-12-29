<script setup lang="ts">
// AgentReplies: sentences the person can say with one press: a question to begin with, a short answer
// to what the agent asked. They go out as they stand.
import Button from '../../Button/Button.vue'

defineProps<{
  texts: readonly string[]
  /** The one that was pressed and has not come to anything yet. */
  waiting?: string | undefined
  /** Why the server did not take one of them. */
  refused?: { of: string; why: string } | undefined
}>()
const emit = defineEmits<{ say: [text: string] }>()
</script>

<template>
  <div class="ui-agent-replies">
    <Button v-for="text in texts" :key="text" size="sm" class="ui-agent-replies__one" :loading="waiting === text" :disabled="waiting !== undefined && waiting !== text" @click="emit('say', text)">{{ text }}</Button>
    <p v-if="refused && texts.includes(refused.of)" class="ui-agent-replies__refused" role="alert">{{ refused.why }}</p>
  </div>
</template>

<style scoped>
.ui-agent-replies { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
/* A sentence may be longer than the dock is wide: it wraps, unlike a Button's label. */
.ui-agent-replies__one.ui-button { justify-content: flex-start; max-width: 100%; padding-block: var(--ui-space-2); font-size: var(--_text, var(--ui-text-sm)); line-height: 1.4; text-align: start; white-space: normal; }
.ui-agent-replies__refused { flex-basis: 100%; font-size: var(--ui-text-sm); color: var(--ui-danger); }
</style>
