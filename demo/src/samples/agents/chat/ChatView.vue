<script setup lang="ts">
// The chat: the conversations, the one that is open, and beside it a document it brought about or the
// source an answer stands on. On a phone these are three screens.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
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
import { docsOf } from '../rules/chat'
import { useReading, useStore } from '../store'
import { dropStrays } from './along'
import DocumentPane from './DocumentPane.vue'
import NewTalk from './NewTalk.vue'
import SourcePane from './SourcePane.vue'
import Talk from './Talk.vue'
import ThreadList from './ThreadList.vue'
import { useChat } from './useChat'

const { t } = useI18n()
const router = useRouter()
const { state } = useStore()
dropStrays(state.value)
const reading = useReading()
const chat = useChat()
const { thread, beginning, named, unknown } = chat
/** Beside a conversation that could not be read nothing stands. */
const opened = computed(() => (reading.missing.value ? undefined : chat.opened.value))
const panes = useTemplateRef<InstanceType<typeof Panes>>('panes')
const talk = useTemplateRef<InstanceType<typeof Talk>>('talk')
const list = useTemplateRef<InstanceType<typeof ThreadList>>('list')
const single = computed(() => panes.value?.room === 'narrow')
const nobody = computed(() => state.value.agents.length === 0)

/** What the agent has opened, not the person: they stay where they are, with what they are writing. */
const came = ref<string>()
watch(() => opened.value?.id, (now) => { if (now !== came.value) came.value = undefined })
/** Where the person is, as the address says it. */
const pane = computed<PaneName>({
  get: () => (single.value && !named.value ? 'list' : opened.value && (single.value || opened.value.id !== came.value) ? 'side' : 'main'),
  set(name) {
    // Beside each other `@close` says it: there `main` is also said when only the list over it goes.
    if (name === 'main' && single.value && opened.value) chat.close('opened')
    else if (name === 'list' && single.value) chat.close('thread')
  },
})
const sideLabel = computed(() => (opened.value?.kind === 'document' ? opened.value.doc.title : opened.value?.source.name) ?? '')

// Whatever is written in the conversation somebody looks at opens beside it; on a phone its card leads there.
const written = computed(() => (thread.value === undefined ? [] : docsOf(state.value, thread.value.id).flatMap((doc) => doc.versions.map(({ at }) => ({ doc: doc.id, at })))))
watch(() => ({ of: thread.value?.id, all: written.value }), (now, was) => {
  if (now.of !== was.of || now.all.length <= was.all.length || single.value) return
  const { doc } = now.all.reduce((last, each) => (each.at >= last.at ? each : last))
  if (opened.value?.id !== doc) came.value = doc
  void router.replace(chat.toDocument(doc))
})

/** What was chosen in the list is read now: where it lies over the conversation it goes. */
function read(): void { if (!single.value) panes.value?.open('main') }
/** Also while the list is put away. The pane that comes takes the focus to its head, then its field has it. */
function seek(): void {
  panes.value?.open('list')
  setTimeout(() => list.value?.find())
}
useShortcuts(() => t('agents.nav.chat'), () => [
  { keys: '/', label: t('agents.chat.list.find'), run: seek },
  { keys: 'n', label: t('agents.chat.list.new'), run: () => void router.push(linkTo('chat.thread', { id: 'new' })!) },
  { keys: 'r', label: t('agents.chat.keys.write'), run: () => talk.value?.focus(), when: thread.value !== undefined },
  ...(opened.value === undefined ? [] : [{ keys: 'escape' as const, label: t('agents.fleet.keys.close'), run: () => chat.close('opened') }]),
])
// A conversation that was just begun goes on in the field.
watch(() => thread.value?.id, async (now, was) => { if (was === undefined && now !== undefined && named.value) { await nextTick(); talk.value?.toField() } })
</script>

<template>
  <Page width="fill" :data-page="beginning ? 'chat.new' : named ? 'chat.thread' : 'chat.list'" :data-title="opened && thread ? `${sideLabel}, ${thread.title}` : undefined">
    <EmptyState v-if="nobody" class="alone" kind="first-use" page :title="t('agents.chat.empty.title')" :description="t('agents.chat.empty.text')" />
    <EmptyState v-else-if="unknown" class="alone" kind="not-found" page :title="t('agents.chat.unknown.title')" :description="t('agents.chat.unknown.text')"><template #action><Button :to="linkTo('chat')!">{{ t('agents.chat.unknown.back') }}</Button></template></EmptyState>
    <Panes
      v-else ref="panes" v-model="pane" over="list" covers="opened" remember="tillerway.chat"
      :list="{ label: t('agents.chat.list.label'), size: 17, min: 14, max: 26, folds: true }" :main="{ label: thread?.title ?? t('agents.chat.new.title'), min: 26, bare: true, of: thread?.id ?? 'new' }"
      :side="opened ? { label: sideLabel, of: opened.id, size: 30, min: 21, max: 48, closes: true } : undefined" @close="chat.close('opened')"
    >
      <template #list><ThreadList ref="list" :chat="chat" :reading="reading" :alone="single && !named" @open="read" /></template>
      <template #main><NewTalk v-if="beginning" :chat="chat" /><Talk v-else-if="thread" ref="talk" :key="thread.id" :thread="thread" :chat="chat" :reading="reading" /></template>
      <template v-if="opened && thread" #side>
        <template v-if="reading.loading.value"><PaneHead :level="single ? 1 : 2" :title="sideLabel" /><Skeleton :lines="6" /></template>
        <DocumentPane v-else-if="opened.kind === 'document'" :key="opened.id" :opened="opened" :thread="thread" :chat="chat" :alone="single" />
        <SourcePane v-else :opened="opened" :thread="thread" :chat="chat" :alone="single" />
      </template>
    </Panes>
  </Page>
</template>

<style scoped>
.alone { padding: var(--ui-space-8) var(--ui-page-p); }
</style>
