<script setup lang="ts">
// The library: the filing plan, what is in a folder, and one document of it in small. The three stand side
// by side when there is room; with less the preview lies over the list, and on a phone one goes down
// through the folders and into a document.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { textIn, useAddress } from '../../../../../ui/address'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import type { ListOption } from '../../../../../ui/listbox'
import type { MenuItem } from '../../../../../ui/Menu/Menu.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader, { type PageAction } from '../../../../../ui/PageHeader/PageHeader.vue'
import Panes from '../../../../../ui/Panes/Panes.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import Sheet from '../../../../../ui/Sheet/Sheet.vue'
import { stopOf } from '../../../../../ui/Table/useRowFocus'
import { toast } from '../../../../../ui/Toast/toast'
import DropOverlay from '../../../../../ui/blocks/FileUpload/DropOverlay.vue'
import { useLive } from '@/api/vue'
import { pathText } from '../model/folders'
import type { Id } from '../model/types'
import { takes, useFiles } from '../parts/files'
import { useWidth } from '../parts/panes'
import PickFor from '../parts/PickFor.vue'
import { useStep } from '../parts/step'
import UploadRows from '../parts/UploadRows.vue'
import { documentAt } from '../document/address'
import ShareDialog from '../sharing/ShareDialog.vue'
import { useWords } from '../words'
import { live, type ShownDocument } from '../world'
import { folderPlace } from './address'
import DocumentList from './DocumentList.vue'
import DocumentPreview from './DocumentPreview.vue'
import { whyNot } from './facts'
import FolderRows from './FolderRows.vue'
import FolderTree from './FolderTree.vue'
import LockedFolder from './LockedFolder.vue'
import PreviewWait from './PreviewWait.vue'
import StillMissing from './StillMissing.vue'
import { useCarry } from './useCarry'
import { useLibrary } from './useLibrary'
import { useShelf } from './useShelf'

const { t } = useI18n()
const router = useRouter()
const words = useWords()
const { query, write } = useAddress()
const read = ({ id }: Pick<ShownDocument, 'id'>): void => void router.push(documentAt(id))
const library = useLibrary()
const { folders, folder, id, name, trash, gone, unnamed, inside } = library

const panes = useTemplateRef<InstanceType<typeof Panes>>('panes')
/** In rem; the list goes over into rows of two lines before it gets that narrow. */
const least = { list: 16.25, main: 30, side: 17 }
/** All three stand beside each other. */
const wide = computed(() => panes.value?.room === 'wide')
/** No room for the folders beside the list: then they are rows of it, and the Panes have two left. */
const width = useWidth(computed(() => (panes.value?.$el as HTMLElement | undefined) ?? null))
const narrow = computed(() => width.value > 0 && width.value < least.list + least.main)
/** As narrow as it can be with the facts of the preview beside their names: the rest is for the names in the list. */
const facts = 20.9
const pane = useStep(computed(() => panes.value?.room === 'narrow'), 'main', 'side')

// ---- The rows, and the one beside them ----
const rows = ref<ShownDocument[]>([])
const selected = ref<Id[]>([])
const item = computed(() => textIn(query.value, 'item') ?? null)
/** Where it stands beside the list something always lies there: the first one, until a person takes another. */
const current = computed({
  get: () => item.value ?? (wide.value ? rows.value[0]?.id ?? null : null),
  set: (to) => write({ item: to ?? undefined }),
})
/** The pane goes with what it showed. */
const beside = ref('')
watch(current, (id) => { if (id !== null) beside.value = id }, { immediate: true, flush: 'sync' })
/** Before the first rows its place is kept, so that they come at the width they stay in. */
const list = useTemplateRef<{ loading: boolean }>('list')
const loading = ref(true)
watch(() => list.value?.loading ?? true, (now) => { loading.value = now }, { flush: 'post' })
const waiting = computed(() => wide.value && beside.value === '' && loading.value)
/** What was ticked before the list was narrowed is still ticked, and is no row any more. */
const seen = new Map<Id, ShownDocument>()
watch(rows, (all) => { for (const row of all) seen.set(row.id, row) }, { flush: 'sync' })
/** A filter or another page has taken the open one out of the list: beside it lies something of the list again. What a link opened was never in it, and stays. */
let listed: { of: Id | null; ids: Id[] } = { of: null, ids: [] }
watch(rows, (all) => {
  const before = listed
  listed = { of: id.value, ids: all.map((row) => row.id) }
  if (item.value !== null && before.of === id.value && before.ids.includes(item.value) && !listed.ids.includes(item.value)) current.value = null
})
const known = (document: Id): ShownDocument | undefined => rows.value.find((row) => row.id === document) ?? seen.get(document)
watch(id, () => {
  selected.value = []
  pane.value = 'main'
})
/** What is gone from here gives its place to the next one that stays. */
function left(documents: readonly Id[]): void {
  selected.value = selected.value.filter((each) => !documents.includes(each))
  if (current.value === null || !documents.includes(current.value)) return
  const at = rows.value.findIndex((row) => row.id === current.value)
  const next = [...rows.value.slice(at + 1), ...rows.value.slice(0, Math.max(0, at)).reverse()].find((row) => !documents.includes(row.id))
  current.value = wide.value && item.value !== null ? next?.id ?? null : null
  if (!wide.value) pane.value = 'main'
}
const shelf = useShelf(known, () => folders.value, left)
/** A press on a row, where the preview does not stand beside it already. */
function onPress(event: MouseEvent): void {
  const target = event.target as Element
  const key = target.closest<HTMLElement>('[data-key]')?.dataset['key']
  if (!wide.value && key !== undefined && key === current.value && !event.shiftKey && !target.closest('button, a, input, label, [popover], dialog')) pane.value = 'side'
}
function step(by: 1 | -1): void {
  const next = rows.value[rows.value.findIndex((row) => row.id === current.value) + by]
  if (next === undefined) return
  current.value = next.id
  // The keyboard on a row goes along, or Enter would open the one that is no longer beside the list.
  if (document.activeElement?.closest('[data-page="library"] [data-key]')) void nextTick(() => { const line = document.querySelector(`[data-page="library"] [data-key="${CSS.escape(next.id)}"]`); if (line) stopOf(line)?.focus() })
}

// ---- What is done with them ----
const tree = useTemplateRef<InstanceType<typeof FolderTree>>('tree')
const jumping = ref(false)
const mover = useTemplateRef<InstanceType<typeof PickFor>>('mover')
const tagger = useTemplateRef<InstanceType<typeof PickFor>>('tagger')
/** What the open list is about. */
const about = ref<Id[]>([])
const chosen = (): Id[] => (selected.value.length > 0 ? [...selected.value] : current.value === null ? [] : [current.value])
const rowOf = (document: Id | undefined): HTMLElement | null => window.document.querySelector(`[data-page="library"] :is([data-key="${CSS.escape(document ?? '')}"] .ui-table__cell, .ui-pane-foot)`)
function askWhere(documents: Id[], at: HTMLElement | null = rowOf(documents[0])): void {
  about.value = [...documents]
  const [from, other] = [...new Set(documents.map((each) => known(each)?.folder))]
  mover.value?.show(at, { all: from == null || other !== undefined ? [] : [from] })
}
const sharing = ref(false)
const shared = ref<ShownDocument[]>([])
function share(documents: Id[]): void {
  shared.value = documents.flatMap((each) => known(each) ?? [])
  sharing.value = true
}
const tags = useLive(live.tags)
function askTags(documents: Id[], at: HTMLElement | null = rowOf(documents[0])): void {
  about.value = [...documents]
  const each = documents.map((document) => known(document)?.tags ?? [])
  const all = [...new Set(each.flat())]
  tagger.value?.show(at, { all: all.filter((tag) => each.every((own) => own.includes(tag))), some: all.filter((tag) => !each.every((own) => own.includes(tag))) })
}
const places = computed((): ListOption[] => folders.value.filter(({ locked }) => !locked).map((each) => ({ value: each.id, label: each.name, icon: 'folder', ...(each.parent === null ? {} : { hint: pathText(folders.value, each.parent) }) })))
const tagOptions = computed((): ListOption[] => (tags.data.value ?? []).map((tag) => ({ value: tag, label: tag })))

function actionsOf(document: ShownDocument): MenuItem[] {
  if (document.trashedAt !== null) return [{ label: t('documents.library.restore'), icon: 'undo-2', action: 'restoreDocuments', run: () => void shelf.restore([document.id]) }]
  const why = whyNot(document, words.value, t)
  // The key does it with what is ticked, or with the one beside the list: only there it does the same as the entry.
  const meant = chosen()
  const byKey = (keys: 'm' | 't'): { keys?: 'm' | 't' } => (meant.length === 1 && meant[0] === document.id ? { keys } : {})
  return [
    { label: t('documents.library.open'), icon: 'file-text', run: () => read(document) },
    { label: t('documents.library.moveTo'), icon: 'folder', ...byKey('m'), action: 'moveDocuments', run: () => askWhere([document.id]) },
    { label: t('documents.library.tag'), icon: 'tag', ...byKey('t'), action: 'tagDocuments', run: () => askTags([document.id]) },
    { label: t('documents.library.share'), icon: 'link', action: 'createShareLink', run: () => share([document.id]) },
    { label: t('documents.library.toTrash'), icon: 'trash', danger: true, action: 'trashDocuments', disabled: why !== undefined, hint: why, run: () => void shelf.trash([document.id]) },
  ]
}
const carry = useCarry({ rows: () => rows.value, selected: () => selected.value, folders: () => folders.value, shelf, at: (x, y) => tree.value?.at(x, y) })
const rowAttrs = computed(() => (narrow.value || trash.value ? undefined : (document: ShownDocument) => carry.item(document.id)))

// ---- Files ----
const { uploads, coming, pick } = useFiles(() => (id.value === null || trash.value ? undefined : id.value), ({ id: made, title, folder: into }) => {
  // On a slow line the person has gone on to another folder by then: it is said where it lies, and nothing opens.
  if (into === null) toast({ message: t('documents.library.uploadedDesk', { title }), action: { label: t('documents.shell.nav.desk'), run: () => void router.push({ name: 'desk', query: { doc: made } }) } })
  else if (id.value === into) current.value = made
  else toast({ message: t('documents.library.uploadedTo', { title, folder: pathText(folders.value, into) }), action: { label: t('documents.library.show'), run: () => void router.push(folderPlace(into, query.value, made)) } })
})
/** What is in it stands on the screen: not in a closed folder, and not where there is none. */
const shown = computed(() => !gone.value && folder.value?.locked !== true)
/** Files and folders can go into it. */
const accepting = computed(() => !trash.value && shown.value)
/** The name of a new folder is written in the tree: before that is here, or without it, there is no line for it. */
const growing = computed(() => accepting.value && library.read.data.value !== undefined)
function addFolder(): void {
  if (narrow.value) jumping.value = true
  // Folded away its name could not be typed.
  else panes.value?.open('list')
  tree.value?.add()
  if (tree.value === null) requestAnimationFrame(() => tree.value?.add())
}

const view = computed({ get: () => (textIn(query.value, 'view') === 'pages' ? 'pages' : 'list'), set: (to) => write({ view: to === 'pages' ? to : undefined }) })
const actions = computed<PageAction[]>(() => [
  ...(accepting.value ? [{ label: t('documents.library.upload'), icon: 'upload', action: 'uploadDocument', loading: uploads.busy.value, run: pick } satisfies PageAction] : []),
  ...(growing.value ? [{ label: t('documents.library.newFolder'), icon: 'plus', action: 'createFolder', run: addFolder } satisfies PageAction] : []),
  ...(narrow.value ? [{ label: t('documents.library.folders'), icon: 'folder', run: () => { jumping.value = true } } satisfies PageAction] : []),
])

const there = computed(() => shown.value && current.value !== null)
/** With the keyboard among the folders, a key is not meant for the document beside the list. */
const inTree = ref(false)
const answers = computed(() => chosen().length > 0 && accepting.value && !inTree.value)
useShortcuts(() => t('documents.library.keys.group'), () => [
  { keys: 'j', label: t('documents.library.keys.next'), run: () => step(1), when: there.value, repeat: true },
  { keys: 'k', label: t('documents.library.keys.previous'), run: () => step(-1), when: there.value, repeat: true },
  { keys: 'm', label: t('documents.library.keys.move'), run: () => askWhere(chosen()), when: answers.value },
  { keys: 't', label: t('documents.library.keys.tag'), run: () => askTags(chosen()), when: answers.value },
  { keys: ['delete', 'backspace'], label: t('documents.library.keys.trash'), run: () => void shelf.trash(chosen()), when: answers.value },
  { keys: 'v', label: t('documents.library.keys.pages'), run: () => { view.value = view.value === 'list' ? 'pages' : 'list' }, when: !trash.value },
  { keys: 'n', label: t('documents.library.keys.newFolder'), run: addFolder, when: growing.value },
  { keys: 'u', label: t('documents.library.keys.upload'), run: pick, when: accepting.value },
])
</script>

<template>
  <Page width="fill" data-page="library">
    <div class="over">
      <carry.Words />
      <PickFor ref="mover" :label="t('documents.library.moveWhat', { what: shelf.about(about) })" :options="places" shortcut="m" @take="(to) => void shelf.move(about, to)" />
      <PickFor ref="tagger" several :label="t('documents.library.tagWhat', { what: shelf.about(about) })" :options="tagOptions" :create="(text) => ({ value: text, label: text })" shortcut="t" @change="(add, remove) => void shelf.tag(about, add, remove)" />
      <ShareDialog v-model="sharing" :documents="shared.map(({ id, title, version }) => ({ id, title, version }))" />
      <DropOverlay :title="id === null ? t('documents.library.dropDesk') : t('documents.library.dropHere', { folder: pathText(folders, id) })" v-bind="takes" :disabled="!accepting" @files="uploads.add($event)" />
      <Sheet v-if="narrow" v-model="jumping" :title="t('documents.library.folders')"><FolderTree ref="tree" :library="library" @chosen="jumping = false" /></Sheet>
    </div>
    <!-- On a phone the folders are rows of the list: there the library itself is the page at the top. -->
    <PageHeader :title="gone || (narrow && id === null) ? t('documents.library.title') : name" :loading="unnamed && 'title'" :trail="gone || (narrow && id === null) ? undefined : library.trail.value" :actions="actions" :sticky="false">
      <template v-if="folder && folder.missing.length > 0" #subtitle><StillMissing :missing="folder.missing" :folders="folders" /></template>
    </PageHeader>
    <Panes ref="panes" v-model="pane" :list="narrow ? undefined : { label: t('documents.library.folders'), size: 18, min: least.list, folds: true }" :main="{ label: name, min: least.main, of: id }" :side="{ label: t('documents.library.preview'), size: facts, min: least.side, folds: true, closes: narrow, of: current }" covers="opened" remember="documents.library">
      <template #list><FolderTree ref="tree" :library="library" :target="carry.target.value" @focusin="inTree = true" @focusout="inTree = false" /></template>
      <template #main>
        <LockedFolder v-if="folder?.locked" :key="folder.id" :folder="folder" />
        <EmptyState v-else-if="gone" kind="not-found" :title="t('documents.library.noFolder')" :description="t('documents.library.noFolderHint')"><template #action><Button :to="folderPlace(null)">{{ t('documents.library.toLibrary') }}</Button></template></EmptyState>
        <template v-else>
          <FolderRows v-if="narrow && inside.length > 0" :folders="inside" />
          <UploadRows v-if="coming.length > 0" :uploads="uploads" :entries="coming" />
          <DocumentList ref="list" v-model:current="current" v-model:selected="selected" v-model:view="view" :library="library" :actions="actionsOf" :row-attrs="rowAttrs" @click="onPress"
            @rows="rows = $event" @open="read($event)" @move="askWhere" @tag="askTags" @share="share" @trash="shelf.trash($event)" @restore="shelf.restore($event)" @upload="pick" />
        </template>
      </template>
      <template v-if="(current !== null || waiting) && shown" #side>
        <PreviewWait v-if="waiting" />
        <DocumentPreview v-else :id="beside" :known="known(beside)" :actions="(document) => actionsOf(document).slice(1)" @read="(document) => seen.set(document.id, document)" @open="read($event)" @restore="shelf.restore([$event.id])" />
      </template>
    </Panes>
  </Page>
</template>

<style scoped>
/* What opens over the page takes no part in its rows. */
.over { position: absolute; }
</style>
