// The live counts behind FacetFilter and FacetPanel (D31): one distinct read per facet under the
// document without that facet's clauses, or one facets read the server strips per facet itself. A
// facet is read while somebody looks at it, not while its filter is closed.
import { effectScope, onScopeDispose, shallowReactive, type EffectScope } from 'vue'
import type { ApiError, DistinctValue, LiveTarget, NetworkError } from '@/api/runtime'
import { useLive, useLiveConnection } from '@/api/vue'
import { documentWithout, facetValues, toFilterDocument, type DocumentOptions, type FacetClause, type FacetDefinition, type FacetValue, type FilterDocument } from './facets'

/** Any distinct read (livewire D15): the app's parameter type names its own fields, so it stays open here. */
export type DistinctRead = LiveTarget<never, DistinctValue[]>
/** Any read answering `{ [facet key]: DistinctValue[] }`, each counted without that facet's clauses. */
export type FacetsRead = LiveTarget<never, object>

/** The props FacetFilter and FacetPanel share. */
export interface FacetSourceProps {
  facets: readonly FacetDefinition[]
  modelValue: readonly FacetClause[]
  distinct?: DistinctRead | undefined
  facetsRead?: FacetsRead | undefined
  baseFilter?: FilterDocument | undefined
  search?: string | undefined
}

export interface FacetValues {
  /** The values of a facet, with the counts known so far. */
  of: (key: string) => FacetValue[]
  /** Values come from the counts, and those are not here yet. */
  loading: (key: string) => boolean
  /** The counts belong to another question: theirs is on its way. */
  old: (key: string) => boolean
  /** The counts did not come. The values that are known can be ticked all the same. */
  error: (key: string) => Error | undefined
  retry: (key: string) => void
  /** Reads a facet from now on. */
  read: (key: string) => void
  /** Nobody looks any more: the reads end, the last counts stay for the next time. */
  rest: () => void
}

interface DistinctQuery { field: string; filter?: FilterDocument | undefined }
interface FacetsQuery { filter?: FilterDocument | undefined }
interface Read { counts: () => readonly DistinctValue[] | undefined; stale: () => boolean; error: () => ApiError | NetworkError | undefined; retry: () => void }

const orNone = (document: FilterDocument): FilterDocument | undefined => (Object.keys(document).length > 0 ? document : undefined)

/** facetsRead wins over distinct; a list field (array) gets no distinct read, livewire refuses stringArray. */
export function useFacetValues(props: FacetSourceProps): FacetValues {
  const connection = useLiveConnection()
  const options = (): DocumentOptions => ({ base: props.baseFilter, search: props.search, facets: props.facets })
  const reads = shallowReactive(new Map<string, Read>())
  let scope: EffectScope | undefined
  onScopeDispose(() => scope?.stop())

  const facetOf = (key: string): FacetDefinition | undefined => props.facets.find((facet) => facet.key === key)
  const counted = (facet: FacetDefinition | undefined): boolean => facet !== undefined && (facet.type ?? 'values') === 'values' && (props.facetsRead !== undefined || (props.distinct !== undefined && !facet.array))
  let all: Pick<ReturnType<typeof useLive<FacetsQuery, object>>, 'data' | 'stale' | 'error' | 'retry'> | undefined

  function start(key: string): Read {
    if (props.facetsRead) {
      const read = (all ??= useLive(props.facetsRead as LiveTarget<FacetsQuery, object>, () => ({ filter: orNone(toFilterDocument(props.modelValue, options())) }), { connection }))
      return { counts: () => (read.data.value as Record<string, DistinctValue[] | undefined> | undefined)?.[key], stale: () => read.stale.value, error: () => read.error.value, retry: read.retry }
    }
    const read = useLive(props.distinct as LiveTarget<DistinctQuery, DistinctValue[]>, () => ({ field: key, filter: orNone(documentWithout(props.modelValue, key, options())) }), { connection })
    return { counts: () => read.data.value, stale: () => read.stale.value, error: () => read.error.value, retry: read.retry }
  }

  /** The last counts of a facet, and every value ever seen: it stays listed at 0, so the order never moves while counts change. */
  const last = new Map<string, readonly DistinctValue[]>()
  const seen = new Map<string, Set<string>>()
  return {
    of(key) {
      const facet = facetOf(key)
      if (!facet) return []
      const now = reads.get(key)?.counts()
      if (now) last.set(key, now)
      const known = seen.get(key) ?? new Set<string>()
      seen.set(key, known)
      // Without an answer there are no numbers, rather than those of the question before.
      const counts = reads.get(key)?.error() ? undefined : now ?? last.get(key)
      for (const entry of counts ?? []) if (entry.value != null) known.add(String(entry.value))
      return facetValues(facet, counts, known, props.modelValue.find((clause) => clause.key === key)?.values ?? [])
    },
    loading: (key) => counted(facetOf(key)) && !facetOf(key)!.values && !last.has(key) && reads.get(key)?.counts() === undefined && reads.get(key)?.error() === undefined,
    old: (key) => reads.get(key)?.stale() === true && last.has(key) && reads.get(key)?.error() === undefined,
    error: (key) => reads.get(key)?.error(),
    retry: (key) => reads.get(key)?.retry(),
    read(key) {
      if (reads.has(key) || !counted(facetOf(key))) return
      scope ??= effectScope(true)
      reads.set(key, scope.run(() => start(key))!)
    },
    rest() {
      scope?.stop()
      scope = all = undefined
      reads.clear()
    },
  }
}
