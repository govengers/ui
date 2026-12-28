<script setup lang="ts">
// The text for a coding agent, in full: nobody pastes what he has not read.
import CopyButton from '../../../../ui/CopyButton/CopyButton.vue'
import { chosen, look, titleOf } from '../appearance'
import { prompt } from './prompt'
</script>

<template>
  <section class="hand" aria-labelledby="hand">
    <header>
      <h2 id="hand">Hand it to your agent</h2>
      <p>Paste this into your coding agent, in the folder of your project. {{ chosen ? `It sets the project up in ${titleOf(look)}.` : '' }}</p>
    </header>
    <div class="text">
      <pre tabindex="0" aria-label="The prompt">{{ prompt }}</pre>
      <CopyButton :value="prompt" label="Copy the prompt" size="md" variant="secondary" />
    </div>
  </section>
</template>

<style scoped>
.hand { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: var(--ui-space-8); }
h2 { font-size: var(--ui-text-2xl); }
header p { margin-block-start: var(--ui-space-2); color: var(--ui-muted); text-wrap: pretty; }
.text { display: grid; justify-items: start; gap: var(--ui-space-3); }
/* As wide as it is read: 72 letters. */
pre { width: 100%; max-width: calc(72ch + 2 * var(--ui-space-4)); margin: 0; padding: var(--ui-space-4); overflow: auto; border-radius: min(var(--ui-radius-card), 0.75rem); background: var(--ui-sunk); color: var(--ui-ink); font-size: var(--ui-text-sm); line-height: var(--ui-leading); overflow-wrap: anywhere; white-space: pre-wrap; }
@media (max-width: 48rem) { .hand { grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-4); } }
</style>
