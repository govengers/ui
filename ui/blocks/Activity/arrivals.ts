// Which entries stand on the page: the older ones wait behind a Button, and what somebody else adds
// above a reader waits, too, until they ask for it.
import { computed, ref, shallowRef, watch, type ComputedRef, type Ref, type ShallowRef } from 'vue'
import { useChanged } from '../../changed'
import { inOrder, newSince, personOf, type ActivityEntry, type ActivityOrder } from './activity'

/** A Button that brings one or two rows costs as much room as the rows. */
const few = 2

export interface Arrivals {
  /** Counts the records: the entries of another one are another list. */
  record: Readonly<Ref<number>>
  /** When the reader was last here, as it was when the record was opened. */
  since: Readonly<Ref<string | undefined>>
  /** The first one, in the order of the page, on the other side of that visit. */
  visit: ComputedRef<string | undefined>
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
  const since = ref<string>()
  const record = ref(0)
  /** Whether there is something on both sides of the last visit. */
  const parted = ref(false)
  // By the time: what comes, or is said, while one is here moves no mark, and what arrives late stands on its side of it.
  const visit = computed(() => {
    const all = sorted.value.length
    const news = newSince(sorted.value, since.value)
    return parted.value && news > 0 ? sorted.value[order() === 'newest' ? all - news - 1 : all - news]?.id : undefined
  })
  let known = new Set<string>()
  let going = new Set<string>()
  const running = (): Set<string> => new Set(sorted.value.filter((entry) => entry.running).map(({ id }) => id))

  function start(): void {
    record.value += 1
    known = new Set(sorted.value.map(({ id }) => id))
    held.value = new Set()
    arrived.value = told.value = []
    going = running()
    const all = sorted.value.length
    // What is new since the last visit stands open, however much it is.
    since.value = seen()
    const news = newSince(sorted.value, since.value)
    // Where all of it is new there is nothing to part it from.
    parted.value = news > 0 && news < all
    const least = limit()
    // Newest first the line hangs on the entry under it, so that one stands open, too.
    const most = least === undefined ? undefined : Math.max(least, news + (parted.value && order() === 'newest' ? 1 : 0))
    first.value = most !== undefined && all > most + few ? sorted.value[all - most]?.id : undefined
  }
  start()

  // The other way round nothing comes in over the reader any more.
  watch(order, () => { held.value = new Set() })
  // What runs is asked for by itself: a page may write into its entries instead of handing over new ones.
  watch([sorted, () => [...running()].join()] as const, ([now], [was]) => {
    const oldest = now.findIndex(({ id }) => known.has(id))
    // Not one of them is left: another record.
    if (oldest < 0) return start()
    // What stands before all that was known are older ones that were asked for; anything else is new here, also when it comes late.
    const fresh = now.filter(({ id }, index) => index > oldest && !known.has(id))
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
    const isMine = ({ by }: ActivityEntry): boolean => me() === undefined || personOf(by)?.name === me()
    const own = before.value !== undefined && fresh.some(isMine)
    held.value = own || (order() === 'oldest') || (still.length === 0 && !reading()) ? new Set() : new Set([...still, ...fresh.map(({ id }) => id)])
    // One that comes late for a time that is folded away opens the fold down to it: nobody would find it there.
    if (first.value !== undefined && now.indexOf(fresh[0]!) < now.findIndex(({ id }) => id === first.value)) first.value = fresh[0]!.id
    const others = own ? fresh.filter((entry) => !isMine(entry)) : fresh
    if (others.length === 0) return
    arrived.value = others
    told.value = [...ended, ...others]
  })

  const from = computed(() => Math.max(0, sorted.value.findIndex(({ id }) => id === first.value)))
  const shown = computed(() => {
    const open = sorted.value.slice(from.value).filter(({ id }) => !held.value.has(id))
    return order() === 'newest' ? open.reverse() : open
  })
  return {
    record,
    shown,
    since,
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
      const newest = sorted.value.filter(({ id }) => held.value.has(id)).at(-1)?.id
      held.value = new Set()
      return newest
    },
  }
}
