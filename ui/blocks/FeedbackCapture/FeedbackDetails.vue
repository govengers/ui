<script setup lang="ts">
// FeedbackDetails: what goes along with a report, one line for one thing, each to be read whole and to be
// left out; and the very data that is sent, for those who read data.
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import CopyButton from '../../CopyButton/CopyButton.vue'
import Disclosure from '../../Disclosure/Disclosure.vue'
import Icon from '../../Icon/Icon.vue'
import { deviceOf, lineOf, pathOf } from './describe'
import { previewText, type FeedbackReport, type FeedbackSnapshot } from './feedback'

defineProps<{
  snapshot: FeedbackSnapshot
  report: FeedbackReport
  /** Entries that stay here, by their place in the list; -1 is the page and the browser. */
  left: ReadonlySet<number>
}>()
const emit = defineEmits<{ leave: [index: number, out: boolean] }>()
const { t } = useI18n()
/** Printed only while it is open: fifty entries on every letter somebody types is work for nothing. */
const raw = ref(false)
/** Ten Buttons called "Leave out" are one too many to choose from by ear. */
const named = (out: boolean, line: string): string => `${t(out ? 'ui.putBack' : 'ui.leaveOut')}: ${line.length > 80 ? `${line.slice(0, 80)}…` : line}`
</script>

<template>
  <div class="ui-feedback-details">
    <ul>
      <li :data-left="left.has(-1) || undefined">
        <Icon name="globe" size="sm" />
        <div class="ui-feedback-details__line"><p>{{ t('ui.feedbackPage', { path: pathOf(snapshot.environment.url) }) }}</p><p>{{ deviceOf(snapshot.environment) }}</p></div>
        <Button size="sm" variant="ghost" :label="t(left.has(-1) ? 'ui.putBack' : 'ui.leaveOut')" :aria-label="named(left.has(-1), deviceOf(snapshot.environment))" @click="emit('leave', -1, !left.has(-1))"><template #icon><Icon :name="left.has(-1) ? 'undo-2' : 'x'" /></template></Button>
      </li>
      <li v-for="(one, index) in snapshot.entries.map((entry) => lineOf(entry, t('ui.noAnswer')))" :key="index" :data-left="left.has(index) || undefined">
        <Icon :name="one.failed ? 'circle-exclamation-point' : 'triangle-alert'" size="sm" />
        <details v-if="one.more" class="ui-feedback-details__line"><summary><Icon name="chevron-right" size="sm" /><span>{{ one.line }}</span></summary><pre>{{ one.more }}</pre></details>
        <p v-else class="ui-feedback-details__line">{{ one.line }}</p>
        <Button size="sm" variant="ghost" :label="t(left.has(index) ? 'ui.putBack' : 'ui.leaveOut')" :aria-label="named(left.has(index), one.line)" @click="emit('leave', index, !left.has(index))"><template #icon><Icon :name="left.has(index) ? 'undo-2' : 'x'" /></template></Button>
      </li>
    </ul>
    <Disclosure v-model:open="raw" quiet :label="t('ui.whatIsSent')">
      <div v-if="raw" class="ui-feedback-details__raw"><pre>{{ previewText(report) }}</pre><CopyButton :value="previewText(report)" icon-only :label="t('ui.copy')" /></div>
    </Disclosure>
  </div>
</template>

<style scoped>
.ui-feedback-details { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-2); font-size: var(--ui-text-sm); }
ul { margin: 0; padding: 0; list-style: none; border-block: 1px solid var(--ui-border); }
li { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: start; gap: var(--ui-space-2); padding-block: var(--ui-space-1); }
li + li { border-block-start: 1px solid var(--ui-border); }
li > :deep(svg) { margin-block-start: calc((var(--ui-control-h-sm) - 1em) / 2); color: var(--ui-muted); }
.ui-feedback-details__line { min-inline-size: 0; margin: 0; padding-block: calc((var(--ui-control-h-sm) - 1lh) / 2); overflow-wrap: anywhere; }
.ui-feedback-details__line > p { margin: 0; }
.ui-feedback-details__line > p + p { color: var(--ui-muted); }
/* The whole line of a finger's height opens it, and the sign says that there is more. */
details.ui-feedback-details__line { padding-block: 0; }
summary { display: flex; align-items: start; gap: var(--ui-space-1); padding-block: calc((var(--ui-control-h-sm) - 1lh) / 2); border-radius: var(--ui-radius-sm); cursor: pointer; list-style: none; }
summary::-webkit-details-marker { display: none; }
summary > :deep(svg) { flex: none; margin-block-start: calc((1lh - 1em) / 2); color: var(--ui-muted); transition: rotate var(--ui-duration-move) var(--ui-ease); }
[dir="rtl"] summary > :deep(svg) { scale: -1 1; }
summary > span { min-inline-size: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
summary:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: -2px; }
details[open] > summary > :deep(svg) { rotate: 90deg; }
details[open] > summary > span { white-space: normal; }
/* It stays where it was, struck out, and can come back: nothing moves under the pointer. */
li[data-left] .ui-feedback-details__line { color: var(--ui-muted); text-decoration: line-through; }
pre { margin: 0; font-size: var(--ui-text-xs); white-space: pre-wrap; overflow-wrap: anywhere; }
details > pre { padding-block: var(--ui-space-1); color: var(--ui-ink-2); }
.ui-feedback-details__raw { position: relative; }
.ui-feedback-details__raw > pre { max-block-size: 16rem; padding: var(--ui-space-3); padding-inline-end: var(--ui-space-12); overflow: auto; border-radius: var(--ui-radius-sm); background: var(--ui-surface-2); }
.ui-feedback-details__raw > :deep(button) { position: absolute; inset-block-start: var(--ui-space-1); inset-inline-end: var(--ui-space-1); }
</style>
