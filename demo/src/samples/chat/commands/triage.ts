// What the reader does with what waits: read it, be done with it, keep it for later.
import { change, state, type Inverse, type Writer } from '../state'
import { openAt } from '../derive/decisions'
import { messagesAt, personOf, placeId, placeOf, unreadFrom } from '../derive/places'
import { placeOfItem, standsFor } from '../derive/catchup'
import { firstName } from '../derive/text'
import { mayChange, Refused } from '../server'
import { momentOf, timeOf } from '../time'
import type { Id, Item, Moment, Place } from '../types'

export const now = (): Moment => momentOf(Date.now())

/** Reads a place to its end. It keeps waiting: reading is not answering. */
export const readPlace = (place: Place): Inverse => change((rows) => readTo(rows, place))
/** Reads several places at once: "Mark both read". */
export function markRead({ places }: { places: readonly Place[] }): Inverse {
  mayChange()
  return change((rows) => { for (const place of places) readTo(rows, place) })
}
/** Without `until` to its end. */
export function readTo(rows: Writer, place: Place, until?: Moment): void {
  const id = placeId(place)
  const last = until ?? messagesAt(state, place).at(-1)?.at
  if (last !== undefined && last > (state.reads[id]?.until ?? state.lastVisit)) rows.put('reads', { id, until: last })
}

/** From this message on, everything there is new again. */
export function markUnread({ place, message }: { place: Place; message: Id }): Inverse {
  mayChange()
  const messages = messagesAt(state, place)
  const from = unreadFrom(state, place, message)
  const at = messages.findIndex((each) => each.id === from)
  if (at < 0) throw new Refused('gone')
  const until = messages[at - 1]?.at ?? '0'
  return change((rows) => rows.put('reads', { id: placeId(place), until }))
}

/** It waits for you, whatever you had done with it before. */
export function waitAt(rows: Writer, place: Place): void {
  const id = placeId(place)
  if (state.items[id]?.state !== 'waiting') rows.put('items', { id, ...place, state: 'waiting' })
}

const itemOf = (id: Id): Item => {
  const item = state.items[id]
  if (item === undefined) throw new Refused('gone')
  return item
}

/** What asks for your answer is done with the answer; until then it can only be put off. */
export function finishItem({ id }: { id: Id }): Inverse {
  mayChange()
  const item = itemOf(id)
  const asks = item.message === undefined ? openAt(state, placeOfItem(item)) : undefined
  if (asks !== undefined) throw new Refused('unanswered', { name: firstName(personOf(state, asks.from)) })
  return change((rows) => {
    const { until: _, ...rest } = item
    rows.put('items', { ...rest, state: 'done', since: now() })
    if (item.message === undefined) readTo(rows, placeOfItem(item))
  })
}

/** Puts a waiting conversation aside, or a single message: `{ message: 'm9' }`. Without a time it stays in Later. */
export function snoozeItem({ id, message, until }: { id?: Id; message?: Id; until?: Moment | undefined }): Inverse {
  mayChange()
  if (until !== undefined && until <= now()) throw new Refused('past')
  const about = message === undefined ? undefined : state.messages[message]
  const whole = about && standsFor(state, about)
  const item: Item = about === undefined ? itemOf(id!) : whole !== undefined ? state.items[placeId(whole)] ?? { id: placeId(whole), ...whole, state: 'waiting' } : { id: about.id, ...placeOf(about), message: about.id, state: 'later' }
  const due = item.message === undefined ? openAt(state, placeOfItem(item))?.decision.until : undefined
  if (due !== undefined && due > now() && (until === undefined || until >= due)) throw new Refused('late', { time: timeOf(due) })
  return change((rows) => {
    const { until: _, ...rest } = item
    rows.put('items', { ...rest, state: 'later', since: now(), ...(until === undefined ? {} : { until }) })
    if (item.message === undefined) readTo(rows, placeOfItem(item))
  })
}

export function reopenItem({ id }: { id: Id }): Inverse {
  mayChange()
  const { until: _, since: __, ...rest } = itemOf(id)
  return change((rows) => rows.put('items', { ...rest, state: 'waiting' }))
}
