<script setup lang="ts">
// Every file of your conversations: find one, see what it shows, send it on. The list and the picture
// of the marked one stand side by side; with less room a press shows it large.
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import FilterBar from '../../../../../ui/FilterBar/FilterBar.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import Panes from '../../../../../ui/Panes/Panes.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import Tabs from '../../../../../ui/Tabs/Tabs.vue'
import { useTab } from '../../../../../ui/Tabs/tabs'
import type { TableSort } from '../../../../../ui/Table/Table.vue'
import { textIn, useAddress } from '../../../../../ui/address'
import FacetFilter from '../../../../../ui/blocks/FacetFilter/FacetFilter.vue'
import { chipText, fromQuery, type FacetClause, type FacetDefinition } from '../../../../../ui/blocks/FacetFilter/facets'
import DropOverlay from '../../../../../ui/blocks/FileUpload/DropOverlay.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { byVersion, filesOf, findFiles, ofKind, postedIn } from '../derive/files'
import FileDetails from '../parts/FileDetails.vue'
import FileDialogs from '../parts/FileDialogs.vue'
import FilesLarge from '../parts/FilesLarge.vue'
import { useFileWork } from '../parts/fileWork'
import { chosen, personFacet, placeFacet, timeFacet, timeOf } from '../parts/narrow'
import UploadFiles from '../parts/UploadFiles.vue'
import { useLoading } from '../server'
import { state } from '../state'
import type { Id } from '../types'
import { useWords } from '../words'
import FileList from './files/FileList.vue'
import FileTable from './files/FileTable.vue'
import FileTiles from './files/FileTiles.vue'

const { t, locale } = useI18n()
const words = useWords()
const loading = useLoading()
const work = useFileWork()
const { query, write } = useAddress()
const panes = useTemplateRef<InstanceType<typeof Panes>>('panes')
/** No room for a picture beside the list: a press shows it large. */
const alone = computed(() => panes.value !== null && panes.value.room !== 'wide')

const kinds = ['all', 'image', 'drawing', 'document'] as const
const kind = useTab('kind', kinds)
const text = computed({ get: () => textIn(query.value, 'q') ?? '', set: (now) => write({ q: now || undefined }) })
const everything = computed(() => filesOf(state))
const facets = computed<FacetDefinition[]>(() => [
  personFacet(t, everything.value.map(({ from }) => from)),
  placeFacet(t, words, everything.value.flatMap(({ id }) => postedIn(state, id).map((message) => message.in))),
  timeFacet(t),
])
/** The address is read before the list is drawn; from then on FacetFilter keeps both alike. */
const clauses = ref<FacetClause[]>(fromQuery(query.value, facets.value))
const found = computed(() => findFiles(state, {
  text: text.value, from: chosen(clauses.value, 'from'), in: chosen(clauses.value, 'in'), except: { from: chosen(clauses.value, 'from', true), in: chosen(clauses.value, 'in', true) }, ...timeOf(clauses.value),
}))
const files = computed(() => ofKind(found.value, kind.value))
const waits = computed(() => loading.state.value === 'loading')
const ready = computed(() => loading.state.value === 'ready')
const nothing = computed(() => !waits.value && files.value.length === 0)
/** Nobody has shared anything yet: there is nothing to look through. */
const fresh = computed(() => ready.value && everything.value.length === 0)
const versions = computed(() => byVersion(state, files.value))
/** One of each: an older version stands inside the one that took its place. */
const counting = computed(() => versions.value.map(({ file }) => file))
const tabs = computed(() => kinds.map((value) => ({ value, label: t(`chat.files.kinds.${value}`), ...(ready.value ? { count: byVersion(state, ofKind(found.value, value)).length } : {}) })))

/** The one beside the list: the address says which, else it is the newest. */
const current = computed({
  get: () => { const id = textIn(query.value, 'file'); return files.value.some((file) => file.id === id) ? id : versions.value[0]?.file.id },
  set: (id: Id | undefined) => write({ file: id }),
})
const file = computed(() => (current.value === undefined ? undefined : state.files[current.value]))
const table = useTemplateRef<InstanceType<typeof FileTable>>('table')
/** How the table is sorted: it stays when one looks at another kind. */
const sort = ref<TableSort | null>({ key: 'at', direction: 'desc' })
/** The marked one is gone, removed or taken back: what stood under it takes its place, for a new version the one before it. */
watch(everything, (now) => {
  const id = textIn(query.value, 'file') ?? table.value?.ids()[0]
  if (id === undefined || now.some((file) => file.id === id)) return
  const stood = table.value?.ids() ?? []
  const at = stood.indexOf(id)
  current.value = at < 0 ? undefined : [...stood.slice(at + 1), ...stood.slice(0, at).reverse()].find((other) => now.some((file) => file.id === other))
})
const large = ref<Id>()
/** From one to the next in the order of the screen. */
const walk = ref<readonly Id[]>([])
function enlarge(id: Id | undefined): void {
  const all = counting.value.map((each) => each.id)
  walk.value = table.value?.ids().filter((each) => all.includes(each)) ?? all
  large.value = id
}
/** One comes back to the one that was seen last. */
watch(large, (id) => { if (id !== undefined && table.value !== null && files.value.some((each) => each.id === id)) current.value = id })
function show(id: Id): void {
  if (!files.value.some((each) => each.id === id)) clear()
  current.value = id
}
function clear(): void {
  write({ q: undefined, kind: undefined })
  clauses.value = []
}

const uploading = ref(false)
const dropped = ref<readonly File[]>([])
function upload(taken: readonly File[] = []): void {
  dropped.value = taken
  uploading.value = true
}
const narrowed = computed(() => clauses.value.map((clause) => chipText(facets.value.find(({ key }) => key === clause.key)!, clause, t, locale.value)))
/** What a key is about: the marked row, among the pictures the one with the focus. */
const meant = (): Id | undefined => (kind.value === 'image' ? document.activeElement?.closest<HTMLElement>('[data-lightbox]')?.dataset['lightbox'] : current.value)
useShortcuts(() => t('chat.nav.files'), () => [
  { keys: 'space', label: t('chat.files.look'), run: () => enlarge(current.value), when: ready.value && current.value !== undefined && !alone.value && kind.value !== 'image' },
  { keys: 's', label: t('chat.share.act'), run: () => { work.sharing.value = meant() }, when: ready.value && current.value !== undefined && (kind.value === 'image' || !alone.value) },
])
</script>

<template>
  <Page width="fill" data-page="chat.files">
    <PageHeader :title="t('chat.nav.files')" :actions="fresh ? [] : [{ label: t('chat.upload.open'), icon: 'upload', run: () => upload() }]">
      <template v-if="!fresh" #tabs><Tabs v-model="kind" :items="tabs" :label="t('chat.files.show')" /></template>
    </PageHeader>
    <Panes ref="panes" remember="chat.files" :main="{ label: t('chat.nav.files'), min: 27 }" :side="{ label: t('chat.files.details'), size: 24, min: 18, max: 40, folds: true, of: current }">
      <template #main>
        <FilterBar v-if="!fresh" v-model:search="text" class="bar" searchable :search-label="t('chat.files.search')" :total="versions.length" @clear="clear"><FacetFilter v-model="clauses" :facets="facets" sync-query /></FilterBar>
        <EmptyState v-if="loading.state.value === 'failed'" kind="failed" :title="t('chat.files.failed')"><template #action><Button @click="loading.retry">{{ t('ui.retry') }}</Button></template></EmptyState>
        <EmptyState v-else-if="fresh" kind="first-use" :title="t('chat.files.none')" :description="t('chat.files.noneText')"><template #action><Button variant="primary" @click="upload()">{{ t('chat.upload.open') }}</Button></template></EmptyState>
        <EmptyState v-else-if="nothing" :query="text || undefined" :filters="narrowed"><template #action><Button @click="clear">{{ t('chat.files.clear') }}</Button></template></EmptyState>
        <FileTiles v-else-if="kind === 'image'" :files="files" :label="t('chat.files.kinds.image')" :loading="waits" @large="enlarge" />
        <FileList v-else-if="alone" :files="counting" :label="t('chat.nav.files')" :loading="waits" @large="enlarge" />
        <FileTable v-else ref="table" v-model="current" v-model:sort="sort" :versions="versions" :loading="waits" @large="enlarge" />
        <FilesLarge v-model="large" :files="walk" :label="t('chat.nav.files')" />
        <FileDialogs :work="work" @added="show" />
        <UploadFiles v-model="uploading" :files="dropped" />
        <DropOverlay :title="t('chat.files.drop')" :disabled="uploading" @files="upload" />
      </template>
      <template v-if="file && !alone && kind !== 'image' && loading.state.value !== 'failed'" #side>
        <PaneHead :title="waits ? t('chat.files.details') : file.name" />
        <div v-if="waits" class="shape"><Skeleton shape="rect" height="14rem" /><Skeleton :lines="4" /></div>
        <FileDetails v-else :file="file" :work="work" @large="enlarge" @show="show" />
      </template>
    </Panes>
  </Page>
</template>

<style scoped>
.bar { margin-block-end: var(--ui-space-4); }
.shape { display: grid; gap: var(--ui-space-6); }
</style>
