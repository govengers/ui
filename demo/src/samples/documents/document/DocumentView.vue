<script setup lang="ts">
// One document: its pages in the middle, and beside them what it is, how it came to be, who decides
// and what happened. Both know of each other: a value lights its place, a pin its note. On a phone the
// page has the screen, and the rest opens over it.
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef, watch, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useLive } from '@/api/vue'
import ActionBar from '../../../../../ui/ActionBar/ActionBar.vue'
import Banner from '../../../../../ui/Banner/Banner.vue'
import { useMarkLink } from '../../../../../ui/blocks/PageViewer/pages'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import Panes from '../../../../../ui/Panes/Panes.vue'
import Sheet from '../../../../../ui/Sheet/Sheet.vue'
import { ariaKeys, useShortcuts } from '../../../../../ui/shortcuts'
import { errorText, useSubmit } from '../../../../../ui/submit'
import AskDialog from '../approvals/AskDialog.vue'
import SendBackDialog from '../desk/SendBackDialog.vue'
import { useDecisions } from '../desk/useDecisions'
import { pathOf } from '../model/folders'
import { me, personOf } from '../model/people'
import type { Id, Note } from '../model/types'
import { hasPage } from '../papers'
import AnswerButtons from '../parts/AnswerButtons.vue'
import DocumentPages from '../parts/DocumentPages.vue'
import HandOverDialog from '../parts/HandOverDialog.vue'
import { useRoom } from '../parts/panes'
import { providePlace, useWayToPage } from '../parts/place'
import ShareDialog from '../sharing/ShareDialog.vue'
import { covered, useHome } from '../shell/frame'
import { useWords } from '../words'
import { live } from '../world'
import { tabs, type DocumentTab } from './address'
import DocumentPanel from './DocumentPanel.vue'
import DocumentStatus from './DocumentStatus.vue'
import DocumentTabs from './DocumentTabs.vue'
import InForce from './InForce.vue'
import NewVersionDialog from './NewVersionDialog.vue'
import RenameDialog from './RenameDialog.vue'
import { useActions } from './useActions'
import { useDocument } from './useDocument'

const props = defineProps<{ id: Id }>()
const { t } = useI18n()
const router = useRouter()
const words = useWords()

const box = useTemplateRef<HTMLElement>('box')
const room = useRoom(box)
const narrow = computed(() => room.value === 'narrow')
/** On a phone: what is known of it lies over the page. */
const panel = ref(false)

const of = useDocument(() => props.id)
const { tab, find, page, note: asked } = of.address
const { read, data, version, newer, since, draft, marks } = of
const link = useMarkLink()
/** The question is about the current version, and so are the places it names: with an older one on the screen that one comes first. */
const place = providePlace(link, () => {
  if (tab.value !== 'approval' || data.value?.task == null || actions.older.value === undefined) return undefined
  of.show(data.value.document.version)
  // Another version begins at its first page: the place comes after that.
  return nextTick().then(() => nextTick())
})

// ---- what one does with it ----
const decisions = useDecisions({ decided: () => undefined, undone: () => undefined, place: (id) => (id === props.id ? 'page' : undefined) })
/** What waits for an answer. A version that has come meanwhile is answered for by whoever has seen it. */
const task = computed(() => (newer.value === undefined ? data.value?.task ?? undefined : undefined))
const approval = useSubmit(() => decisions.approve(task.value!))
const actions = useActions(() => data.value, () => version.value, { approve: () => void approval.submit(), deciding: () => approval.busy.value, asked: () => task.value !== undefined, apart: () => narrow.value })
const dialog = (name: NonNullable<typeof actions.open.value>) => computed({ get: () => actions.open.value === name, set: (open) => { actions.open.value = open ? name : undefined } })
const [asking, sendingBack, handingOver, adding, sharing, renaming] = [dialog('ask'), dialog('sendBack'), dialog('handOver'), dialog('newVersion'), dialog('share'), dialog('rename')]

// ---- the way up: the folder it lies in, or the desk while it has none ----
const folders = useLive(live.folders)
useHome(() => data.value?.document)
const trail = computed(() => {
  const document = data.value?.document
  if (document?.folder === null) return undefined
  const path = document === undefined ? [] : pathOf(folders.data.value ?? [], document.folder)
  return [{ label: t('documents.shell.nav.library'), to: { name: 'library' } }, ...path.map(({ id, name }) => ({ label: name, to: { name: 'library', params: { folder: id } } }))]
})

// ---- notes ----
const placing = ref(false)
/** A note stands on a page; of some files there is none to see. */
const canNote = computed(() => version.value !== undefined && hasPage(version.value) && data.value?.document.trashedAt === null)
function put(at: Pick<Note, 'page' | 'x' | 'y' | 'block'>): void {
  draft.value = { ...at, text: draft.value?.text ?? '', version: version.value!.number, number: draft.value?.number ?? Math.max(0, ...data.value!.notes.map(({ number }) => number)) + 1 }
  open('activity')
}
function open(which: DocumentTab): void {
  tab.value = which
  panel.value = narrow.value
}
const { toPage, arrived } = useWayToPage(place, panel)
/** Where the entry of a place stands: in the tab that is open when that has it. The name of the sender on the page belongs to none. */
function tabWith(id: string): DocumentTab | undefined {
  const { task: asked, notes, document } = data.value!
  if (notes.some((note) => note.id === id)) return 'activity'
  const changed = version.value?.changes?.list.some(({ block }) => block === id) === true
  const inQuestion = asked !== null && (changed || asked.checks.some(({ lines = [] }) => lines.some(({ block }) => block === id)))
  if (tab.value === 'approval' ? inQuestion : tab.value === 'versions' && changed) return tab.value
  if (document.fields.some(({ anchor }) => anchor === id)) return 'details'
  return inQuestion ? 'approval' : changed ? 'versions' : undefined
}
/** A pin was pressed, or a place that was read or changed: its entry has the focus, on a phone in the panel over the page. */
async function toEntry(id: string): Promise<void> {
  const which = tabWith(id)
  if (which === undefined) return
  open(which)
  await nextTick()
  link.follow(id)
}
// A link to a note opens at its pin.
watch(() => [asked.value, version.value?.number] as const, ([note, number]) => {
  if (note !== undefined && number !== undefined) void nextTick(() => link.show(note))
}, { immediate: true })
watch(() => version.value?.id, () => { placing.value = false })

// A note that was put away: on to the pages, where its pin stood.
watch(draft, (now, was) => {
  if (was !== undefined && now === undefined) void nextTick(() => { if (document.activeElement === document.body) box.value?.querySelector<HTMLElement>('[role="region"]')?.focus({ preventScroll: true }) })
}, { flush: 'post' })

const compare = (from: number, to: number): void => void router.push({ name: 'compare', params: { id: props.id }, query: { from, to } })
const before = computed(() => data.value?.versions.find(({ number }) => number < version.value!.number)?.number)
const missing = computed(() => (read.error.value as { status?: number } | undefined)?.status === 404)
/** While the place of a note is being chosen, whoever types already means the note: an A in it approves nothing. */
const free = computed(() => actions.open.value === undefined && !panel.value && !placing.value)
/** A letter answers for what is on the screen, once; for another version there is the button that names it. */
const answering = computed(() => free.value && task.value !== undefined && actions.older.value === undefined && !approval.busy.value)
useShortcuts(() => t('documents.document.keys.group'), () => (data.value === undefined ? [] : [
  { keys: 'n', label: t('documents.document.keys.note'), run: () => { placing.value = true }, when: free.value && canNote.value },
  { keys: 'v', label: t('documents.document.keys.versions'), run: () => open('versions'), when: free.value },
  { keys: 'c', label: t('documents.document.keys.compare'), run: () => compare(before.value!, version.value!.number), when: free.value && before.value !== undefined },
  { keys: 'a', label: t('documents.document.keys.approve'), run: () => void approval.submit(), when: answering.value },
  { keys: 'r', label: t('documents.document.keys.sendBack'), run: () => { sendingBack.value = true }, when: answering.value },
]))

// The document fills a phone: the areas at the bottom make room for what belongs to it.
watchEffect(() => { covered.value = narrow.value })
onBeforeUnmount(() => { covered.value = false })
</script>

<template>
  <Page width="fill" data-page="document">
    <EmptyState v-if="missing" kind="not-found" page :title="t('documents.document.notFound', { id })" :description="t('documents.document.notFoundText')"><template #action><Button :to="{ name: 'desk' }">{{ t('documents.document.toDesk') }}</Button></template></EmptyState>
    <template v-else>
      <PageHeader :title="data?.document.title ?? id" :trail="trail" :back="trail ? undefined : { name: 'desk' }" :back-label="t('documents.document.desk')" :sticky="false" :actions="actions.list.value" :loading="read.loading.value && !data ? 'title' : false">
        <template v-if="data" #status><DocumentStatus :data="data" /></template>
        <template v-if="data && data.document.inForce !== null" #subtitle><InForce :document="data.document" :version="data.document.inForce" /></template>
      </PageHeader>
      <EmptyState v-if="read.error.value && !data" kind="failed" :title="t('documents.document.failed')" :description="errorText(read.error.value, t)"><template #action><Button @click="read.retry()">{{ t('ui.retry') }}</Button></template></EmptyState>
      <Banner v-else-if="read.error.value" variant="danger">{{ t('documents.document.stale') }} {{ errorText(read.error.value, t) }}<template #action><Button size="sm" @click="read.retry()">{{ t('ui.retry') }}</Button></template></Banner>
      <Banner v-if="approval.error.value" variant="danger">{{ approval.error.value }}</Banner>

      <div v-if="data || !read.error.value" ref="box" class="document" :data-narrow="narrow || undefined">
        <Panes :main="{ label: t('documents.parts.pages', { title: data?.document.title ?? '' }), bare: true }" :side="narrow ? undefined : { label: t('documents.document.panel'), size: 22, min: 18, max: 34, bare: true }" remember="aktenried.document">
          <template #main>
            <DocumentPages v-model:placing="placing" v-model:query="find" v-model:page="page" :title="data?.document.title ?? ''" :version="version" :marks="marks" :link="link" :from="of.address.block.value" :unread="data?.document.type === null" main :loading="!data" @mark="toEntry" @place="put">
              <template v-if="data && version && (data.document.trashedAt || version.number !== data.document.version)" #lead>
                <Banner v-if="data.document.trashedAt" variant="warning">{{ t('documents.document.trashed', { when: words.since(data.document.trashedAt) }) }}<template #action><Button size="sm" data-action="restoreDocuments" @click="actions.restore()">{{ t('documents.document.restore') }}</Button></template></Banner>
                <Banner v-else variant="info">
                  {{ t(newer !== undefined ? 'documents.document.newer' : version.number === data.document.inForce ? 'documents.document.olderInForce' : 'documents.document.older', { n: version.number, all: data.document.version }) }}
                  <template v-if="since">{{ since.list.length === 0 ? t('documents.document.olderSame') : t('documents.document.olderChanged', { n: since.list.length }, since.list.length) }}</template>
                  <template #action><Button v-if="since && since.list.length > 0" size="sm" variant="ghost" @click="compare(version.number, data.document.version)">{{ t('documents.document.compare') }}</Button><Button size="sm" @click="of.show(data.document.version)">{{ t('documents.document.toCurrent', { n: data.document.version }) }}</Button></template>
                </Banner>
              </template>
              <template #tools><Button v-if="canNote" size="sm" variant="ghost" :aria-pressed="placing" :aria-keyshortcuts="ariaKeys('n')" @click="placing = !placing"><template #icon><Icon name="message-square" /></template>{{ t('documents.document.note.tool') }}</Button></template>
            </DocumentPages>
          </template>
          <template v-if="!narrow" #side>
            <div class="beside"><DocumentTabs v-model="tab" class="tabs" :versions="data?.versions.length" /><DocumentPanel class="body" :of="of" :link="link" :tab="tab" @ask="asking = true" /></div>
          </template>
        </Panes>
        <div v-if="narrow && data" class="foot document-foot">
          <nav class="four" :aria-label="t('documents.document.panel')"><Button v-for="each in tabs" :key="each" variant="ghost" size="sm" aria-haspopup="dialog" @click="open(each)">{{ t(`documents.document.tabs.${each}`) }}</Button></nav>
          <ActionBar v-if="task" :sticky="false">
            <AnswerButtons :approve="actions.approveLabel.value" :busy="approval.busy.value" @approve="approval.submit" @send-back="sendingBack = true" />
          </ActionBar>
        </div>

        <Sheet v-if="narrow" v-model="panel" :title="t('documents.document.panel')" :error="approval.error.value" @close="arrived">
          <template #header><DocumentTabs v-model="tab" :versions="data?.versions.length" /></template>
          <DocumentPanel :of="of" :link="link" :tab="tab" @ask="asking = true" @shown="toPage" />
          <!-- Whoever has read there who else has to agree answers there. -->
          <template v-if="task && tab === 'approval'" #actions><AnswerButtons :approve="actions.approveLabel.value" :busy="approval.busy.value" @approve="approval.submit" @send-back="sendingBack = true" /></template>
        </Sheet>
        <template v-if="data">
          <AskDialog v-model="asking" :document="data.document" @asked="open('approval')" />
          <NewVersionDialog v-model="adding" :data="data" @added="of.show" />
          <ShareDialog v-model="sharing" :documents="[{ id: data.document.id, title: data.document.title, version: actions.older.value ?? data.document.version, older: actions.older.value !== undefined }]" />
          <RenameDialog v-model="renaming" :document="data.document" />
          <SendBackDialog v-model="sendingBack" :item="task" :send-back="decisions.sendBack" />
          <HandOverDialog v-model="handingOver" :route="task?.route ?? undefined" :from="personOf(me)" :hand-over="decisions.handOver" />
        </template>
      </div>
    </template>
  </Page>
</template>

<style>
:root:has(.document-foot) { --ui-toast-lift: calc(var(--ui-control-h) + 2 * var(--ui-space-3)); }
:root:has(.document-foot .ui-action-bar) { --ui-toast-lift: calc(2 * var(--ui-control-h) + 4 * var(--ui-space-3)); }
</style>

<style scoped>
/* On a phone the page has the room, not its name. */
[data-page="document"] { --ui-title-narrow: var(--ui-text-xl); }
/* From edge to edge under the header, as the desk. */
.document { position: relative; display: grid; grid-template-rows: minmax(0, 1fr) auto; margin: 0 calc(-1 * var(--ui-page-p)) calc(-1 * var(--ui-page-p)); border-block-start: 1px solid var(--ui-border); }
.ui-page-header + .document { margin-block-start: calc(-1 * var(--ui-header-lift)); }
.beside { display: flex; flex-direction: column; block-size: 100%; }
/* As high as the tools of the pages beside them. */
.tabs { flex: none; padding: calc(var(--ui-space-4) + var(--ui-border-width)) var(--ui-space-5) 0; }
.body { --_edge: var(--ui-space-5); --_top: var(--ui-space-4); flex: 1; min-block-size: 0; overflow: auto; padding: var(--_top) var(--_edge) var(--ui-space-6); }
.foot { border-block-start: 1px solid var(--ui-divider); background: var(--ui-surface); padding-inline: var(--ui-page-p); }
.four { display: flex; flex-wrap: wrap; justify-content: space-between; margin-inline: calc(-1 * var(--ui-space-3)); padding-block: var(--ui-space-2); }
</style>
