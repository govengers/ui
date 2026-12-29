<script setup lang="ts">
// FeedbackLine: an error, a warning or a failed request in one line, and the whole of it for whoever presses
// it. Beside what is about to be sent, and in the log of what was sent.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../Icon/Icon.vue'
import { lineOf } from './describe'
import type { FeedbackEntry } from './feedback'

const props = defineProps<{ entry: FeedbackEntry }>()
const { t } = useI18n()
const one = computed(() => lineOf(props.entry, t('ui.noAnswer')))
</script>

<template>
  <div class="ui-feedback-line">
    <Icon :name="one.failed ? 'circle-exclamation-point' : 'triangle-exclamation-point'" size="sm" />
    <details v-if="one.more"><summary><Icon name="chevron-right" size="sm" /><span>{{ one.line }}</span></summary><pre>{{ one.more }}</pre></details>
    <p v-else>{{ one.line }}</p>
  </div>
</template>

<style scoped>
.ui-feedback-line { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: start; gap: var(--ui-space-2); }
.ui-feedback-line > :deep(svg) { margin-block-start: calc((var(--ui-control-h-sm) - 1em) / 2); color: var(--ui-muted); }
p { min-inline-size: 0; margin: 0; padding-block: calc((var(--ui-control-h-sm) - 1lh) / 2); overflow-wrap: anywhere; }
/* The whole line of a finger's height opens it, and the sign says that there is more. */
summary { display: flex; align-items: start; gap: var(--ui-space-1); padding-block: calc((var(--ui-control-h-sm) - 1lh) / 2); border-radius: var(--ui-radius-sm); cursor: pointer; list-style: none; }
summary::-webkit-details-marker { display: none; }
summary > :deep(svg) { flex: none; margin-block-start: calc((1lh - 1em) / 2); color: var(--ui-muted); transition: rotate var(--ui-duration-move) var(--ui-ease); }
summary > span { min-inline-size: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
summary:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: -2px; }
details[open] > summary > :deep(svg) { rotate: 90deg; }
details[open] > summary > span { white-space: normal; overflow-wrap: anywhere; }
pre { margin: 0; padding-block: var(--ui-space-1); font-size: var(--ui-text-xs); white-space: pre-wrap; overflow-wrap: anywhere; color: var(--ui-ink-2); }
</style>
