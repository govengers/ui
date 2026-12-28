<script setup lang="ts">
// The text for a coding agent, in full: nobody pastes what he has not read.
import { computed } from 'vue'
import CopyButton from '../../../../ui/CopyButton/CopyButton.vue'
import { chosen, look, titleOf } from '../appearance'
import { lookPrompt, startPrompt } from '../files/prompts'

const text = computed(() => (chosen.value ? lookPrompt(look.value) : startPrompt()))
</script>

<template>
  <section class="hand" aria-labelledby="hand">
    <header>
      <h2 id="hand">Hand it to your agent</h2>
      <p>{{ chosen ? `Sets a project up in the look you chose, ${titleOf(look)}.` : 'Works in any project, with any coding agent that can read a web address.' }}</p>
    </header>
    <div class="text">
      <pre tabindex="0" aria-label="The prompt">{{ text }}</pre>
      <CopyButton :value="text" label="Copy the prompt" size="md" variant="secondary" />
    </div>
  </section>
</template>

<style scoped>
.hand { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: var(--ui-space-8); }
h2 { font-size: var(--ui-text-2xl); }
header p { margin-block-start: var(--ui-space-2); color: var(--ui-muted); }
.text { display: grid; justify-items: start; gap: var(--ui-space-3); }
pre { width: 100%; margin: 0; padding: var(--ui-space-4); overflow: auto; border-radius: var(--ui-radius-card); background: var(--ui-sunk); color: var(--ui-ink); font-size: var(--ui-text-sm); line-height: var(--ui-leading); white-space: pre-wrap; }
@media (max-width: 48rem) { .hand { grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-4); } }
</style>
