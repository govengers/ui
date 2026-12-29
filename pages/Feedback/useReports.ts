// Which reports are listed and which one is open. All of it stands in the address, so a link, Back and a
// reload bring the same: ?tab=planned&kind=bug&search=printer&item=...
import { computed, onScopeDispose, ref, watch, type ComputedRef, type Ref } from 'vue'
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router'
import { useLive, useLiveList } from '@/api/vue'
// In a project: import { live, type FeedbackFilter, type FeedbackType } from '@/api/api'
import { live, type FeedbackFilter, type FeedbackType } from '@/fake/api'
import { textIn, useAddress } from '../../ui/address'
import { kinds, statuses, views, type View } from './reports'

/** What is planned stands in the order it will be done in, everything else in the order it came. */
const orderOf = (view: View): ('-priority' | '-createdAt')[] => (view === 'planned' ? ['-priority', '-createdAt'] : ['-createdAt'])
const listOf = (filter: FeedbackFilter, view: View) => useLiveList(live.feedback, { mode: 'cursor', limit: 50, filter, sort: orderOf(view) })

export interface Reports {
  view: ComputedRef<View>
  /** How many there are in each, under the search and the kind; undefined while nobody knows. */
  countOf(view: View): number | undefined
  /** The address of a view: it keeps the search and the kind, and nothing is open in it yet. */
  to(view: View): RouteLocationRaw
  kind: Ref<FeedbackType | null>
  /** What stands in the box; the list follows 200 ms after the last key. */
  typed: Ref<string>
  narrowed: ComputedRef<boolean>
  clear(): void
  list: ReturnType<typeof listOf>
  /** Nobody has ever sent one. */
  none: ComputedRef<boolean>
  open: ComputedRef<string | undefined>
  /** Without an id nothing is. */
  show(id: string | undefined): void
}

/** `single`: one pane at a time. There nothing opens by itself, and what is opened is a step for Back. */
export function useReports(single: () => boolean): Reports {
  const route = useRoute()
  const router = useRouter()
  const { query, moved, write } = useAddress()
  const view = computed(() => views.find((each) => each === textIn(query.value, 'tab')) ?? 'new')
  const kind = computed({ get: () => kinds.find((each) => each === textIn(query.value, 'kind')) ?? null, set: (to) => write({ kind: to ?? undefined }) })
  const search = computed(() => textIn(query.value, 'search') ?? '')

  const typed = ref(search.value)
  let timer: ReturnType<typeof setTimeout> | undefined
  onScopeDispose(() => clearTimeout(timer))
  watch(typed, (text) => {
    clearTimeout(timer)
    timer = setTimeout(() => write({ search: text.trim() || undefined }), text === '' ? 0 : 200)
  })
  watch(moved, () => { typed.value = search.value })

  const under = (conditions: NonNullable<FeedbackFilter['where']>[]): FeedbackFilter => ({ ...(conditions.length > 0 ? { where: { and: conditions } } : {}), ...(search.value === '' ? {} : { search: search.value }) })
  const ofKind = computed(() => (kind.value === null ? [] : [{ field: 'type', op: 'eq', value: kind.value } as const]))
  const filter = computed(() => under([...ofKind.value, ...(view.value === 'all' ? [] : [{ field: 'status', op: 'eq', value: view.value } as const])]))
  const list = listOf(filter.value, view.value)
  watch([filter, view], () => { list.filter.value = filter.value; list.sort.value = orderOf(view.value) })

  const counts = useLive(live['feedback.distinct'], () => ({ field: 'status' as const, filter: under(ofKind.value) }))
  const narrowed = computed(() => kind.value !== null || search.value !== '')

  // The first one stands open beside the list without anybody asking. It stays when another one comes above it.
  const asked = computed(() => textIn(query.value, 'item'))
  const open = computed<string | undefined>((before) => {
    if (asked.value !== undefined || single()) return asked.value
    const stays = before !== undefined && (list.stale.value || list.items.value.some(({ id }) => id === before))
    return stays ? before : list.items.value[0]?.id
  })

  return {
    view, kind, typed, narrowed, list, open,
    countOf: (which) => (counts.error.value ? undefined : counts.data.value?.filter(({ value }) => which === 'all' ? statuses.some((each) => each === value) : value === which).reduce((sum, { count }) => sum + count, 0)),
    to: (which) => ({ query: { ...query.value, tab: which === 'new' ? undefined : which, item: undefined } }),
    clear() {
      clearTimeout(timer)
      typed.value = ''
      write({ search: undefined, kind: undefined })
    },
    none: computed(() => !narrowed.value && !counts.stale.value && counts.data.value?.length === 0),
    show(id) {
      const before: unknown = (history.state as Record<string, unknown> | null)?.['back']
      // On a phone the list lies one step back: going there leaves no second one of it in the history.
      if (id === undefined && single() && typeof before === 'string' && before.split('?')[0] === route.path && !/[?&]item=/.test(before)) router.back()
      else write({ item: id }, id !== undefined && single() ? 'push' : 'replace')
    },
  }
}
