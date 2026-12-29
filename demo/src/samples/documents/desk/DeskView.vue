<script setup lang="ts">
// The desk, where the day begins: the pile, the page of what lies on top, the decision about it. All
// three stand side by side when there is room; with less the pile is a number over the page that opens,
// and on a phone the pile is a page of its own with the decision under the document.
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef, watch, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute } from 'vue-router'
import Banner from '../../../../../ui/Banner/Banner.vue'
import DropOverlay from '../../../../../ui/blocks/FileUpload/DropOverlay.vue'
import { useMarkLink } from '../../../../../ui/blocks/PageViewer/pages'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader, { type PageAction } from '../../../../../ui/PageHeader/PageHeader.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import Panes, { type PaneName } from '../../../../../ui/Panes/Panes.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import Tabs from '../../../../../ui/Tabs/Tabs.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { errorText } from '../../../../../ui/submit'
import { documentAt } from '../document/address'
import DocumentPages from '../parts/DocumentPages.vue'
import { takes, useFiles } from '../parts/files'
import { marksOf } from '../parts/found'
import { useRoom, useWidth } from '../parts/panes'
import { providePlace } from '../parts/place'
import UploadRows from '../parts/UploadRows.vue'
import { addressOf, docOf, halves } from './address'
import DecisionPane from './DecisionPane.vue'
import DeskList from './DeskList.vue'
import { room as beside, size } from './panes'
import PileStep from './PileStep.vue'
import { useDecisions } from './useDecisions'
import { useDesk } from './useDesk'

const { t } = useI18n()
const route = useRoute()
const page = useTemplateRef<InstanceType<typeof Page>>('page')
const room = useRoom(computed(() => (page.value?.$el as HTMLElement | undefined) ?? null), beside)
const narrow = computed(() => room.value === 'narrow')

// ---- one decision, then the next: the keyboard stands on its name, and a second press is not meant for it ----
const heading = useTemplateRef<HTMLElement>('heading')
const settled = ref(true)
let timer: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => clearTimeout(timer))
function wait(): void {
  settled.value = false
  clearTimeout(timer)
  timer = setTimeout(() => { settled.value = true }, 400)
}
async function arrive(): Promise<void> {
  wait()
  await nextTick()
  const name = heading.value ?? document.querySelector<HTMLElement>('main :is([data-pane="main"] .ui-pane-head__title, h1)')
  name?.setAttribute('tabindex', '-1')
  name?.focus({ preventScroll: true })
}
const { read, folders, all, half, items, current, row, position, gone, away, goOn, close, step, decided, undone, arrived } = useDesk(() => narrow.value, () => void arrive())
/** Each time a document opens its decision is another one, also of the same document. */
let opened = 0
watch(() => current.value?.document.id, () => { opened += 1 }, { flush: 'sync' })
const decisions = useDecisions({ decided, undone, place: (id) => (current.value?.document.id === id ? opened : undefined) })
const left = computed(() => t('documents.desk.left', { n: all.value.length }, all.value.length))
/** On a phone the pile, or what is open from it: the address knows before the rows are here. */
const pane = computed<PaneName>({ get: () => (current.value === undefined && docOf(route) === undefined ? 'list' : 'main'), set: (to) => { if (narrow.value && to === 'list') close() } })
/** Back in the pile one stands at the document one comes from. */
const list = useTemplateRef<{ focus(id: string): void }>('list')
watch(current, async (now, was) => {
  if (!narrow.value || now !== undefined || was === undefined) return
  await nextTick()
  await nextTick()
  list.value?.focus(was.document.id)
}, { flush: 'post' })
const waiting = computed(() => read.data.value === undefined && !read.error.value)

// ---- what the application has found lies marked on the page from the first moment ----
const link = useMarkLink()
const decision = useTemplateRef<InstanceType<typeof DecisionPane>>('decision')
providePlace(link)
watch(() => current.value?.document.id, () => { link.lit.value = undefined })
const marks = computed(() => (current.value ? marksOf({ fields: current.value.document.fields, changes: current.value.changes, checks: current.value.checks }, t) : []))
const version = computed(() => current.value && { ...current.value.document, id: `${current.value.document.id}/${current.value.document.version}` })

// ---- for ten seconds the last answer can be taken back: that lies over the page, not over the reasons for the next one ----
const aside = computed(() => (decision.value?.$el as HTMLElement | undefined)?.closest<HTMLElement>('[data-pane="side"]') ?? null)
const asideWidth = useWidth(aside)
watchEffect((onCleanup) => {
  if (aside.value === null) return
  const { style } = document.documentElement
  style.setProperty('--ui-toast-dock', `${asideWidth.value}rem`)
  // There it has no Buttons to stand above.
  style.setProperty('--ui-toast-lift', '0px')
  onCleanup(() => { for (const name of ['--ui-toast-dock', '--ui-toast-lift']) style.removeProperty(name) })
}, { flush: 'post' })

const { uploads, coming, pick } = useFiles(() => undefined, ({ id }) => arrived(id))

const tabs = computed(() => halves.map((value) => ({ value, label: t(`documents.desk.${value}`), ...(read.data.value === undefined ? {} : { count: value === 'all' ? all.value.length : all.value.filter(({ task }) => task === value).length }), to: addressOf(route, { show: value }) })))
const actions = computed<PageAction[]>(() => [{ label: t('documents.desk.upload'), icon: 'upload', action: 'uploadDocument', loading: uploads.busy.value, run: pick }])
const nothing = computed(() => {
  if (half.value !== 'all' && all.value.length > 0) return { title: t(half.value === 'approve' ? 'documents.desk.emptyApprove' : 'documents.desk.emptyFile'), text: t(half.value === 'approve' ? 'documents.desk.emptyApproveHint' : 'documents.desk.emptyFileHint') }
  const next = read.data.value?.next
  return { title: t('documents.desk.empty'), text: next ? t('documents.desk.emptyNext', { person: next.person.name, n: next.count }, next.count) : t('documents.desk.emptyAll') }
})

/** The arrow keys belong to the pages while they have the focus. */
const inPages = ref(false)
const moves = computed(() => {
  const when = items.value.length > 1 && !inPages.value
  return [
    { keys: ['j', 'arrowdown'] as const, label: t('documents.desk.keys.next'), run: () => step(1), when, repeat: true },
    { keys: ['k', 'arrowup'] as const, label: t('documents.desk.keys.previous'), run: () => step(-1), when, repeat: true },
  ]
})
// From anywhere on the page. The list says them itself where it stands beside the document.
for (const listed of [true, false]) useShortcuts(() => t('documents.desk.keys.group'), () => (listed === (room.value === 'medium') ? moves.value : []), { listed })
useShortcuts(() => t('documents.desk.keys.group'), () => [{ keys: 'u', label: t('documents.desk.keys.upload'), run: pick }])
</script>

<template>
  <Page ref="page" width="fill" data-page="desk">
    <DropOverlay :title="t('documents.library.dropDesk')" v-bind="takes" @files="uploads.add($event)" />
    <PageHeader :title="t('documents.desk.title')" :actions="actions" :sticky="false">
      <template v-if="!narrow" #actions><Tabs :items="tabs" :model-value="half" size="sm" :label="t('documents.desk.waiting')" /></template>
      <template v-if="narrow" #tabs><Tabs :items="tabs" :model-value="half" :label="t('documents.desk.waiting')" /></template>
    </PageHeader>
    <EmptyState v-if="read.error.value && !read.data.value" kind="failed" :title="t('documents.desk.failed')" :description="errorText(read.error.value, t)"><template #action><Button @click="read.retry()">{{ t('ui.retry') }}</Button></template></EmptyState>
    <Banner v-else-if="read.error.value" variant="danger">{{ t('documents.desk.stale') }} {{ errorText(read.error.value, t) }}<template #action><Button size="sm" @click="read.retry()">{{ t('ui.retry') }}</Button></template></Banner>
    <UploadRows v-if="coming.length > 0" :uploads="uploads" :entries="coming" />

    <EmptyState v-if="items.length === 0 && read.data.value" class="nothing" kind="all-clear" :title="nothing.title" :description="nothing.text">
      <template v-if="half !== 'all' && all.length > 0" #action><Button :to="addressOf(route, { show: 'all' })">{{ t('documents.desk.showRest', { n: all.length }, all.length) }}</Button></template>
    </EmptyState>
    <!-- One at a time on a phone, whatever the panes themselves would find room for: the decision is not a pane there. -->
    <Panes
      v-else-if="waiting || items.length > 0" v-model="pane" covers="opened" remember="aktenried.desk"
      :list="room === 'medium' ? undefined : { label: t('documents.desk.waiting'), size: size.list, min: 16 }"
      :main="{ label: current?.document.title ?? t('documents.desk.title'), min: narrow ? 100 : size.main, bare: true, of: current?.document.id }"
      :side="narrow || away ? undefined : { label: t('documents.desk.decision'), size: size.side, min: 18, max: 30, of: current?.document.id }"
    >
      <template v-if="room !== 'medium'" #list><DeskList ref="list" v-model="row" :items="items" :of="half" :alone="narrow" :loading="waiting" /></template>
      <template #main>
        <!-- Whom it is from stands on the paper under it: both lines are for the name. -->
        <PaneHead v-if="narrow && current" :level="1" :title="current.document.title" />
        <!-- Without the pile beside it a line of its own: name and way to the next one do not share the line of the tools. -->
        <PaneHead v-else-if="room === 'medium' && current" :title="current.document.title" :subtitle="current.document.from">
          <template #title><RouterLink :to="documentAt(current.document.id)" class="name">{{ current.document.title }}</RouterLink><span class="ui-visually-hidden">, {{ left }}</span></template>
          <template #actions><PileStep v-model="row" :items="items" :of="half" :position="position" @step="step" /></template>
        </PaneHead>
        <EmptyState v-if="away" class="away" kind="not-found" :title="t('documents.desk.away')" :description="t('documents.desk.awayHint')">
          <template #action><Button variant="primary" @click="goOn">{{ t('documents.desk.goNext') }}</Button><Button :to="documentAt(away)">{{ t('documents.desk.openDocument') }}</Button></template>
        </EmptyState>
        <DocumentPages
          v-else-if="current || !narrow" class="pages" :class="{ headed: room === 'wide' }" :title="current?.document.title ?? ''" :version="version" :marks="marks" :link="link" :unread="current?.document.type === null" :slim="narrow" :loading="!current" main @mark="(block) => decision?.follow(block)"
          @focusin="inPages = ($event.target as HTMLElement).matches('[role=region]')" @focusout="inPages = false"
        >
          <template v-if="room === 'wide' && current" #start><h2 ref="heading" tabindex="-1"><RouterLink :to="documentAt(current.document.id)" class="name">{{ current.document.title }}</RouterLink><span class="ui-visually-hidden">, {{ left }}</span></h2></template>
        </DocumentPages>
        <DecisionPane v-if="narrow && current" ref="decision" :key="current.document.id" :item="current" :decisions="decisions" :customers="read.data.value?.customers ?? []" :folders="folders" :gone="gone" narrow :settled="settled" @early="wait" @next="goOn" />
      </template>
      <template v-if="!narrow" #side>
        <DecisionPane v-if="current" ref="decision" :key="current.document.id" :item="current" :decisions="decisions" :customers="read.data.value?.customers ?? []" :folders="folders" :gone="gone" :narrow="false" :settled="settled" @early="wait" @next="goOn" />
        <Skeleton v-else :lines="6" />
      </template>
    </Panes>
  </Page>
</template>

<style scoped>
.nothing { display: grid; place-content: center; }
.pages { flex: 1; min-block-size: 0; }
.away { padding: var(--ui-space-8) var(--ui-page-p); }
/* Beside the head of the decision: one line through both. */
.headed :deep(.ui-page-bar) { min-block-size: var(--ui-pane-head-h); }
h2 { overflow: hidden; margin: 0; font-size: var(--ui-text-md); text-overflow: ellipsis; white-space: nowrap; }
.name { color: inherit; text-decoration-line: none; }
@media (hover: hover) { .name:hover { text-decoration-line: underline; } }
h2:focus { outline: none; }
h2:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
</style>
