// The state of the desk: what waits, what of it is open, what comes next when it is dealt with. What
// is open is in the address (address.ts); the rows come from the server.
import { computed, nextTick, onScopeDispose, ref, shallowRef, watch, type ComputedRef, type Ref, type ShallowRef, type WritableComputedRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useLive, type LiveRead } from '@/api/vue'
import { heirOf } from '../../../../../ui/ItemList/items'
import type { Id } from '../model/types'
import { cameFromList } from '../parts/step'
import { live, type DeskData, type DeskItem, type FolderRow } from '../world'
import { addressOf, docOf, halfOf, type Half } from './address'

export interface Desk {
  read: LiveRead<DeskData>
  /** Where a document can go. Only the filing form needs them: an approval does not wait for them. */
  folders: LiveRead<FolderRow[]>
  /** Everything that waits. */
  all: ComputedRef<DeskItem[]>
  half: ComputedRef<Half>
  /** Of the half on screen. */
  items: ComputedRef<DeskItem[]>
  current: ShallowRef<DeskItem | undefined>
  /** Its row, for the list; none once it is gone. */
  row: WritableComputedRef<Id | null>
  /** From 1; 0 when nothing is open. */
  position: ComputedRef<number>
  /** What is open was dealt with by somebody else, while it was read. */
  gone: Ref<boolean>
  /** The address names one that does not wait here: an old link, or one that somebody else was faster with. Nothing else opens in its place. */
  away: Ref<Id | undefined>
  open(id: Id | undefined): void
  /** On from the one that somebody else has dealt with. */
  goOn(): void
  /** Back to the pile, where a document has the screen for itself. */
  close(): void
  /** Goes on by one, or back; stops at both ends. */
  step(by: 1 | -1): void
  /** It left the desk through this person: the next one opens. */
  decided(id: Id): void
  /** It is back: it opens again. */
  undone(id: Id): void
  /** It came just now, from this computer: it opens, also from the half it does not belong to. */
  arrived(id: Id): void
}

/** `alone`: the pile and a document do not stand side by side, so nothing opens by itself. */
export function useDesk(alone: () => boolean, arrived: () => void): Desk {
  const route = useRoute()
  const router = useRouter()
  const read = useLive(live.desk)
  const folders = useLive(live.folders)
  /** Decided here, and in which half. The server's rows follow a moment later: from then on they alone say what waits, for it can come back. */
  const left = shallowRef(new Map<Id, { half: Half; followed: boolean }>())
  const rowsOf = (): readonly DeskItem[] => read.data.value?.items ?? []
  const all = computed(() => rowsOf().filter(({ document }) => left.value.get(document.id)?.followed !== false))
  const follow = (): void => { left.value = new Map([...left.value].map(([id, one]) => [id, { ...one, followed: one.followed || rowsOf().every(({ document }) => document.id !== id) }])) }
  watch(read.data, follow, { flush: 'sync' })
  const half = computed(() => halfOf(route))
  const items = computed(() => (half.value === 'all' ? all.value : all.value.filter(({ task }) => task === half.value)))
  const current = shallowRef<DeskItem>()
  const gone = ref(false)
  const away = ref<Id>()
  /** Its row is on the way: it came from this computer, or came back. */
  let expected: Id | undefined
  /** Where the open one stood, for the one that takes its place; the other half begins at its top. */
  let place = 0
  watch(half, () => { place = 0 }, { flush: 'sync' })

  const at = (id: Id | undefined): number => items.value.findIndex(({ document }) => document.id === id)
  const position = computed(() => at(current.value?.document.id) + 1)
  let here = true
  onScopeDispose(() => { here = false })
  /** An undo may come from another page: then nothing here opens. From a pile that is a page of its own it is a step, and Back leads to it. */
  function open(id: Id | undefined, show = half.value): void {
    if (here) void router[alone() && current.value === undefined ? 'push' : 'replace'](addressOf(route, { doc: id, show }))
  }

  /** The one that takes the place of what has left the list. */
  const following = (rows: readonly DeskItem[]): DeskItem | undefined => rows[Math.min(place, rows.length - 1)]
  watch([items, () => docOf(route), alone], ([rows, wanted], before) => {
    if (!here || route.name !== 'desk' || read.data.value === undefined) return
    const found = rows.find(({ document }) => document.id === wanted)
    away.value = undefined
    if (found !== undefined) {
      gone.value = false
      if (expected === wanted) expected = undefined
      place = rows.indexOf(found)
      current.value = found
      return
    }
    // Somebody else took it away while it was being read: it stays until the person goes on, also where it had opened by itself.
    const shown = current.value?.document.id
    if (shown !== undefined && (wanted === undefined ? !alone() : wanted === shown) && !left.value.has(shown) && before[1] === wanted && all.value.every(({ document }) => document.id !== shown)) {
      gone.value = true
      return
    }
    gone.value = false
    if (wanted !== undefined && wanted !== expected && !left.value.has(wanted)) {
      // In the other half it waits all the same.
      if (all.value.some(({ document }) => document.id === wanted)) return open(wanted, 'all')
      away.value = wanted
      current.value = undefined
      return
    }
    const next = alone() && wanted === undefined ? undefined : following(rows)
    current.value = next
    if (next !== undefined) place = rows.indexOf(next)
  }, { immediate: true })

  return {
    read, folders, all, half, items, current, position, gone, away, open,
    row: computed({ get: () => (gone.value ? null : current.value?.document.id ?? null), set: (id) => open(id ?? undefined) }),
    close() {
      if (cameFromList(route.path, 'doc')) router.back()
      else open(undefined)
    },
    goOn() {
      const next = following(items.value)
      open(next?.document.id)
      if (next === undefined) return
      gone.value = false
      current.value = next
    },
    step(by) {
      const next = items.value[position.value === 0 ? place : position.value - 1 + by]
      if (next !== undefined) open(next.document.id)
    },
    decided(id) {
      // One half is worked through before the other, as the list does it.
      const next = heirOf(id, (['approve', 'file'] as const).map((task) => ({ items: items.value.filter((item) => item.task === task).map(({ document }) => document) })), () => true)
      left.value = new Map([...left.value, [id, { half: half.value, followed: false }]])
      follow()
      // The answer can take a moment, and by then the person has another one before them: that one stays.
      if (current.value === undefined ? alone() : current.value.document.id !== id) return
      open(next)
      void nextTick(arrived)
    },
    undone(id) {
      const from = left.value.get(id)?.half
      expected = id
      left.value = new Map([...left.value].filter(([each]) => each !== id))
      open(id, from === half.value ? from : 'all')
    },
    arrived(id) {
      expected = id
      open(id, half.value === 'approve' ? 'all' : half.value)
    },
  }
}
