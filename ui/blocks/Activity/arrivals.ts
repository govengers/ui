// Which entries stand on the page: the older ones wait behind a Button, and what somebody else adds
// above a reader waits, too, until they ask for it.
import { computed, ref, shallowRef, watch, type ComputedRef, type Ref, type ShallowRef } from 'vue'
import { useChanged } from '../../changed'
import { inOrder, newSince, personOf, type ActivityEntry, type ActivityOrder } from './activity'

/** A Button that brings one or two rows costs as much room as the rows. */
const few = 2

export interface Arrivals {
  /** The first one, in the order of the page, on the other side of the reader's last visit. */
  visit: Readonly<Ref<string | undefined>>
  /** In the order they stand on the page. */
  shown: ComputedRef<ActivityEntry[]>
  /** How many older ones are folded away. */
  folded: ComputedRef<number>
  /** How many new ones wait to be let in. */
  waiting: ComputedRef<number>
  /** The last ones that came by themselves, newest last. */
  arrived: Readonly<ShallowRef<readonly ActivityEntry[]>>
  /** What a listener has to hear now: what came by itself, and what was running and is done. */
  told: Readonly<ShallowRef<readonly ActivityEntry[]>>
  /** Shows the older ones; answers the id of the first of them, from the reader's side. */
  unfold: () => string | undefined
  /** Lets the new ones in; answers the id of the newest. */
  letIn: () => string | undefined
}

export function useArrivals(entries: () => readonly ActivityEntry[], order: () => ActivityOrder, limit: () => number | undefined, seen: () => string | undefined, me: () => string | undefined, reading: () => boolean): Arrivals {
  const sorted = computed(() => inOrder(entries()))
  const { before } = useChanged(() => sorted.value.length)
  const held = shallowRef<ReadonlySet<string>>(new Set())
  const arrived = shallowRef<readonly ActivityEntry[]>([])
  const told = shallowRef<readonly ActivityEntry[]>([])
  /** The oldest one that stands on the page; from there on the list only grows. */
  const first = ref<string>()
  const visit = ref<string>()
  let known = new Set<string>()
  let going = new Set<string>()
  const running = (): Set<string> => new Set(sorted.value.filter((entry) => entry.running).map(({ id }) => id))

  function start(): void {
    known = new Set(sorted.value.map(({ id }) => id))
    held.value = new Set()
    arrived.value = told.value = []
    going = running()
    const all = sorted.value.length
    // What is new since the last visit stands open, however much it is. Found once: what comes, or is
    // said, while one is here moves no mark.
    const news = newSince(sorted.value, seen())
    // Where all of it is new there is nothing to part it from.
    const parted = news > 0 && news < all
    visit.value = parted ? sorted.value[order() === 'newest' ? all - news - 1 : all - news]?.id : undefined
    const least = limit()
    // Newest first the line hangs on the entry under it, so that one stands open, too.
    const most = least === undefined ? undefined : Math.max(least, news + (parted && order() === 'newest' ? 1 : 0))
    first.value = most !== undefined && all > most + few ? sorted.value[all - most]?.id : undefined
  }
  start()

  watch(sorted, (now, was) => {
    const last = now.reduce((found, { id }, index) => (known.has(id) ? index : found), -1)
    // Not one of them is left: another record.
    if (last < 0) return start()
    const fresh = now.slice(last + 1)
    const ended = now.filter((entry) => going.has(entry.id) && !entry.running)
    going = running()
    for (const { id } of now) known.add(id)
    const ids = new Set(now.map(({ id }) => id))
    // The oldest one that stood open was deleted: the next one is.
    if (first.value !== undefined && !ids.has(first.value)) first.value = was.slice(was.findIndex(({ id }) => id === first.value)).find(({ id }) => ids.has(id))?.id
    const still = [...held.value].filter((id) => ids.has(id))
    if (ended.length > 0) told.value = ended
    if (fresh.length === 0) {
      if (still.length < held.value.size) held.value = new Set(still)
      return
    }
    // The person's own word is never kept from them, and with it comes what waited.
    // A colleague's that comes while a call of one's own is on its way is still the colleague's.
    const own = before.value !== undefined && (me() === undefined || fresh.some(({ by }) => personOf(by)?.name === me()))
    held.value = own || (order() === 'oldest') || (still.length === 0 && !reading()) ? new Set() : new Set([...still, ...fresh.map(({ id }) => id)])
    if (own) return
    arrived.value = fresh
    told.value = [...ended, ...fresh]
  })

  const from = computed(() => Math.max(0, sorted.value.findIndex(({ id }) => id === first.value)))
  const shown = computed(() => {
    const open = sorted.value.slice(from.value).filter(({ id }) => !held.value.has(id))
    return order() === 'newest' ? open.reverse() : open
  })
  return {
    shown,
    visit,
    arrived,
    told,
    folded: from,
    waiting: computed(() => held.value.size),
    unfold: () => {
      const id = sorted.value[order() === 'newest' ? from.value - 1 : 0]?.id
      first.value = undefined
      return id
    },
    letIn: () => {
      held.value = new Set()
      return sorted.value.at(-1)?.id
    },
  }
}
