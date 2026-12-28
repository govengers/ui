// The state of an open document: which version is on the screen and what lies marked on its pages. The
// document itself comes from the server; what of it is shown is in the address.
import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive, type LiveRead } from '@/api/vue'
import type { PageMark } from '../../../../../ui/blocks/PageViewer/pages'
import type { Id, Note } from '../model/types'
import { live, type Changes, type DocumentData, type ShownVersion } from '../world'
import { useDocumentAddress, type DocumentAddress, type DocumentTab } from './address'

/** A note that is being written: where it will stand. */
export type DraftNote = Pick<Note, 'page' | 'x' | 'y' | 'block' | 'version'> & { number: number }
/** The id of its pin. */
export const draftPin = 'draft'

export interface OpenDocument {
  address: DocumentAddress
  read: LiveRead<DocumentData>
  data: ComputedRef<DocumentData | undefined>
  /** The version on the screen: the current one, or the one somebody chose. */
  version: ComputedRef<ShownVersion | undefined>
  /** From the version on the screen to the current one; null while they are the same. */
  since: ComputedRef<Changes | null>
  show(version: number): void
  draft: Ref<DraftNote | undefined>
  /** What lies on the pages: the notes always, the changes while somebody decides or looks through the versions. */
  marks: ComputedRef<PageMark[]>
}

export function useDocument(id: () => Id): OpenDocument {
  const { t } = useI18n()
  /** What waits for the person opens with the question, what came back with the reason, everything else with what it is. It stays so after the answer. */
  const first = ref<DocumentTab>('details')
  const address = useDocumentAddress(() => first.value)
  const { tab, version: asked, write } = address
  const read = useLive(live.document, () => ({ id: id() }))
  const data = computed(() => (read.data.value?.document.id === id() ? read.data.value : undefined))
  const version = computed(() => data.value?.versions.find(({ number }) => number === asked.value) ?? data.value?.versions[0])
  watch(() => data.value?.document.id, () => { first.value = data.value?.task || data.value?.document.state === 'sentBack' ? 'approval' : 'details' }, { immediate: true, flush: 'sync' })
  const current = computed(() => data.value?.document.version ?? 0)
  const between = useLive(live.changes, () => ({ id: id(), from: String(version.value?.number ?? 0), to: String(current.value) }))
  const since = computed(() => (version.value === undefined || version.value.number === current.value ? null : between.data.value?.changes ?? null))
  const draft = ref<DraftNote>()

  const marks = computed((): PageMark[] => {
    const [open, shown] = [data.value, version.value]
    if (open === undefined || shown === undefined) return []
    const blocks = new Map<string, PageMark>()
    // Where a value was read lights up when somebody points at it; a faint one lies marked until it was checked.
    for (const { key, anchor, unsure } of open.document.fields) if (anchor !== null) blocks.set(anchor, { id: anchor, label: t(`documents.words.field.${key}`), quiet: unsure === undefined })
    const asks = tab.value === 'approval' && open.task !== null
    for (const { block, heading, kind } of shown.changes?.list ?? []) if (kind !== 'removed') blocks.set(block, { id: block, label: heading, quiet: !asks && tab.value !== 'versions' })
    for (const { block, text } of open.task?.checks.flatMap(({ lines = [] }) => lines) ?? []) blocks.set(block, { id: block, label: text, quiet: !asks })
    const pins = open.notes.filter((note) => note.version === shown.number).map((note): PageMark => ({ id: note.id, label: note.text, page: note.page, at: { x: note.x, y: note.y }, sign: String(note.number), done: note.resolvedAt !== null }))
    const { value: writing } = draft
    return [...blocks.values(), ...pins, ...(writing?.version === shown.number ? [{ id: draftPin, label: t('documents.document.note.new'), page: writing.page, at: { x: writing.x, y: writing.y }, sign: String(writing.number) }] : [])]
  })
  return { address, read, data, version, since, draft, marks, show: (number) => write({ version: number === current.value ? undefined : number, note: undefined }) }
}
