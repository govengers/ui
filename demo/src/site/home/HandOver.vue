<script setup lang="ts">
// How the collection gets into a project: the text for a coding agent in full, for nobody pastes what
// he has not read, and the command for who does it himself.
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import CopyButton from '../../../../ui/CopyButton/CopyButton.vue'
import { look, titleOf } from '../appearance'
import { home } from '../files/prompts'
import { prompt } from './prompt'

const command = computed(() => `curl -fsSO ${home}copy.ts && bun copy.ts start ${look.value}`)
</script>

<template>
  <section aria-labelledby="hand">
    <h2 id="hand">Take it into your project</h2>
    <div class="way">
      <header>
        <h3>With your coding agent</h3>
        <p>Paste this into it, in the folder of your project. It sets the project up in {{ titleOf(look) }}. For one piece or a page there is <RouterLink to="/agents">another text</RouterLink>.</p>
      </header>
      <div class="text">
        <pre tabindex="0" aria-label="The prompt">{{ prompt }}</pre>
        <CopyButton :value="prompt" label="Copy the prompt" size="md" variant="secondary" />
      </div>
    </div>
    <div class="way">
      <header>
        <h3>By hand</h3>
        <p>Run this with <a href="https://bun.sh">Bun</a> in the folder, an empty one is fine. It writes the frame, the look {{ titleOf(look) }} and a first page, and says what is left to do.</p>
      </header>
      <div class="text">
        <pre tabindex="0" aria-label="The command">{{ command }}</pre>
        <CopyButton :value="command" label="Copy the command" size="md" variant="secondary" />
      </div>
    </div>
  </section>
</template>

<style scoped>
h2 { font-size: var(--ui-text-2xl); }
h3 { font-size: var(--ui-text-lg); }
.way { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: var(--ui-space-8); margin-block-start: var(--ui-space-6); }
header p { margin-block-start: var(--ui-space-1); color: var(--ui-muted); text-wrap: pretty; }
.text { display: grid; justify-items: start; gap: var(--ui-space-3); }
/* As wide as it is read: 72 letters. */
pre { width: 100%; max-width: calc(72ch + 2 * var(--ui-space-4)); margin: 0; padding: var(--ui-space-4); overflow: auto; border-radius: min(var(--ui-radius-card), 0.75rem); background: var(--ui-sunk); color: var(--ui-ink); font-size: var(--ui-text-sm); line-height: var(--ui-leading); overflow-wrap: anywhere; white-space: pre-wrap; }
@media (max-width: 48rem) { .way { grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-4); } }
</style>
