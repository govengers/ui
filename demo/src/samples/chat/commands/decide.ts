// A question with one answer, a name and a time, and what a thread led to.
import { change, state, type Inverse } from '../state'
import { canWithdraw } from '../derive/decisions'
import { placeOf, threadOf } from '../derive/places'
import { firstSentence } from '../derive/text'
import { answered, mayChange, Refused } from '../server'
import { callOff, colleaguesHear, refusals } from '../script'
import type { Decision, Id, Message, Place } from '../types'
import { now, readTo } from './triage'
import { sendMessage } from './write'

const asked = (id: Id): Message & { decision: Decision } => {
  const message = state.messages[id]
  if (message?.decision === undefined || message.deletedAt !== undefined) throw new Refused('gone')
  return message as Message & { decision: Decision }
}

/** Puts a question to one person; it goes out as a message of yours. */
export function requestDecision({ place, text = '', files = [], decision }: { place: Place; text?: string; files?: readonly Id[]; decision: Omit<Decision, 'status'> }): Inverse {
  if (decision.title.trim() === '') throw new Refused('nothing')
  if (decision.until <= now()) throw new Refused('past')
  return sendMessage({ place, text, files, decision: { ...decision, status: 'open' } })
}

/** Answers it. Money is never shown as spent before the server has said so, so this one waits. */
export async function decideRequest({ id, status, note }: { id: Id; status: 'approved' | 'declined'; note?: string | undefined }): Promise<Inverse> {
  const before = asked(id)
  if (before.decision.of !== state.me) throw new Refused('notYours')
  await answered(refusals[id])
  const message = asked(id)
  if (message.decision.status !== 'open') throw new Refused('decided')
  const at = now()
  const back = change((rows) => {
    rows.patch('messages', id, { decision: { ...message.decision, status, decidedAt: at, ...(note?.trim() ? { note: note.trim() } : {}) } })
    if (message.thread !== undefined) rows.put('threads', { ...threadOf(state, message.thread), outcome: { message: id, text: message.decision.title, by: state.me, at, status } })
    readTo(rows, placeOf(message))
  })
  colleaguesHear(id, 'decided')
  return () => { callOff(id); back() }
}

/** Opens the question again, as long as whoever asked has not acted on the answer. */
export async function withdrawDecision({ id }: { id: Id }): Promise<Inverse> {
  await answered()
  const message = asked(id)
  if (!canWithdraw(state, message)) throw new Refused('actedOn', { name: state.people[message.from]?.name ?? '' })
  callOff(id)
  const { decidedAt: _, note: __, ...open } = message.decision
  const back = change((rows) => {
    rows.patch('messages', id, { decision: { ...open, status: 'open' } })
    if (message.thread !== undefined) {
      const { outcome, ...thread } = threadOf(state, message.thread)
      if (outcome?.message === id) rows.put('threads', thread)
    }
  })
  return back
}

export function followThread({ thread, follow }: { thread: Id; follow: boolean }): Inverse {
  mayChange()
  const { followers, ...rest } = threadOf(state, thread)
  return change((rows) => rows.put('threads', { ...rest, followers: follow ? [...new Set([...followers, state.me])] : followers.filter((id) => id !== state.me) }))
}

/** What a thread led to stands under its first message. `null` takes it away. */
export function setOutcome({ thread, message }: { thread: Id; message: Id | null }): Inverse {
  mayChange()
  const { outcome: _, ...rest } = threadOf(state, thread)
  const said = message === null ? undefined : state.messages[message]
  if (message !== null && (said === undefined || said.deletedAt !== undefined)) throw new Refused('gone')
  return change((rows) => rows.put('threads', said === undefined ? rest : { ...rest, outcome: { message: said.id, text: firstSentence(said.text), by: state.me, at: now() } }))
}

export function renameThread({ thread, title }: { thread: Id; title: string }): Inverse {
  mayChange()
  const { title: _, ...rest } = threadOf(state, thread)
  // An empty title brings the first sentence back.
  return change((rows) => rows.put('threads', title.trim() === '' ? rest : { ...rest, title: title.trim() }))
}
