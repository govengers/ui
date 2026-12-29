// The search behind the page: what is typed and what was asked, the filters, what was found, and the
// passage one is at. What was found stays until something new is here.
import { computed, onScopeDispose, ref, watch, type ComputedRef, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { useLive, useLiveStatus, type LiveRead } from '@/api/vue'
import { textIn, useAddress } from '../../../../../ui/address'
import { isSet, toFilterDocument, type FacetClause, type FacetDefinition, type FilterDocument } from '../../../../../ui/blocks/FacetFilter/facets'
import { anyTime, isAnyTime, rangeToConditions, type TimeRange } from '../../../../../ui/blocks/RangePicker/range'
import { stateMarks, typeMarks } from '../marks'
import { pathText } from '../model/folders'
import { documentStates, documentTypes, type SearchClause } from '../model/types'
import { inDays } from '../rules/search'
import { live, type SearchHit, type SearchResult } from '../world'

/** So many passages of a document stand in the list, the others after a press. */
export const firstPassages = 3
/** The row that shows the others. */
export const moreRow = '…'
export type Order = 'best' | 'newest'
const pause = 200
const step = 20

export interface Search {
  typed: Ref<string>
  /** The words the results are about. */
  words: ComputedRef<string>
  facets: ComputedRef<FacetDefinition[]>
  clauses: Ref<FacetClause[]>
  range: Ref<TimeRange>
  /** The days as a filter, for the counts behind the other filters. */
  base: ComputedRef<FilterDocument | undefined>
  order: Ref<Order>
  /** Something is looked for. */
  asked: ComputedRef<boolean>
  narrowed: ComputedRef<boolean>
  read: LiveRead<SearchResult>
  /** The last answer. */
  result: ComputedRef<SearchResult | undefined>
  /** The answer to what is asked now is still to come. */
  busy: ComputedRef<boolean>
  /** What is there answers what is asked now. */
  answered: ComputedRef<boolean>
  hits: ComputedRef<SearchHit[]>
  /** So many documents are left out. */
  left: ComputedRef<number>
  more(): void
  /** At once, for Enter. */
  now(): void
  /** What is asked for besides the words, to be saved. */
  where(): SearchClause[]
}

export function useSearch(): Search {
  const { t, locale } = useI18n()
  const route = useRoute()
  const { query, write } = useAddress()

  // ---- The words: in the address a moment after the last key ----
  const inAddress = (): string => textIn(query.value, 'q') ?? ''
  const typed = ref(inAddress())
  const words = ref(typed.value)
  let waits: ReturnType<typeof setTimeout> | undefined
  function now(): void {
    clearTimeout(waits)
    if (words.value === typed.value.trim()) return
    words.value = typed.value.trim()
    write({ q: words.value || undefined, item: undefined, n: undefined })
  }
  watch(typed, () => {
    clearTimeout(waits)
    waits = setTimeout(now, pause)
  })
  // Whoever leaves in the middle of a word leaves the address of the next page alone.
  onScopeDispose(() => clearTimeout(waits))
  watch(() => route.fullPath, () => {
    if (route.name === 'search' && inAddress() !== words.value) typed.value = words.value = inAddress()
  })

  // ---- The filters ----
  const folders = useLive(live.folders)
  const money = computed(() => new Intl.NumberFormat(locale.value, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }))
  const facets = computed((): FacetDefinition[] => [
    { key: 'type', label: t('documents.search.facet.type'), values: documentTypes.map((value) => ({ value, label: t(typeMarks[value].word), icon: typeMarks[value].icon })) },
    { key: 'from', label: t('documents.search.facet.from') },
    { key: 'within', label: t('documents.search.facet.within'), array: true, labelOf: (id) => pathText(folders.data.value ?? [], id) },
    { key: 'state', label: t('documents.search.facet.state'), values: documentStates.filter((state) => state !== 'reading').map((value) => ({ value, label: t(stateMarks[value].word) })) },
    { key: 'tags', label: t('documents.search.facet.tags'), array: true },
    { key: 'gross', label: t('documents.search.facet.gross'), type: 'number', unit: 'EUR', format: (value) => money.value.format(value), ranges: [{ to: 1000 }, { from: 1000, to: 10_000 }, { from: 10_000 }] },
    { key: 'endsOn', label: t('documents.search.facet.endsOn'), type: 'date', presets: [] },
    { key: 'nextInspection', label: t('documents.search.facet.nextInspection'), type: 'date', presets: [] },
  ])
  const clauses = ref<FacetClause[]>([])
  const range = ref<TimeRange>({ ...anyTime })
  const narrowed = computed(() => clauses.value.some(isSet) || !isAnyTime(range.value))
  const asked = computed(() => words.value !== '' || narrowed.value)
  const base = computed((): FilterDocument | undefined => (isAnyTime(range.value) ? undefined : { where: { and: rangeToConditions('date', range.value) } }))
  const filter = computed(() => JSON.stringify(inDays(toFilterDocument(clauses.value, { facets: facets.value, base: base.value }))))
  const order = computed<Order>({ get: () => (textIn(query.value, 'order') === 'newest' ? 'newest' : 'best'), set: (to) => write({ order: to === 'newest' ? to : undefined }) })

  // ---- What was found ----
  // How many of them is in the address, too: the way back from the thirtieth finds it.
  const limit = computed(() => Math.max(step, Number(textIn(query.value, 'n')) || 0))
  const params = computed(() => ({ q: words.value, filter: filter.value, order: order.value, limit: String(limit.value) }))
  // An answer stays, stale, until the next one is here; without a question the answer is empty.
  const read = useLive(live.search, params)
  const status = useLiveStatus()
  // More of the same is the same question.
  const question = computed(() => [words.value, filter.value, order.value].join('\n'))
  const about = ref<string>()
  watch(read.data, () => { about.value = question.value }, { immediate: true, flush: 'sync' })
  const result = computed(() => (asked.value ? read.data.value : undefined))
  const hits = computed(() => result.value?.hits ?? [])

  return {
    typed, words: computed(() => words.value), facets, clauses, range, base, order, asked, narrowed, read, result, hits, now,
    // The first answer is on its way also while the connection is still being made; a line that breaks later leaves what was found.
    busy: computed(() => asked.value && (read.loading.value || (read.stale.value && !read.error.value && status.value === 'open'))),
    answered: computed(() => result.value !== undefined && about.value === question.value),
    left: computed(() => (result.value ? result.value.documents - hits.value.length : 0)),
    more: () => write({ n: String(limit.value + step) }),
    where: () => [...clauses.value.filter(isSet), ...(isAnyTime(range.value) ? [] : [{ key: 'date', values: [], days: range.value }])] as SearchClause[],
  }
}
