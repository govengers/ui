// What is looked for, and what was found. The words and the filters stand in the address; the answer comes
// 150 ms after the last letter, and what was found before stays until it is there.
import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { textIn, useAddress } from '../../../../../../ui/address'
import { fromQuery, type FacetClause, type FacetDefinition } from '../../../../../../ui/blocks/FacetFilter/facets'
import { byTime, mine } from '../../derive/places'
import { hasKinds, narrows, searchAnswers, searchChannels, searchFiles, searchMessages, searchPeople, type Filters, type HasKind } from '../../derive/search'
import { answered, isOffline, Refused, useLoading } from '../../server'
import { state } from '../../state'
import type { FileItem, Message, Person, Channel } from '../../types'
import { useWords } from '../../words'
import { chosen, personFacet, placeFacet, timeFacet, timeOf } from '../../parts/narrow'
import { lift } from './typed'

export const kinds = ['messages', 'files', 'people', 'channels'] as const
export type Kind = (typeof kinds)[number]
interface Asked { text: string; filters: Filters }
interface Found { messages: readonly Message[]; files: readonly FileItem[]; people: readonly Person[]; channels: readonly Channel[] }

export function useLooking() {
  const { t } = useI18n()
  const words = useWords()
  const { query, write } = useAddress()
  const loading = useLoading()

  // ---- what is asked ----
  const facets = computed<FacetDefinition[]>(() => {
    const said = searchMessages(state)
    return [
      placeFacet(t, words, mine(state).map(({ id }) => id)),
      personFacet(t, said.map(({ from }) => from)),
      { key: 'has', label: t('chat.results.has'), array: true, values: hasKinds.map((value) => ({ value, label: t(`chat.results.hasKinds.${value}`) })) },
      timeFacet(t),
    ]
  })
  /** The address is read before the first answer; from then on FacetFilter keeps both alike. */
  const clauses = ref<FacetClause[]>(fromQuery(query.value, facets.value))
  const text = computed({
    get: () => textIn(query.value, 'q') ?? '',
    set(now) {
      const lifted = lift(now, clauses.value, facets.value)
      if (lifted.text !== now) clauses.value = lifted.clauses
      write({ q: lifted.text || undefined, row: undefined })
    },
  })
  const best = computed({ get: () => query.value['sort'] === 'best', set: (now) => write({ sort: now ? 'best' : undefined }) })
  const asked = computed<Asked>(() => {
    const has = (ruledOut?: boolean): HasKind[] => chosen(clauses.value, 'has', ruledOut) as HasKind[]
    return {
      text: text.value.trim(),
      filters: { in: chosen(clauses.value, 'in'), from: chosen(clauses.value, 'from'), has: has(), except: { in: chosen(clauses.value, 'in', true), from: chosen(clauses.value, 'from', true), has: has(true) }, ...timeOf(clauses.value) },
    }
  })

  // ---- what came back ----
  const answer = shallowRef<Asked>(asked.value)
  const busy = ref(false)
  const failure = ref<string>()
  /** What the last refusal was about. */
  const refused = shallowRef<Asked>()
  let timer: ReturnType<typeof setTimeout> | undefined
  let turn = 0
  async function ask(): Promise<void> {
    const mine = ++turn
    const what = asked.value
    busy.value = true
    try {
      await answered()
      if (mine !== turn) return
      answer.value = what
      failure.value = undefined
    } catch (refusal) {
      if (mine !== turn) return
      refused.value = what
      failure.value = refusal instanceof Refused && refusal.reason === 'offline' ? t('chat.results.offline') : t('chat.results.failed')
    }
    busy.value = false
  }
  watch(asked, () => {
    turn += 1
    clearTimeout(timer)
    timer = setTimeout(() => void ask(), 150)
  })
  onScopeDispose(() => { turn += 1; clearTimeout(timer) })

  // It was said that the search goes on when the line is back.
  watch(isOffline, (off) => { if (!off && refused.value === asked.value) void ask() })

  /** Ends when what stands in the field has its answer, or none will come: false. */
  const settled = (): Promise<boolean> => new Promise((resolve) => {
    const stop = watch(() => answer.value === asked.value || refused.value === asked.value, (is) => { if (is) { resolve(answer.value === asked.value); queueMicrotask(() => stop()) } }, { immediate: true, flush: 'post' })
  })

  /** Something is looked for: before that, the last searches stand here. */
  const looks = computed(() => narrows(answer.value.text, answer.value.filters))
  const found = computed<Found>(() => {
    const { text: what, filters } = answer.value
    if (!looks.value) return { messages: [], files: [], people: [], channels: [] }
    const messages = [...searchMessages(state, what, filters, best.value ? 'best' : 'newest'), ...searchAnswers(state, what, filters)]
    return {
      messages: best.value ? messages : messages.sort((one, other) => -byTime(one, other)),
      files: searchFiles(state, what, filters),
      people: what === '' ? [] : searchPeople(state, what),
      channels: what === '' ? [] : searchChannels(state, what),
    }
  })
  /** People and channels have no sender and no day: with a filter only messages and files are asked for, and with what only a message can have, only messages. */
  const offered = computed<readonly Kind[]>(() => {
    const { has = [], except } = asked.value.filters
    return clauses.value.length === 0 ? kinds : has.some((each) => each !== 'file') || except?.has?.length ? ['messages'] : ['messages', 'files']
  })
  /** What the address says, else the first that has something. */
  const kind = computed<Kind>({
    get: () => offered.value.find((each) => each === query.value['kind']) ?? offered.value.find((each) => found.value[each].length > 0) ?? 'messages',
    set: (now) => write({ kind: now, row: undefined }),
  })
  /** Not `at`: that is the key of the time among the filters. */
  const current = computed({ get: () => textIn(query.value, 'row'), set: (id: string | undefined) => write({ row: id }) })

  function clear(): void {
    clauses.value = []
    write({ q: undefined, kind: undefined, row: undefined })
  }
  return {
    text, best, clauses, facets, answer, looks, found, offered, kind, current, clear, settled,
    waits: computed(() => loading.state.value === 'loading'),
    /** Nothing has come yet, and nothing will. */
    failed: computed(() => loading.state.value === 'failed'),
    busy,
    error: computed(() => (loading.state.value === 'failed' ? t('chat.results.failed') : failure.value)),
    retry(): void { loading.retry(); void ask() },
  }
}
