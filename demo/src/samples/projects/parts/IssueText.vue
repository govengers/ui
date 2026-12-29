<script setup lang="ts">
// The description of an issue: prose as Markdown, its boxes as real ones that can be ticked here. A tick
// stands at once, and says what the box shall be: pressed twice, it is as it was.
import { computed, reactive, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Checkbox from '../../../../../ui/Checkbox/Checkbox.vue'
import MarkdownView from '../../../../../ui/blocks/Markdown/MarkdownView.vue'
import { useCommands } from '../commands'
import type { Issue } from '../model'
import type { Task } from '../rules/issues'
import { useLevel } from './level'
import { partsOf, titled } from './text'

const props = defineProps<{ issue: Pick<Issue, 'id' | 'title' | 'text'> }>()
const { t } = useI18n()
const level = useLevel()
const { tickTask } = useCommands()
const parts = computed(() => partsOf(props.issue.text ?? ''))
type Box = Task & { index: number }
/** What the boxes shall be until the text says so, too. */
const wanted = reactive(new Map<string, boolean>())
const keyOf = ({ index, text }: Box): string => `${props.issue.id} ${index} ${text}`
const isDone = (task: Box): boolean => wanted.get(keyOf(task)) ?? task.done
const follow = (): void => parts.value.forEach((part) => part.kind === 'tasks' && part.tasks.forEach((task) => { if (isDone(task) === task.done) wanted.delete(keyOf(task)) }))
watch(parts, follow)
async function tick(task: Box): Promise<void> {
  const [key, done] = [keyOf(task), !isDone(task)]
  wanted.set(key, done)
  const isRefused = await tickTask(props.issue, task.index, { text: task.text, done }) === undefined
  if (isRefused && wanted.get(key) === done) wanted.delete(key)
  follow()
}
const ticked = (tasks: readonly Box[]): number => tasks.filter(isDone).length
</script>

<template>
  <div class="text">
    <template v-for="(part, at) in parts" :key="at">
      <MarkdownView v-if="part.kind === 'prose'" :source="part.source" :heading-level="level" />
      <section v-else class="tasks">
        <component :is="`h${level}`" v-if="part.heading" class="heading">{{ part.heading }} <span class="count">{{ t('projects.issue.done', { done: ticked(part.tasks), all: part.tasks.length }) }}</span></component>
        <Checkbox v-for="task in part.tasks" :key="task.index" :model-value="isDone(task)" :label="titled(task.text)" :name="`task-${task.index}`" data-action="tickTask" @update:model-value="tick(task)" />
      </section>
    </template>
  </div>
</template>

<style scoped>
.text { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-4); }
.text :deep(.ui-markdown) { max-width: var(--ui-measure); }
/* All headings as high as that over the boxes: they are parts of one page. */
.text :deep([data-rank]) { font-size: var(--ui-text-md); }
.tasks { display: grid; justify-items: start; gap: var(--ui-space-1); }
.heading { display: flex; align-items: baseline; gap: var(--ui-space-3); margin-block-end: var(--ui-space-1); font-size: var(--ui-text-md); }
.count { color: var(--ui-muted); font-family: var(--ui-font-sans); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); letter-spacing: normal; }
</style>
