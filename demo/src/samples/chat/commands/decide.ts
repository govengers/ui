// A question with one answer, a name and a time, and what a thread led to.
import { change, state, type Inverse } from '../state'
import { canWithdraw, decisionsOf } from '../derive/decisions'
import { placeOf, threadOf } from '../derive/places'
import { firstSentence } from '../derive/text'
import { answered, mayChange, Refused } from '../server'
import { timeOf } from '../time'
import { callOff, colleaguesHear, refusals } from '../script'
import type { Decision, Id, Message, Place } from '../types'
import { changeThread } from './thread'
import { now, readTo } from './triage'
import { sendMessage } from './write'

const asked = (id: Id): Message & { decision: Decision } => {
  const message = state.messages[id]
  if (message?.decision === undefined || message.deletedAt !== undefined) throw new Refused('gone')
  return message as Message & { decision: Decision }
}

/** Puts a question to one person; it goes out as a message of yours. `again`: one that was refused goes once more, and what stands in the field by now stays there. */
export function requestDecision({ place, text = '', files = [], decision, again = false }: { place: Place; text?: string; files?: readonly Id[]; decision: Omit<Decision, 'status'>; again?: boolean }): Inverse {
  if (decision.title.trim() === '') throw new Refused('nothing')
  if (decision.until <= now()) throw new Refused('past')
  return sendMessage({ place, text, files, decision: { ...decision, status: 'open' }, keepsDraft: again })
}

/** Answers it. Money is never shown as spent before the server has said so, so this one waits. */
export async function decideRequest({ id, status, note }: { id: Id; status: 'approved' | 'declined'; note?: string | undefined }): Promise<Inverse> {
  const before = asked(id)
  if (before.decision.of !== state.me) throw new Refused('notYours')
  try {
    await answered(refusals[id])
  } catch (failure) {
    // The offer it was about is no longer there: nobody can say yes to it, and whoever asked asks again.
    if (failure instanceof Refused && failure.reason === 'offerChanged') takeBack(id)
    throw failure
  }
  // Its time may have come while the answer was on its way.
  if (isOver(asked(id).decision)) expire(id)
  const message = asked(id)
  if (message.decision.status === 'expired') throw new Refused('expired', { time: timeOf(message.decision.until) })
  if (message.decision.status !== 'open') throw new Refused('decided')
  const at = now()
  const back = change((rows) => {
    rows.patch('messages', id, { decision: { ...message.decision, status, decidedAt: at, ...(note?.trim() ? { note: note.trim() } : {}) } })
    if (message.thread !== undefined) changeThread(rows, message.thread, () => ({ outcome: { message: id, text: message.decision.title, by: state.me, at, status } }))
    readTo(rows, placeOf(message))
    if (state.drafts[reasonId(id)]) rows.drop('drafts', reasonId(id))
  })
  colleaguesHear(id, 'decided')
  return () => { callOff(id); back() }
}

/** Why one says no, while it is written: it stays with its question when the thread is closed, as what stands in the field does. */
export const reasonId = (question: Id): Id => `reason ${question}`
export function saveReason({ id, text }: { id: Id; text: string }): Inverse {
  const at = reasonId(id)
  return change((rows) => (text === '' ? rows.drop('drafts', at) : rows.put('drafts', { id: at, text, files: [] })))
}

function takeBack(id: Id): void {
  change((rows) => rows.patch('messages', id, { decision: { ...asked(id).decision, status: 'withdrawn' } }))
  colleaguesHear(id, 'decided')
}

/** Nobody has answered in time: from now on nobody can, and whoever asked hears of it. */
function expire(id: Id): void {
  change((rows) => rows.patch('messages', id, { decision: { ...asked(id).decision, status: 'expired' } }))
  colleaguesHear(id, 'decided')
}
const isOver = ({ status, until }: Decision): boolean => status === 'open' && until <= now()
/** The questions whose time has come; the frame calls it every minute. */
export function expireDue(): void {
  for (const { message, decision } of decisionsOf(state)) if (isOver(decision)) expire(message.id)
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
    if (message.thread !== undefined && threadOf(state, message.thread).outcome?.message === id) changeThread(rows, message.thread, () => ({ outcome: undefined }))
  })
  // Taken back after its time: it is open for nobody any more.
  if (isOver(asked(id).decision)) expire(id)
  return back
}

export function followThread({ thread, follow }: { thread: Id; follow: boolean }): Inverse {
  mayChange()
  return change((rows) => changeThread(rows, thread, ({ followers }) => ({ followers: follow ? [...new Set([...followers, state.me])] : followers.filter((id) => id !== state.me) })))
}

/** What a thread led to stands under its first message. `null` takes it away. */
export function setOutcome({ thread, message }: { thread: Id; message: Id | null }): Inverse {
  mayChange()
  const said = message === null ? undefined : state.messages[message]
  if (message !== null && (said === undefined || said.deletedAt !== undefined || said.state !== undefined || said.text === '')) throw new Refused('gone')
  return change((rows) => changeThread(rows, thread, () => ({ outcome: said && { message: said.id, text: firstSentence(said.text), by: state.me, at: now() } })))
}

export function renameThread({ thread, title }: { thread: Id; title: string }): Inverse {
  mayChange()
  // An empty title brings the first sentence back.
  return change((rows) => changeThread(rows, thread, () => ({ title: title.trim() || undefined })))
}
