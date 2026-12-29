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
import FeedbackLine from './FeedbackLine.vue'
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
      <li v-for="(entry, index) in snapshot.entries" :key="index" :data-left="left.has(index) || undefined">
        <FeedbackLine :entry="entry" class="ui-feedback-details__entry" />
        <Button size="sm" variant="ghost" :label="t(left.has(index) ? 'ui.putBack' : 'ui.leaveOut')" :aria-label="named(left.has(index), lineOf(entry, t('ui.noAnswer')).line)" @click="emit('leave', index, !left.has(index))"><template #icon><Icon :name="left.has(index) ? 'undo-2' : 'x'" /></template></Button>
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
.ui-feedback-details__entry { grid-column: span 2; }
/* It stays where it was, struck out, and can come back: nothing moves under the pointer. */
li[data-left] :is(.ui-feedback-details__line, .ui-feedback-details__entry) { color: var(--ui-muted); text-decoration: line-through; }
pre { margin: 0; font-size: var(--ui-text-xs); white-space: pre-wrap; overflow-wrap: anywhere; }
.ui-feedback-details__raw { position: relative; }
.ui-feedback-details__raw > pre { max-block-size: 16rem; padding: var(--ui-space-3); padding-inline-end: var(--ui-space-12); overflow: auto; border-radius: var(--ui-radius-sm); background: var(--ui-surface-2); }
.ui-feedback-details__raw > :deep(button) { position: absolute; inset-block-start: var(--ui-space-1); inset-inline-end: var(--ui-space-1); }
</style>
