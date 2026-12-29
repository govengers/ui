<script setup lang="ts">
// A source as it stands, with the passage an answer quotes marked and in sight, and above it the sentence
// that stands on it, so that both can be compared.
import { computed, nextTick, onMounted, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import MarkdownView from '../../../../../ui/blocks/Markdown/MarkdownView.vue'
import type { Thread } from '../model'
import { useWords } from '../parts/words'
import { passageOf } from '../rules/chat'
import DocumentTabs from './DocumentTabs.vue'
import { markPassage } from './marks'
import type { Chat, Opened } from './useChat'

const props = defineProps<{ opened: Extract<Opened, { kind: 'source' }>; thread: Thread; chat: Chat; /** Nothing stands beside it: it heads the page. */ alone: boolean }>()
const { t } = useI18n()
const { when } = useWords()
const place = computed(() => { const { source, read } = props.opened; return source.live && read !== undefined ? t('agents.chat.source.read', { at: when(read) }) : source.place })
const text = useTemplateRef<HTMLElement>('text')
async function show(): Promise<void> {
  await nextTick()
  if (text.value && props.opened.cite) markPassage(text.value, props.opened.cite.quote)?.scrollIntoView({ block: 'center' })
}
onMounted(show)
watch(() => [props.opened.id, props.opened.cite], show)
</script>

<template>
  <PaneHead :level="alone ? 1 : 2" :title="opened.source.name" :subtitle="`${place}. ${opened.source.valid}`" />
  <DocumentTabs :chat="chat" :thread="thread" />
  <figure v-if="opened.claim" class="claim"><figcaption>{{ t('agents.chat.source.claim') }}</figcaption><blockquote>{{ opened.claim }}</blockquote><p v-if="opened.cite" class="ui-visually-hidden">{{ t('agents.chat.source.quoted', { text: passageOf(opened.source, opened.cite.quote) }) }}</p></figure>
  <div ref="text" class="text"><MarkdownView :source="opened.source.text" :heading-level="alone ? 2 : 3" /></div>
</template>

<style scoped>
.claim { margin: 0 0 var(--ui-space-5); padding: var(--ui-space-3) var(--ui-space-4); border-radius: var(--ui-radius-card); background: var(--ui-surface-2); }
/* It stays under the head while the source is read: the two are compared. */
@media (min-height: 36rem) { .claim { position: sticky; z-index: 1; inset-block-start: var(--ui-pane-head-h); } }
.claim figcaption { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.claim blockquote { margin: 0; }
.text { max-inline-size: var(--ui-measure); }
.text :deep(mark), .text :deep([data-quoted]) { background: var(--ui-selected); color: var(--ui-on-selected); }
.text :deep(mark) { padding-block: 0.1em; border-radius: var(--ui-radius-sm); box-decoration-break: clone; }
@media (forced-colors: active) { .text :deep([data-quoted]) { outline: 2px solid Highlight; } }
</style>
