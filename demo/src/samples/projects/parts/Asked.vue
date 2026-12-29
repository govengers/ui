<script setup lang="ts">
// Who waits for an answer here, since when, and in which words. It stands over what it is about.
import MarkdownView from '../../../../../ui/blocks/Markdown/MarkdownView.vue'
import { useWords } from '../words'
import type { Asked } from './asked'
import Who from './Who.vue'

defineProps<{ asked: Asked }>()
const words = useWords()
</script>

<template>
  <div class="asked">
    <Who :id="asked.by" aria-hidden="true" />
    <p><strong>{{ asked.says }}</strong> <time :datetime="asked.at" :title="words.exact(asked.at)">{{ words.moment(asked.at) }}</time></p>
    <MarkdownView v-if="asked.text" :source="words.filled(asked.text)" />
  </div>
</template>

<style scoped>
.asked { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: start; column-gap: var(--ui-space-3); row-gap: var(--ui-space-1); padding: var(--ui-space-4); border-radius: var(--ui-radius-control); background: var(--ui-surface-2); }
/* The time goes under it where there is no room, and the face stays with the first line. */
.asked > p { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: var(--ui-space-2); }
.asked > :last-child:not(p) { grid-column: 2; max-width: var(--ui-measure); }
strong { font-weight: var(--ui-weight-semibold); }
time { white-space: nowrap; color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>
