<script setup lang="ts">
// What can stand beside the conversation: its documents, and the source that was opened last.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Tabs, { type TabItem } from '../../../../../ui/Tabs/Tabs.vue'
import type { Thread } from '../model'
import { docsOf } from '../rules/chat'
import { useStore } from '../store'
import type { Chat } from './useChat'

const props = defineProps<{ chat: Chat; thread: Thread }>()
const { t } = useI18n()
const { state } = useStore()
const items = computed<TabItem[]>(() => {
  const opened = props.chat.opened.value
  const documents = docsOf(state.value, props.thread.id).map(({ id, title }) => ({ value: id, label: title, to: props.chat.toDocument(id) }))
  return opened?.kind === 'source' && opened.cite !== undefined ? [...documents, { value: opened.id, label: opened.source.name, to: {} }] : documents
})
</script>

<template>
  <Tabs v-if="items.length > 1" class="tabs" size="sm" :items="items" :model-value="chat.opened.value?.id" :label="t('agents.chat.document.all')" />
</template>

<style scoped>
.tabs { margin-block-end: var(--ui-space-4); }
</style>
