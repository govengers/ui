<script setup lang="ts">
// The chat: the conversations, the one that is open, and beside it a document it brought about or the
// source an answer stands on. On a phone these are three screens.
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import Panes from '../../../../../ui/Panes/Panes.vue'
import type { PaneName } from '../../../../../ui/Panes/panes'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { linkTo } from '../routes'
import { useReading, useStore } from '../store'
import DocumentPane from './DocumentPane.vue'
import NewTalk from './NewTalk.vue'
import SourcePane from './SourcePane.vue'
import Talk from './Talk.vue'
import ThreadList from './ThreadList.vue'
import { useChat } from './useChat'

const { t } = useI18n()
const router = useRouter()
const { state } = useStore()
const reading = useReading()
const chat = useChat()
const { thread, beginning, named, unknown } = chat
/** Beside a conversation that could not be read nothing stands. */
const opened = computed(() => (reading.failed.value ? undefined : chat.opened.value))
const panes = useTemplateRef<InstanceType<typeof Panes>>('panes')
const talk = useTemplateRef<InstanceType<typeof Talk>>('talk')
const single = computed(() => panes.value?.room === 'narrow')
const nobody = computed(() => state.value.agents.length === 0)

/** Where the person is, as the address says it. */
const pane = computed<PaneName>({
  get: () => (single.value && !named.value ? 'list' : opened.value ? 'side' : 'main'),
  set(name) {
    if (name === 'main' && opened.value) chat.close('opened')
    else if (name === 'list' && single.value) chat.close('thread')
  },
})
const sideLabel = computed(() => (opened.value?.kind === 'document' ? opened.value.doc.title : opened.value?.source.name) ?? '')

// Whatever an agent has just written opens beside the conversation somebody looks at; on a phone its card leads there.
watch(() => { const last = chat.path.value.at(-1)?.message; return last?.version != null && last.opens !== null ? `${last.id}:${last.opens}:${last.version}` : undefined }, (now, was) => {
  const [message, doc] = now?.split(':') ?? []
  if (doc === undefined || now === was || single.value || chat.path.value.at(-1)!.message.state !== 'writing' || message === was?.split(':')[0]) return
  void router.replace(chat.toDocument(doc))
})

useShortcuts(() => t('agents.nav.chat'), () => [
  { keys: 'n', label: t('agents.chat.list.new'), run: () => void router.push(linkTo('chat.thread', { id: 'new' })!) },
  { keys: 'r', label: t('agents.chat.keys.write'), run: () => talk.value?.focus(), when: thread.value !== undefined },
])
// A conversation that was just begun goes on in the field.
watch(() => thread.value?.id, async (now, was) => { if (was === undefined && now !== undefined && named.value) { await nextTick(); talk.value?.focus() } })
</script>

<template>
  <Page width="fill" :data-page="beginning ? 'chat.new' : named ? 'chat.thread' : 'chat.list'">
    <EmptyState v-if="nobody" class="alone" kind="first-use" page :title="t('agents.chat.empty.title')" :description="t('agents.chat.empty.text')" />
    <EmptyState v-else-if="unknown" class="alone" kind="not-found" page :title="t('agents.chat.unknown.title')" :description="t('agents.chat.unknown.text')"><template #action><Button :to="linkTo('chat')!">{{ t('agents.chat.unknown.back') }}</Button></template></EmptyState>
    <Panes
      v-else ref="panes" v-model="pane" over="list" covers="opened" remember="tillerway.chat"
      :list="{ label: t('agents.chat.list.label'), size: 17, min: 14, max: 26, folds: true }" :main="{ label: thread?.title ?? t('agents.chat.new.title'), min: 26, bare: true, of: thread?.id ?? 'new' }"
      :side="opened ? { label: sideLabel, of: opened.id, size: 30, min: 21, max: 48, closes: true } : undefined" @close="chat.close('opened')"
    >
      <template #list><ThreadList :chat="chat" :reading="reading" :alone="single && !named" /></template>
      <template #main><NewTalk v-if="beginning" :chat="chat" /><Talk v-else-if="thread" ref="talk" :key="thread.id" :thread="thread" :chat="chat" :reading="reading" /></template>
      <template v-if="opened && thread" #side>
        <template v-if="reading.loading.value"><PaneHead :title="sideLabel" /><Skeleton :lines="6" /></template>
        <DocumentPane v-else-if="opened.kind === 'document'" :key="opened.id" :opened="opened" :thread="thread" :chat="chat" />
        <SourcePane v-else :opened="opened" :thread="thread" :chat="chat" />
      </template>
    </Panes>
  </Page>
</template>

<style scoped>
.alone { padding: var(--ui-space-8) var(--ui-page-p); }
</style>
