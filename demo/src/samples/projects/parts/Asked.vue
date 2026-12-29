<script setup lang="ts">
// Who waits for an answer here, since when, and in which words. It stands over what it is about, with a line
// under it and no ground of its own: it lies in a card already.
import MarkdownView from '../../../../../ui/blocks/Markdown/MarkdownView.vue'
import { useWords } from '../words'
import type { Asked } from './asked'
import Who from './Who.vue'

defineProps<{ asked: Asked }>()
defineSlots<{ /** The way to the answer, where its field is far from here. */ default?: () => unknown }>()
const words = useWords()
</script>

<template>
  <div class="asked">
    <Who :id="asked.by" aria-hidden="true" />
    <p><strong>{{ asked.says }}</strong> <time :datetime="asked.at" :title="words.exact(asked.at)">{{ words.moment(asked.at) }}</time></p>
    <MarkdownView v-if="asked.text" :source="words.filled(asked.text)" />
    <div v-if="$slots.default"><slot /></div>
  </div>
</template>

<style scoped>
.asked { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: start; column-gap: var(--ui-space-3); row-gap: var(--ui-space-1); padding-block-end: var(--ui-space-5); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
/* The time goes under it where there is no room, and the face stays with the first line. */
.asked > p { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: var(--ui-space-2); }
.asked > :not(:first-child, p) { grid-column: 2; max-width: var(--ui-measure); }
.asked > div:last-child { margin-block-start: var(--ui-space-2); }
strong { font-weight: var(--ui-weight-semibold); }
time { white-space: nowrap; color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>
