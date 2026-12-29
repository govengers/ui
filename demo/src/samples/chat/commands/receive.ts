// What comes from others: a message at its place, and a place in Catch up when it is meant for you.
import { change, state, type Inverse } from '../state'
import { addresses, placeOf, placeId } from '../derive/places'
import type { Id, Message } from '../types'
import { changeThread } from './thread'
import { now } from './triage'

/** Something has come from a colleague: a message, or the answer to a question of yours. */
export type Arrival = 'said' | 'answered'
const listeners = new Set<(message: Id, what: Arrival) => void>()
export function onArrival(listener: (message: Id, what: Arrival) => void): Inverse {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
export function told(message: Id, what: Arrival): void {
  for (const listener of listeners) listener(message, what)
}

let count = 0
/** A new id: "x1", "x2". The seed's rows have ids of their own, so none is met twice. */
export const newId = (): Id => `x${++count}`
/** Written or received since the visitor came: the browser has it, whatever became of reading the older ones. */
export const isNew = ({ id }: Pick<Message, 'id'>): boolean => /^x\d+$/.test(id)

export function receive(given: Omit<Message, 'id' | 'at'> & Partial<Pick<Message, 'id' | 'at'>>): Inverse & { id: Id } {
  const message: Message = { id: newId(), at: now(), ...given }
  const back = change((rows) => {
    rows.put('messages', message)
    if (message.thread !== undefined) changeThread(rows, message.thread, ({ followers }) => ({ followers: [...new Set([...followers, message.from])] }))
    if (!addresses(state, message)) return
    const place = placeOf(message)
    const id = placeId(place)
    if (state.items[id]?.state !== 'waiting') rows.put('items', { id, ...place, state: 'waiting' })
  })
  told(message.id, 'said')
  return Object.assign(() => back(), { id: message.id })
}
