<script setup lang="ts">
// The description of an issue: prose as Markdown, its boxes as real ones that can be ticked here.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Checkbox from '../../../../../ui/Checkbox/Checkbox.vue'
import MarkdownView from '../../../../../ui/blocks/Markdown/MarkdownView.vue'
import { useCommands } from '../commands'
import type { Issue } from '../model'
import { partsOf } from './text'

const props = defineProps<{ issue: Pick<Issue, 'id' | 'title' | 'text'> }>()
const { t } = useI18n()
const { toggleTask } = useCommands()
const parts = computed(() => partsOf(props.issue.text ?? ''))
const ticked = (tasks: readonly { done: boolean }[]): number => tasks.filter(({ done }) => done).length
</script>

<template>
  <div class="text">
    <template v-for="(part, at) in parts" :key="at">
      <MarkdownView v-if="part.kind === 'prose'" :source="part.source" />
      <section v-else class="tasks">
        <h3 v-if="part.heading">{{ part.heading }} <span class="count">{{ t('projects.issue.done', { done: ticked(part.tasks), all: part.tasks.length }) }}</span></h3>
        <Checkbox v-for="task in part.tasks" :key="task.index" :model-value="task.done" :label="task.text" :name="`task-${task.index}`" data-action="toggleTask" @update:model-value="toggleTask(issue, task.index, task)" />
      </section>
    </template>
  </div>
</template>

<style scoped>
.text { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-4); }
.text :deep(.ui-markdown) { max-width: var(--ui-measure); }
/* All headings as high as that over the boxes: they are parts of one page. */
.text :deep([data-rank]) { font-size: var(--ui-text-md); }
/* A column is as wide as its longest word; the table scrolls. */
.text :deep(:is(th, td)) { overflow-wrap: normal; }
.tasks { display: grid; justify-items: start; gap: var(--ui-space-1); }
h3 { display: flex; align-items: baseline; gap: var(--ui-space-3); margin-block-end: var(--ui-space-1); font-size: var(--ui-text-md); }
.count { color: var(--ui-muted); font-family: var(--ui-font-sans); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); letter-spacing: normal; }
</style>
