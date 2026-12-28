// What the reader does with what waits: read it, be done with it, keep it for later.
import { change, state, type Inverse, type Writer } from '../state'
import { messagesAt, placeId } from '../derive/places'
import { placeOfItem } from '../derive/catchup'
import { mayChange, Refused } from '../server'
import { momentOf } from '../time'
import type { Id, Item, Moment, Place } from '../types'

export const now = (): Moment => momentOf(Date.now())

/** Reads a place to its end. It keeps waiting: reading is not answering. */
export const readPlace = (place: Place): Inverse => change((rows) => readTo(rows, place))
/** Reads several places at once: "Mark both read". */
export function markRead({ places }: { places: readonly Place[] }): Inverse {
  mayChange()
  return change((rows) => { for (const place of places) readTo(rows, place) })
}
export function readTo(rows: Writer, place: Place): void {
  const id = placeId(place)
  const last = messagesAt(state, place).at(-1)?.at
  if (last !== undefined && last > (state.reads[id]?.until ?? state.lastVisit)) rows.put('reads', { id, until: last })
}

/** From this message on, everything there is new again. */
export function markUnread({ place, message }: { place: Place; message: Id }): Inverse {
  mayChange()
  const messages = messagesAt(state, place)
  const at = messages.findIndex((each) => each.id === message)
  if (at < 0) throw new Refused('gone')
  const until = messages[at - 1]?.at ?? '0'
  return change((rows) => rows.put('reads', { id: placeId(place), until }))
}

const itemOf = (id: Id): Item => {
  const item = state.items[id]
  if (item === undefined) throw new Refused('gone')
  return item
}

export function finishItem({ id }: { id: Id }): Inverse {
  mayChange()
  const item = itemOf(id)
  return change((rows) => {
    const { until: _, fresh: __, ...rest } = item
    rows.put('items', { ...rest, state: 'done', since: now() })
    if (item.message === undefined) readTo(rows, placeOfItem(item))
  })
}

/** Puts a waiting conversation aside, or a single message: `{ message: 'm9' }`. Without a time it stays in Later. */
export function snoozeItem({ id, message, until }: { id?: Id; message?: Id; until?: Moment | undefined }): Inverse {
  mayChange()
  if (until !== undefined && until <= now()) throw new Refused('past')
  const about = message === undefined ? undefined : state.messages[message]
  // The first message of a thread that waits stands for the thread.
  const thread = about && state.items[about.id]?.thread
  const item: Item = about === undefined || thread !== undefined ? itemOf(about?.id ?? id!) : { id: about.id, conversation: about.in, message: about.id, state: 'later' }
  return change((rows) => {
    const { until: _, fresh: __, ...rest } = item
    rows.put('items', { ...rest, state: 'later', since: now(), ...(until === undefined ? {} : { until }) })
    if (item.message === undefined) readTo(rows, placeOfItem(item))
  })
}

/** Takes what came in a moment ago into the list. Nothing to undo: it was there already. */
export function showFresh(): void {
  for (const { fresh, ...item } of Object.values(state.items)) if (fresh) state.items[item.id] = item
}

export function reopenItem({ id }: { id: Id }): Inverse {
  mayChange()
  const { until: _, since: __, fresh: ___, ...rest } = itemOf(id)
  return change((rows) => rows.put('items', { ...rest, state: 'waiting' }))
}
