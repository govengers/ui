// Reading a place: the line where the new messages begin stays while one reads, and it counts as read when its
// newest message has stood in front of somebody for a second, or when they say so. An open pane is no proof of that: it may still be
// loading, or stand further up.
import { computed, ref, watch, type Ref } from 'vue'
import { readPlace } from './commands/triage'
import { isMine, placeId, unreadAt } from './derive/places'
import { state } from './state'
import type { Id, Place } from './types'

export interface Reading {
  /** The first message that was new when the place was opened. */
  newFrom: Ref<Id | undefined>
  /** The newest message was seen: `seen` of the list. */
  seen(): void
  /** "Mark read": read to the end, wherever one stands in it. */
  read(): void
  /** Marked unread by hand from this message on: it stays so while it is on the screen. */
  leaveUnread(from: Id): void
}

export function useReading(place: () => Place | undefined): Reading {
  const newFrom = ref<Id>()
  let left: Id | undefined
  const id = computed(() => { const at = place(); return at && placeId(at) })
  watch(id, () => {
    const at = place()
    left = undefined
    // In a channel one only looks into nothing is new: one has never read it.
    newFrom.value = at === undefined || !isMine(state, at.conversation) ? undefined : unreadAt(state, at)[0]?.id
  }, { immediate: true, flush: 'sync' })

  return {
    newFrom,
    seen() {
      const at = place()
      if (at !== undefined && isMine(state, at.conversation) && left !== id.value) readPlace(at)
    },
    read() {
      const at = place()
      left = undefined
      newFrom.value = undefined
      if (at !== undefined && isMine(state, at.conversation)) readPlace(at)
    },
    leaveUnread(from) {
      left = id.value
      newFrom.value = from
    },
  }
}
