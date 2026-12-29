<script setup lang="ts">
// The history of an issue as Activity shows it, the oldest first, so that it ends where the next word
// is written. `except` are entries that stand somewhere else on the page already.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Activity from '../../../../../ui/blocks/Activity/Activity.vue'
import type { ActivityEntry } from '../../../../../ui/blocks/Activity/activity'
import MarkdownView from '../../../../../ui/blocks/Markdown/MarkdownView.vue'
import { to } from '../areas'
import { useDirectory } from '../directory'
import type { Entry } from '../model'
import { useWords } from '../words'
import { useLevel } from './level'

const props = withDefaults(defineProps<{ entries: readonly Entry[]; except?: readonly string[] | undefined; /** How many of the newest stand open. */ limit?: number | undefined }>(), { limit: 4 })
const { t } = useI18n()
const level = useLevel()
const { nameOf } = useDirectory()
const words = useWords()

const told = computed(() => props.entries.filter(({ id }) => !props.except?.includes(id)).map(({ id, at, by, text, change }): ActivityEntry => {
  // An issue it names is a link; the words keep its place.
  const other = change?.what === 'waits' || change?.what === 'unlinked' || change?.what === 'released' ? change : undefined
  return {
    id, at, by: nameOf(by), text: text === undefined ? undefined : words.filled(text),
    what: other ? words.change({ ...other, issue: '{object}' }) : change && words.change(change),
    object: other && { label: other.issue, to: to('issue', { params: { id: other.issue } }) },
  }
}))
</script>

<template>
  <section v-if="told.length > 0" class="history">
    <component :is="`h${level}`" class="heading">{{ t('projects.issue.history') }}</component>
    <Activity :entries="told" :limit="limit" :label="t('projects.issue.history')">
      <template #text="{ entry }"><MarkdownView class="text" :source="entry.text!" /></template>
    </Activity>
  </section>
</template>

<style scoped>
.history { display: grid; gap: var(--ui-space-3); }
.heading { font-size: var(--ui-text-md); }
/* Activity keeps the line breaks of plain text; Markdown makes its own. */
.text { white-space: normal; }
</style>
