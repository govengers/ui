<script setup lang="ts">
// The desk, where the day begins: the pile, the page of what lies on top, the decision about it. All
// three stand side by side when there is room; with less the pile becomes a line over the page, and on
// a phone it is a page of its own.
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef, watch, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute } from 'vue-router'
import Banner from '../../../../../ui/Banner/Banner.vue'
import { useMarkLink } from '../../../../../ui/blocks/PageViewer/pages'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader, { type PageAction } from '../../../../../ui/PageHeader/PageHeader.vue'
import Tabs from '../../../../../ui/Tabs/Tabs.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { errorText } from '../../../../../ui/submit'
import { documentAt } from '../document/address'
import DocumentPages from '../parts/DocumentPages.vue'
import { marksOf } from '../parts/found'
import { useRoom } from '../parts/panes'
import { providePlaceOf } from '../parts/place'
import { useFileDrop, useUpload } from '../parts/useUpload'
import { covered } from '../shell/covered'
import { addressOf, halves } from './address'
import DecisionPane from './DecisionPane.vue'
import DeskQueue from './DeskQueue.vue'
import DeskSkeleton from './DeskSkeleton.vue'
import PileStep from './PileStep.vue'
import { useDecisions } from './useDecisions'
import { useDesk } from './useDesk'

const { t } = useI18n()
const route = useRoute()
const box = useTemplateRef<HTMLElement>('box')
const room = useRoom(box)
const narrow = computed(() => room.value === 'narrow')

// ---- one decision, then the next: the keyboard stands on its name, and a second press is not meant for it ----
const heading = useTemplateRef<HTMLElement>('heading')
const settled = ref(true)
let timer: ReturnType<typeof setTimeout> | undefined
async function arrive(): Promise<void> {
  settled.value = false
  clearTimeout(timer)
  timer = setTimeout(() => { settled.value = true }, 400)
  await nextTick()
  const name = heading.value ?? document.querySelector<HTMLElement>('main h1')
  name?.setAttribute('tabindex', '-1')
  name?.focus({ preventScroll: true })
}
const { read, all, half, items, current, position, gone, open, step, decided, undone } = useDesk(() => narrow.value, () => void arrive())
const decisions = useDecisions({ decided, undone })
const left = computed(() => t('documents.desk.left', { n: all.value.length }, all.value.length))

// ---- what the application has found lies marked on the page from the first moment ----
const link = useMarkLink()
providePlaceOf(link)
watch(() => current.value?.document.id, () => { link.lit.value = undefined })
const marks = computed(() => (current.value ? marksOf({ fields: current.value.document.fields, changes: current.value.changes, checks: current.value.checks }, t) : []))

const upload = useUpload((ids) => open(ids[0]))
const over = useFileDrop((files) => void upload.add(files))

const tabs = computed(() => halves.map((value) => ({ value, label: t(`documents.desk.${value}`), ...(read.data.value === undefined ? {} : { count: value === 'all' ? all.value.length : all.value.filter(({ task }) => task === value).length }), to: addressOf(route, { show: value }) })))
const actions = computed<PageAction[]>(() => [{ label: t('documents.desk.upload'), icon: 'upload', action: 'uploadDocument', loading: upload.busy.value, run: () => upload.pick() }])
const nothing = computed(() => {
  if (half.value !== 'all' && all.value.length > 0) return { title: t(half.value === 'approve' ? 'documents.desk.emptyApprove' : 'documents.desk.emptyFile'), text: t(half.value === 'approve' ? 'documents.desk.emptyApproveHint' : 'documents.desk.emptyFileHint') }
  const next = read.data.value?.next
  return { title: t('documents.desk.empty'), text: next ? t('documents.desk.emptyNext', { person: next.person.name, n: next.count }, next.count) : t('documents.desk.emptyAll') }
})

// A document fills a phone: the areas at the bottom make room for its buttons.
watchEffect(() => { covered.value = narrow.value && current.value !== undefined })
onBeforeUnmount(() => {
  covered.value = false
  clearTimeout(timer)
})

/** The arrow keys belong to the pages while they have the focus. */
const inPages = ref(false)
const several = computed(() => items.value.length > 1 && !inPages.value)
useShortcuts(() => t('documents.desk.keys.group'), () => [
  { keys: ['j', 'arrowdown'], label: t('documents.desk.keys.next'), run: () => step(1), when: several.value, repeat: true },
  { keys: ['k', 'arrowup'], label: t('documents.desk.keys.previous'), run: () => step(-1), when: several.value, repeat: true },
  { keys: 'u', label: t('documents.desk.keys.upload'), run: () => upload.pick() },
])
</script>

<template>
  <Page width="fill" data-page="desk">
    <PageHeader v-if="narrow && current" :title="current.document.title" :back="addressOf(route, {})" :back-label="t('documents.desk.back')" :sticky="false" />
    <PageHeader v-else :title="t('documents.desk.title')" :actions="actions">
      <template v-if="!narrow" #actions><Tabs :items="tabs" :model-value="half" size="sm" :label="t('documents.desk.waiting')" /></template>
      <template v-if="narrow" #tabs><Tabs :items="tabs" :model-value="half" :label="t('documents.desk.waiting')" /></template>
    </PageHeader>
    <Banner v-if="read.error.value" variant="danger">{{ t('documents.desk.failed') }} {{ errorText(read.error.value, t) }}<template #action><Button size="sm" @click="read.retry()">{{ t('ui.retry') }}</Button></template></Banner>

    <div ref="box" class="panes" :data-room="room">
      <DeskSkeleton v-if="read.loading.value" :room="room" />
      <template v-else-if="current">
        <DeskQueue v-if="room === 'wide'" class="pile" :items="items" :current="current.document.id" />
        <DocumentPages
          class="middle" :title="current.document.title" :version="{ ...current.document, id: `${current.document.id}/${current.document.version}` }" :marks="marks" :link="link" :unread="current.document.type === null" :slim="narrow" main
          @focusin="inPages = ($event.target as HTMLElement).matches('[role=region]')" @focusout="inPages = false"
        >
          <template #start>
            <div class="lead">
              <PileStep v-if="room !== 'wide'" :items="items" :current="current" :position="position" @step="step" />
              <h2 v-if="!narrow" ref="heading" tabindex="-1"><RouterLink :to="documentAt(current.document.id)">{{ current.document.title }}</RouterLink><span class="ui-visually-hidden">, {{ left }}</span></h2>
            </div>
          </template>
        </DocumentPages>
        <DecisionPane :key="current.document.id" class="decision" :item="current" :decisions="decisions" :customers="read.data.value?.customers ?? []" :gone="gone" :narrow="narrow" :settled="settled" @next="open(undefined)" />
      </template>
      <DeskQueue v-else-if="items.length > 0" class="pile" alone :items="items" />
      <EmptyState v-else-if="read.data.value" class="nothing" icon="inbox" :title="nothing.title" :description="nothing.text">
        <template v-if="half !== 'all' && all.length > 0" #action><Button :to="addressOf(route, { show: 'all' })">{{ t('documents.desk.showRest', { n: all.length }, all.length) }}</Button></template>
      </EmptyState>
      <p v-if="over" class="drop"><Icon name="upload" size="lg" />{{ t('documents.desk.drop') }}</p>
    </div>
  </Page>
</template>

<style scoped>
/* From edge to edge under the header, one line between them. */
.panes { position: relative; display: grid; grid-template-rows: minmax(0, 1fr); margin: 0 calc(-1 * var(--ui-page-p)) calc(-1 * var(--ui-page-p)); border-block-start: 1px solid var(--ui-border); }
/* Where a look draws the header as a band of its own, no strip of the ground between the two. */
.ui-page-header + .panes { margin-block-start: calc(-1 * var(--ui-header-lift)); }
.panes[data-room="wide"] { grid-template-columns: 18rem minmax(0, 1fr) 21rem; }
.panes[data-room="medium"] { grid-template-columns: minmax(0, 1fr) 21rem; }
.panes[data-room="narrow"]:has(> .decision) { grid-template-rows: minmax(0, 1fr) auto; }
.panes > .nothing { grid-column: 1 / -1; place-self: center; }
.pile { position: relative; overflow: auto; padding: var(--ui-space-4) var(--ui-space-2); background: var(--ui-surface); }
.middle { border-inline: 1px solid var(--ui-border); }
[data-room="medium"] .middle { border-inline-start: 0; }
[data-room="narrow"] .middle { border: 0; }
.lead { display: flex; align-items: center; gap: var(--ui-space-2); }
h2 { overflow: hidden; margin: 0; font-size: var(--ui-text-md); text-overflow: ellipsis; white-space: nowrap; }
h2 > a { color: inherit; text-decoration-line: none; }
@media (hover: hover) { h2 > a:hover { text-decoration-line: underline; } }
h2:focus { outline: none; }
h2:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
.drop { position: absolute; inset: var(--ui-space-3); z-index: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--ui-space-2); margin: 0; border: 2px dashed var(--ui-accent); border-radius: var(--ui-radius-card); background: color-mix(in srgb, var(--ui-accent-soft) 92%, transparent); color: var(--ui-on-accent-soft); font-size: var(--ui-text-lg); pointer-events: none; }
</style>
