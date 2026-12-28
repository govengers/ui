// One line per message in the files beside this one.
import { on } from '../time'
import type { Id, Message, Reaction } from '../types'

export type More = Partial<Omit<Message, 'id' | 'in' | 'from' | 'at' | 'text'>>

/** The messages of one conversation: `say('m1', 18, '14:10', 'matteo', 'Plan set 4 ...')`. */
export const sayIn = (conversation: Id) => (id: Id, day: number, time: string, from: Id, text: string, more: More = {}): Message => ({ id, in: conversation, at: on(day, time), from, text, ...more })

export const marked = (mark: Reaction['mark'], ...by: Id[]): Reaction => ({ mark, by })
