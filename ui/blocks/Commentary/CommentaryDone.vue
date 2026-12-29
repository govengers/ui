<script setup lang="ts">
// CommentaryDone: where it lies now, the beginning of what was said, and the sentence for the agent.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import CopyButton from '../../CopyButton/CopyButton.vue'
import Icon from '../../Icon/Icon.vue'
import type { Handed } from './deliver'

const props = defineProps<{ handed: Handed; /** Why the project's folder did not take it. */ refused?: string | undefined }>()
const emit = defineEmits<{ saveAgain: [] }>()
const { t } = useI18n()

/** For an agent, so it is English like its instructions. */
const prompt = computed(() => {
  const { handed } = props
  const how = 'with the skill ui-feedback: read it, do the quick fixes now, and list what is larger.'
  if (handed.to === 'file') return `Take my spoken feedback: \`bun run commentary <my downloads folder>/${handed.name}\`. Then work through it ${how}`
  return `Work through my spoken feedback in ${handed.folder}/${handed.why ? ' (first `bun run commentary`: it is not written down yet)' : 'commentary.md'} ${how}`
})
const line = computed(() => {
  const { handed } = props
  if (handed.to === 'file') return props.refused ? t('ui.commentaryRefused', { reason: props.refused }) : t('ui.commentaryFile')
  if (handed.why === 'no-key') return t('ui.commentaryNoKey')
  return handed.why ? t('ui.commentaryUnwritten', { reason: handed.why }) : ''
})
</script>

<template>
  <div class="ui-commentary-done">
    <p><code>{{ handed.to === 'desk' ? handed.folder : handed.name }}</code></p>
    <p v-if="handed.to === 'desk' && handed.text" class="ui-commentary-done__text">{{ handed.text }}</p>
    <p v-if="line" class="ui-commentary-done__line">{{ line }}</p>
    <Button v-if="handed.to === 'file'" size="sm" @click="emit('saveAgain')"><template #icon><Icon name="download" /></template>{{ t('ui.commentarySaveAgain') }}</Button>
    <CopyButton :value="prompt" variant="primary" size="md" :label="t('ui.commentaryPrompt')" />
  </div>
</template>

<style scoped>
.ui-commentary-done { display: grid; justify-items: start; gap: var(--ui-space-3); max-inline-size: 22rem; font-size: var(--ui-text-sm); }
.ui-commentary-done code { font-size: var(--ui-text-xs); overflow-wrap: anywhere; }
.ui-commentary-done__text { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 5; color: var(--ui-ink-2); }
.ui-commentary-done__line { overflow-wrap: anywhere; }
</style>
