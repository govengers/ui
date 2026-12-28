// The state behind the inbox: what is read, on this side at once and on the server a moment later, the
// number that never says something else than the rows, and new ones that wait while somebody reads.
import { computed, onScopeDispose, ref, shallowRef, watch, type ComputedRef, type Ref } from 'vue'
import type { NotificationLike } from './inbox'

/** How long the number trusts the person's own marks after the server answered, in ms: its count may come a moment later. */
const patience = 3000

export interface MarkCalls<Connection, Item> {
  read: (connection: Connection, item: Item) => Promise<unknown>
  /** Without it nothing can be taken back. */
  unread?: ((connection: Connection, item: Item) => Promise<unknown>) | undefined
  all: (connection: Connection) => Promise<unknown>
}

export interface Marks<Item> {
  isUnread: (item: Item) => boolean
  /** How many are unread. `exact` is false when only the loaded rows are known and there are more. */
  unread: ComputedRef<{ n: number; exact: boolean }>
  /** Answers why it did not go through, if so: `failure` may be that of another one by then. */
  mark: (item: Item, read: boolean) => Promise<unknown>
  markAll: () => Promise<void>
  /** All of them are on their way. */
  marking: Readonly<Ref<boolean>>
  /** Takes the last `markAll` back; undefined when that is not possible or no longer wanted. */
  undoAll: ComputedRef<(() => Promise<void>) | undefined>
  forget: () => void
  /** Why the last mark did not go through. */
  failure: Ref<unknown>
}

/** `counted` is the server's number, `total` how many rows there are; `beside`: rows that stand there still, pushed off the loaded page. */
export function useMarks<Connection, Item extends NotificationLike>(connection: Readonly<Ref<Connection>>, items: () => readonly Item[], counted: () => number | undefined, total: () => number | undefined, calls: MarkCalls<Connection, Item>, beside: () => readonly Item[] = () => []): Marks<Item> {
  const failure = shallowRef<unknown>()
  /** Marked with all the others: the server's answer names no rows, so they count as read until each says so itself. */
  const covered = shallowRef<ReadonlySet<string>>(new Set())
  /** What the last `markAll` marked. */
  const last = shallowRef<readonly Item[]>()
  /** The number the person expects after their own marks, until the server's count has caught up. */
  const expected = ref<number>()
  let running = 0
  const marking = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  /** A new one with every mark, and when the panel closes: an offer to take back that comes later is not wanted any more. */
  let turn = {}
  const nextTurn = (): object => {
    last.value = undefined
    return (turn = {})
  }
  /** Row by row: another mark may be on its way meanwhile, and keeps what it changed. */
  function cover(ids: readonly string[], on: boolean): void {
    covered.value = new Set(on ? [...covered.value, ...ids] : [...covered.value].filter((id) => !ids.includes(id)))
  }

  const isUnread = (item: Item): boolean => item.readAt === null && !covered.value.has(item.id)
  const complete = computed(() => total() !== undefined && total()! <= items().length)
  const unread = computed(() => {
    if (expected.value !== undefined) return { n: expected.value, exact: true }
    const server = counted()
    if (server !== undefined) return { n: server, exact: true }
    const n = items().filter(isUnread).length
    return { n, exact: complete.value || total() === undefined }
  })

  function settle(): void {
    clearTimeout(timer)
    expected.value = undefined
  }
  // One that is still behind is not the answer yet: with it the number would go up again for a moment.
  watch(counted, (server) => { if (running === 0 && server === expected.value) settle() }, { flush: 'sync' })
  watch(items, (rows) => {
    const read = rows.filter(({ id, readAt }) => readAt !== null && covered.value.has(id))
    if (read.length > 0) covered.value = new Set([...covered.value].filter((id) => !read.some((row) => row.id === id)))
  })
  // Another identity: nothing of what was marked before belongs to it.
  watch(connection, () => {
    running = 0
    settle()
    covered.value = new Set()
    nextTurn()
    failure.value = undefined
    marking.value = false
  }, { flush: 'sync' })
  onScopeDispose(() => clearTimeout(timer))

  /** Runs a call with the number it leads to; a refusal gives back what it had changed. */
  async function run(by: number, call: (connection: Connection) => Promise<unknown>, back: () => void): Promise<boolean> {
    const mine = connection.value
    failure.value = undefined
    if (counted() !== undefined) expected.value = Math.max(0, unread.value.n + by)
    clearTimeout(timer)
    running += 1
    try {
      await call(mine)
      return connection.value === mine
    } catch (error) {
      if (connection.value !== mine) return false
      back()
      if (expected.value !== undefined) expected.value -= by
      failure.value = error
      return false
    } finally {
      if (connection.value === mine && --running === 0) timer = setTimeout(settle, expected.value === counted() ? 0 : patience)
    }
  }

  async function mark(item: Item, read: boolean): Promise<unknown> {
    if (isUnread(item) !== read || (!read && !calls.unread)) return undefined
    nextTurn()
    const was = covered.value.has(item.id)
    // Read in both ways until the row says so itself: one that is no longer in the list never will.
    cover([item.id], read)
    const mine = connection.value
    let why: unknown
    await run(read ? -1 : 1, (current) => (read ? calls.read : calls.unread!)(current, item).catch((error: unknown) => {
      why = error
      throw error
    }), () => cover([item.id], was))
    return connection.value === mine ? why : undefined
  }

  async function markAll(): Promise<void> {
    // Where nobody knows how many there are, the Button stays: once is enough.
    if (marking.value) return
    marking.value = true
    const mine = connection.value
    await markThem()
    if (connection.value === mine) marking.value = false
  }
  async function markThem(): Promise<void> {
    const loaded = items()
    const rows = [...loaded, ...beside().filter(({ id }) => !loaded.some((row) => row.id === id))].filter(isUnread)
    const ids = rows.map(({ id }) => id)
    const { n, exact } = unread.value
    const mine = nextTurn()
    cover(ids, true)
    const went = await run(-n, calls.all, () => cover(ids, false))
    // Only when every one of them is here can each be marked as unread again.
    if (went && mine === turn && calls.unread && exact && rows.length === n) last.value = rows
  }

  const undoAll = computed(() => {
    const rows = last.value
    if (!rows || rows.length === 0) return undefined
    return async () => {
      const mine = nextTurn()
      cover(rows.map(({ id }) => id), false)
      let lost: readonly Item[] = []
      await run(rows.length, async (current) => {
        // As each of them stands now: what was settled since stays so.
        const answers = await Promise.allSettled(rows.map((row) => calls.unread!(current, items().find(({ id }) => id === row.id) ?? row)))
        lost = rows.filter((_, at) => answers[at]!.status === 'rejected')
        const refused = answers.find((answer) => answer.status === 'rejected')
        if (refused) throw refused.reason
      }, () => {
        // What went through stays; the rest is read as before, and can be tried again.
        cover(lost.map(({ id }) => id), true)
        if (expected.value !== undefined) expected.value += rows.length - lost.length
        if (mine === turn) last.value = lost
      })
    }
  })

  return { isUnread, unread, mark, markAll, marking, undoAll, failure, forget: () => { nextTurn(); failure.value = undefined } }
}

/**
 * New rows move nothing while somebody reads: they wait until they are let in, and what they push off the end of
 * the page stays as long. `items` newest first.
 * Older ones that were asked for come in at once. `arrived` are the last ones that came by themselves. `whose` is
 * another one with every person: nothing of the one before waits, stays or is said. `loaded`: the first answer is there.
 */
export function useHeld<Item extends NotificationLike>(items: () => readonly Item[], reading: () => boolean, whose: () => unknown = () => undefined, loaded: () => boolean = () => true): { shown: ComputedRef<Item[]>; held: ComputedRef<Item[]>; arrived: Readonly<Ref<readonly Item[]>>; letIn: () => void } {
  const arrived = shallowRef<readonly Item[]>([])
  const waiting = shallowRef<ReadonlySet<string>>(new Set())
  /** Pushed off the end of the page by new ones, not gone. */
  const pushed = shallowRef<readonly Item[]>([])
  let before = items()
  let known = new Set(before.map(({ id }) => id))
  /** There was an answer before this one: what comes now is new, and not what was there all the time. */
  let begun = loaded()
  watch(items, (rows) => {
    const first = rows.findIndex(({ id }) => known.has(id))
    // More than a page at once: not one of those that stood there is left.
    const fresh = first >= 0 ? rows.slice(0, first) : begun ? rows : []
    if (fresh.length > 0) arrived.value = fresh
    known = new Set(rows.map(({ id }) => id))
    if (before.length === 0 || rows.length === 0 || !reading()) letIn()
    else {
      // Only what was seen stays: a new one that is pushed off by newer ones still waits.
      const off = fresh.length > 0 ? before.slice(-fresh.length).filter(({ id }) => !waiting.value.has(id)) : []
      waiting.value = new Set([...waiting.value, ...fresh.map(({ id }) => id)])
      pushed.value = [...off, ...pushed.value].filter(({ id }) => !known.has(id))
    }
    before = rows
  })
  // After the one above, in the same moment: the first answer itself is not new.
  watch(loaded, (is) => { begun = is })
  watch(whose, () => {
    before = []
    known = new Set()
    begun = false
    arrived.value = []
    letIn()
  }, { flush: 'sync' })
  watch(reading, (reads) => { if (!reads) letIn() })
  function letIn(): void {
    waiting.value = new Set()
    pushed.value = []
  }
  return {
    shown: computed(() => [...items().filter(({ id }) => !waiting.value.has(id)), ...pushed.value]),
    held: computed(() => items().filter(({ id }) => waiting.value.has(id))),
    arrived, letIn,
  }
}
