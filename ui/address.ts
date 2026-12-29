// address: what stands in the query of the address belongs to several pieces at once: the search, the
// filters, the order, the open record. Each reads its own keys and writes them beside the others. What is
// written in one turn goes out as one navigation, so that no piece takes back what another has just set.
import { computed, ref, shallowRef, watch, type ComputedRef, type Ref } from 'vue'
import { isNavigationFailure, NavigationFailureType, useRoute, useRouter, type LocationQuery, type RouteLocationNormalizedLoaded, type Router } from 'vue-router'

/** Keys and their texts; undefined takes a key out. */
export type Patch = Record<string, string | undefined>

export interface Address {
  /** The query, with everything already in it that is on its way. On the way to another page it stays as it was. */
  query: ComputedRef<LocationQuery>
  /**
   * Sets keys and leaves all others. `replace` by default: the way back leaves the page. `push` for what
   * a person opened and wants to close with the way back.
   */
  write: (patch: Patch, how?: 'replace' | 'push') => void
  /**
   * Counts up when the address says something no piece has written: a link, the way back, the menu, a write that was
   * refused. For a piece whose state follows from the others', like the page of a list from its filters.
   */
  moved: Readonly<Ref<number>>
}

interface Writer {
  /** Written, and not yet in the address. */
  pending: Ref<Patch>
  /** A write of the pieces is under way. */
  writing: () => boolean
  refused: Ref<number>
  send: (how: 'replace' | 'push') => void
}
const writers = new WeakMap<Router, Writer>()

/** The query after a patch; the same object when nothing changes. */
export function patched(query: LocationQuery, patch: Patch): LocationQuery {
  // A bare key (`?flag`) is there, with `null` in it: it can be taken out.
  if (Object.entries(patch).every(([key, value]) => (value === undefined ? !Object.hasOwn(query, key) : query[key] === value))) return query
  const next = { ...query }
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) delete next[key]
    else next[key] = value
  }
  return next
}

function writerOf(router: Router): Writer {
  const known = writers.get(router)
  if (known) return known
  const pending = shallowRef<Patch>({})
  /** Where somebody else is going at this moment: a tab, a link, the way back. */
  let heading: RouteLocationNormalizedLoaded | undefined
  router.beforeEach((to) => void (heading = to as RouteLocationNormalizedLoaded))
  router.afterEach(() => {
    heading = undefined
    // Another page is there: its pieces are set up in the next moment, and what was written for the last one is not theirs.
    if (router.currentRoute.value.path !== written) pending.value = {}
  })
  router.onError(() => (heading = undefined))

  let timer: ReturnType<typeof setTimeout> | undefined
  let wanted: 'replace' | 'push' = 'replace'
  /** The page that was written for. */
  let written = ''
  let turn = 0
  let running = 0
  const refused = ref(0)
  async function go(): Promise<void> {
    timer = undefined
    const how = wanted
    wanted = 'replace'
    const mine = ++turn
    const base = heading ?? router.currentRoute.value
    let no = false
    // Somebody has left the page, or is about to: what was written for it is no longer asked for.
    if (base.path === written) {
      const query = patched(base.query, pending.value)
      // By path, so that a catch-all parameter is not encoded a second time.
      if (query !== base.query) {
        // With somebody else's navigation in it, it is theirs.
        const own = heading === undefined ? 1 : 0
        running += own
        // A guard that throws has refused it as well: the address stays as it was.
        no = await router[how]({ path: base.path, hash: base.hash, query }).then((failure) => isNavigationFailure(failure, NavigationFailureType.aborted), () => true)
        running -= own
      }
    }
    // Something came in meanwhile: that turn carries this one, too. Else the address holds it now, or
    // was refused, and then the pieces go back to what the address says.
    if (mine === turn && timer === undefined) pending.value = {}
    if (no) refused.value++
  }
  // A turn of the event loop: everything that one press changes is in it, also what follows from watchers.
  const send = (how: 'replace' | 'push'): void => {
    if (how === 'push') wanted = 'push'
    if (timer === undefined) written = router.currentRoute.value.path
    timer ??= setTimeout(() => void go())
  }
  const writer = { pending, send, refused, writing: () => running > 0 }
  writers.set(router, writer)
  return writer
}

/** Call it in `setup`. */
export function useAddress(): Address {
  const route = useRoute()
  const router = useRouter()
  const { pending, send, refused, writing } = writerOf(router)
  const moved = ref(0)
  /** The page the piece stands on: known at once, or with the first navigation. */
  let home = route.matched.at(-1)
  const own = ref(route.query)
  watch(() => [route.query, route.matched.at(-1)] as const, ([query, page]) => {
    home ??= page
    if (page !== home) return
    own.value = query
    if (!writing()) moved.value++
  }, { flush: 'sync' })
  watch(refused, () => moved.value++)
  const query = computed(() => patched(own.value, pending.value))
  return {
    query,
    moved,
    write: (patch, how = 'replace') => {
      // A piece that follows the address writes back what it has just read: that is no news, and would
      // hold on to it when the person is already going on.
      if (patched(query.value, patch) === query.value) return
      pending.value = { ...pending.value, ...patch }
      send(how)
    },
  }
}

/** The first text of a key: `?a=1&a=2` is 1. */
export const textIn = (query: LocationQuery, key: string): string | undefined => [query[key]].flat()[0] || undefined
