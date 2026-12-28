// Reading a place: the line where the new messages begin stays while one reads, and what stands there
// counts as read after a second on the screen. Passing by is not reading.
import { computed, onScopeDispose, ref, watch, type Ref } from 'vue'
import { useSample } from '../sample'
import { readPlace } from './commands/triage'
import { isMine, placeId, unreadAt } from './derive/places'
import { state } from './state'
import type { Id, Place } from './types'

export interface Reading {
  /** The first message that was new when the place was opened. */
  newFrom: Ref<Id | undefined>
  /** Marked unread by hand from this message on: it stays so while it is on the screen. */
  leaveUnread(from: Id): void
}

export function useReading(place: () => Place | undefined): Reading {
  const { clock } = useSample()
  const newFrom = ref<Id>()
  let left: Id | undefined
  let stop: () => void = () => undefined
  onScopeDispose(() => stop())

  const id = computed(() => { const at = place(); return at && placeId(at) })
  // In a channel one only looks into nothing is new: one has never read it.
  const unread = computed(() => { const at = place(); return at === undefined || !isMine(state, at.conversation) ? [] : unreadAt(state, at) })
  watch(id, () => {
    left = undefined
    newFrom.value = unread.value[0]?.id
  }, { immediate: true, flush: 'sync' })
  // What comes in while it is on the screen is read, too.
  watch(() => [id.value, unread.value.length] as const, ([now, count]) => {
    stop()
    const at = place()
    if (at === undefined || count === 0 || left === now) return
    stop = clock.after(1000, () => { if (id.value === now) readPlace(at) })
  }, { immediate: true })

  return {
    newFrom,
    leaveUnread(from) {
      left = id.value
      newFrom.value = from
    },
  }
}
