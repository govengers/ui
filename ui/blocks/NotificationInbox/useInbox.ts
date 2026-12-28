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
  mark: (item: Item, read: boolean) => Promise<void>
  markAll: () => Promise<void>
  /** Takes the last `markAll` back; undefined when that is not possible or no longer wanted. */
  undoAll: ComputedRef<(() => Promise<void>) | undefined>
  forget: () => void
  /** Why the last mark did not go through. */
  failure: Ref<unknown>
}

/** `counted` is the server's number, `total` how many rows there are. */
export function useMarks<Connection, Item extends NotificationLike>(connection: Readonly<Ref<Connection>>, items: () => readonly Item[], counted: () => number | undefined, total: () => number | undefined, calls: MarkCalls<Connection, Item>): Marks<Item> {
  const failure = shallowRef<unknown>()
  /** Marked with all the others: the server's answer names no rows, so they count as read until each says so itself. */
  const covered = shallowRef<ReadonlySet<string>>(new Set())
  /** What the last `markAll` marked. */
  const last = shallowRef<readonly Item[]>()
  /** The number the person expects after their own marks, until the server's count has caught up. */
  const expected = ref<number>()
  let running = 0
  let timer: ReturnType<typeof setTimeout> | undefined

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
    last.value = undefined
    failure.value = undefined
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

  async function mark(item: Item, read: boolean): Promise<void> {
    if (isUnread(item) !== read || (!read && !calls.unread)) return
    last.value = undefined
    const before = covered.value
    // Read in both ways until the row says so itself: one that is no longer in the list never will.
    covered.value = new Set(read ? [...before, item.id] : [...before].filter((id) => id !== item.id))
    await run(read ? -1 : 1, (current) => (read ? calls.read : calls.unread!)(current, item), () => { covered.value = before })
  }

  async function markAll(): Promise<void> {
    const rows = items().filter(isUnread)
    const { n, exact } = unread.value
    const before = covered.value
    covered.value = new Set([...before, ...rows.map(({ id }) => id)])
    last.value = undefined
    const went = await run(-n, calls.all, () => { covered.value = before })
    // Only when every one of them is here can each be marked as unread again.
    if (went && calls.unread && exact && rows.length === n) last.value = rows
  }

  const undoAll = computed(() => {
    const rows = last.value
    if (!rows || rows.length === 0) return undefined
    return async () => {
      last.value = undefined
      covered.value = new Set([...covered.value].filter((id) => !rows.some((row) => row.id === id)))
      let lost: readonly Item[] = []
      await run(rows.length, async (current) => {
        const answers = await Promise.allSettled(rows.map((row) => calls.unread!(current, row)))
        lost = rows.filter((_, at) => answers[at]!.status === 'rejected')
        const refused = answers.find((answer) => answer.status === 'rejected')
        if (refused) throw refused.reason
      }, () => {
        // What went through stays; the rest is read as before, and can be tried again.
        covered.value = new Set([...covered.value, ...lost.map(({ id }) => id)])
        if (expected.value !== undefined) expected.value += rows.length - lost.length
        last.value = lost
      })
    }
  })

  return { isUnread, unread, mark, markAll, undoAll, failure, forget: () => { last.value = undefined; failure.value = undefined } }
}

/**
 * New rows move nothing while somebody reads: they wait until they are let in, and what they push off the end of
 * the page stays as long. `items` newest first.
 * Older ones that were asked for come in at once. `arrived` are the last ones that came by themselves.
 */
export function useHeld<Item extends NotificationLike>(items: () => readonly Item[], reading: () => boolean): { shown: ComputedRef<Item[]>; held: ComputedRef<Item[]>; arrived: Readonly<Ref<readonly Item[]>>; letIn: () => void } {
  const arrived = shallowRef<readonly Item[]>([])
  const waiting = shallowRef<ReadonlySet<string>>(new Set())
  /** Pushed off the end of the page by new ones, not gone. */
  const pushed = shallowRef<readonly Item[]>([])
  let before = items()
  let known = new Set(before.map(({ id }) => id))
  watch(items, (rows) => {
    const first = rows.findIndex(({ id }) => known.has(id))
    // Nothing stood there yet, or another person's list: nobody is reading a row of it.
    const fresh = rows.slice(0, Math.max(0, first))
    if (fresh.length > 0) arrived.value = fresh
    known = new Set(rows.map(({ id }) => id))
    if (first < 0 || !reading()) letIn()
    else {
      waiting.value = new Set([...waiting.value, ...fresh.map(({ id }) => id)])
      const off = fresh.length > 0 ? before.slice(-fresh.length) : []
      pushed.value = [...off, ...pushed.value].filter(({ id }) => !known.has(id))
    }
    before = rows
  })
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
