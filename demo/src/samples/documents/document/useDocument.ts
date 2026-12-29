// The state of an open document: which version is on the screen and what lies marked on its pages. The
// document itself comes from the server; what of it is shown is in the address.
import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive, type LiveRead } from '@/api/vue'
import type { PageMark } from '../../../../../ui/blocks/PageViewer/pages'
import type { Id, Note } from '../model/types'
import type { Change } from '../rules/compare'
import { beginOrGoOn } from '../parts/begun'
import { marksOf } from '../parts/found'
import { noteOpened } from '../search/last'
import { live, type Changes, type DocumentData, type ShownVersion } from '../world'
import { useDocumentAddress, type DocumentAddress, type DocumentTab } from './address'

/** A note that is being written: where it will stand, and what it says so far. */
export type DraftNote = Pick<Note, 'page' | 'x' | 'y' | 'block' | 'version' | 'text'> & { number: number }
/** By document and version: what is said about a place of one version is not said about another. */
const drafts = (): Ref<Record<string, DraftNote | undefined>> => beginOrGoOn('notes', () => ref({}))
/** The id of its pin. */
export const draftPin = 'draft'

/**
 * The archive keeps the facts of the last version it could read. `now`: that one is on the screen, or one after it that nobody has
 * read (`from`). `then`: an older one, with what has changed since. `unknown`: an older one that has no text.
 */
export type FactsOf = { state: 'now'; from?: number } | { state: 'then'; changes: readonly Change[] } | { state: 'waiting' | 'unknown' } | { state: 'failed'; error: unknown; retry: () => void }

export interface OpenDocument {
  address: DocumentAddress
  read: LiveRead<DocumentData>
  data: ComputedRef<DocumentData | undefined>
  /** The version on the screen: the current one, or the one somebody chose. */
  version: ComputedRef<ShownVersion | undefined>
  /** The number of one that has come while this one is read: it does not take its place, and nobody answers for it before having seen it. */
  newer: ComputedRef<number | undefined>
  /** From the version on the screen to the current one; null while they are the same, and where one of the two has no text. */
  since: ComputedRef<Changes | null>
  facts: ComputedRef<FactsOf>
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
  const current = computed(() => data.value?.document.version ?? 0)
  /** The newest one the person knows of: the one they opened, or went on to. */
  const known = ref(0)
  watch(data, (now, was) => { if (now !== undefined && (now.document.id !== was?.document.id || now.versions.every(({ number }) => number !== known.value))) known.value = now.document.version }, { immediate: true, flush: 'sync' })
  const numbered = (wanted: number | undefined): ShownVersion | undefined => data.value?.versions.find(({ number }) => number === wanted)
  const version = computed(() => numbered(asked.value) ?? numbered(known.value) ?? data.value?.versions[0])
  const newer = computed(() => (current.value > known.value ? current.value : undefined))
  watch(() => data.value?.document.id, () => { first.value = data.value?.task || data.value?.document.state === 'sentBack' ? 'approval' : 'details' }, { immediate: true, flush: 'sync' })
  watch(() => [data.value?.document.id, data.value?.document.title], () => { if (data.value !== undefined) noteOpened(data.value.document) }, { immediate: true })
  /** The one the facts were read from: a file that came later may have no text. */
  const basis = computed(() => data.value?.versions.find(({ paper }) => paper !== null)?.number ?? current.value)
  const between = useLive(live.changes, () => ({ id: id(), from: String(version.value?.number ?? 0), to: String(basis.value) }))
  /** While another pair is asked for, the answer of the last one is still there. */
  const compared = computed(() => { const { value: said } = between.data; return said && said.id === id() && said.from === version.value?.number && said.to === basis.value ? said : undefined })
  const since = computed(() => (version.value === undefined || version.value.number === current.value || basis.value !== current.value ? null : compared.value?.changes ?? null))
  const facts = computed((): FactsOf => {
    const { number, paper } = version.value ?? { number: 0, paper: null }
    if (number === basis.value) return { state: 'now' }
    if (number === current.value) return { state: 'now', from: basis.value }
    if (paper === null || compared.value?.changes === null) return { state: 'unknown' }
    if (compared.value !== undefined) return { state: 'then', changes: compared.value.changes!.list }
    return between.error.value ? { state: 'failed', error: between.error.value, retry: () => between.retry() } : { state: 'waiting' }
  })
  /** It waits while somebody looks at another tab, at the comparison or at another document. */
  const draftOf = (): string => `${id()}/${version.value?.number}`
  const draft = computed({
    get: () => drafts().value[draftOf()],
    set(now) { drafts().value = { ...drafts().value, [draftOf()]: now } },
  })

  const marks = computed((): PageMark[] => {
    const [open, shown] = [data.value, version.value]
    if (open === undefined || shown === undefined) return []
    const asks = tab.value === 'approval' && open.task !== null
    const found = marksOf({ fields: open.document.fields, changes: shown.changes, checks: open.task?.checks }, t, { changes: !asks && tab.value !== 'versions', checks: !asks })
    const pins = open.notes.filter((note) => note.version === shown.number).map((note): PageMark => ({ id: note.id, label: note.text, page: note.page, at: { x: note.x, y: note.y }, sign: String(note.number), done: note.resolvedAt !== null }))
    const { value: writing } = draft
    return [...found, ...pins, ...(writing ? [{ id: draftPin, label: t('documents.document.note.new'), page: writing.page, at: { x: writing.x, y: writing.y }, sign: String(writing.number) }] : [])]
  })
  return {
    address, read, data, version, newer, since, facts, draft, marks,
    show(number) {
      known.value = Math.max(known.value, number)
      write({ version: number === current.value ? undefined : number, note: undefined })
    },
  }
}
