// A question with one answer, a name and a time, and what a thread led to.
import { change, state, type Inverse } from '../state'
import { canWithdraw, decisionsOf, leftAfter } from '../derive/decisions'
import { placeOf, threadOf } from '../derive/places'
import { firstSentence } from '../derive/text'
import { answered, mayChange, Refused } from '../server'
import { timeOf } from '../time'
import { callOff, colleaguesHear, refusals } from '../script'
import type { Decision, Id, Message, Place } from '../types'
import { changeThread } from './thread'
import { now, readTo, waitAt } from './triage'
import { saveAside, sendMessage } from './write'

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
  /** What the person had before them when they said yes. */
  const seen = leftAfter(state, before.decision)
  const refusal: unknown = await answered(refusals[id]).then(() => undefined, (failure: unknown) => failure)
  // Its time may have come while the answer was on its way, and then that is what became of it.
  if (isDue(asked(id).decision)) end(id, 'expired')
  const message = asked(id)
  if (message.decision.status === 'expired') throw new Refused('expired', { time: timeOf(message.decision.until) })
  if (message.decision.status !== 'open') throw new Refused('decided')
  // The offer it was about is no longer there: nobody can say yes to it, and whoever asked asks again.
  if (refusal instanceof Refused && refusal.reason === 'offerChanged') end(id, 'withdrawn')
  if (refusal !== undefined) throw refusal
  const left = status === 'approved' ? leftAfter(state, message.decision) : undefined
  if (status === 'approved' && left !== seen) throw new Refused('spent')
  const at = now()
  const back = change((rows) => {
    rows.patch('messages', id, { decision: { ...message.decision, status, decidedAt: at, ...(left === undefined ? {} : { left }), ...(note?.trim() ? { note: note.trim() } : {}) } })
    if (message.thread !== undefined) changeThread(rows, message.thread, () => ({ outcome: { message: id, text: message.decision.title, by: state.me, at, status } }))
    readTo(rows, placeOf(message), message.at)
    if (state.drafts[reasonId(id)]) rows.drop('drafts', reasonId(id))
  })
  colleaguesHear(id, 'decided')
  return () => { callOff(id); back() }
}

/** Why one says no, while it is written: it stays with its question when the thread is closed, as what stands in the field does. */
export const reasonId = (question: Id): Id => `reason ${question}`
export const saveReason = ({ id, text }: { id: Id; text: string }): Inverse => saveAside(reasonId(id), text === '' ? undefined : text)

/** From now on nobody can answer it, and whoever asked hears of it. An open question ends once: what became of it before stays. */
function end(id: Id, how: 'expired' | 'withdrawn'): void {
  const { decision } = asked(id)
  if (decision.status !== 'open') return
  change((rows) => rows.patch('messages', id, { decision: { ...decision, status: how } }))
  colleaguesHear(id, 'decided')
}
const isDue = ({ status, until }: Decision): boolean => status === 'open' && until <= now()
/** The questions whose time has come; the frame calls it every minute. */
export function expireDue(): void {
  for (const { message, decision } of decisionsOf(state)) if (isDue(decision)) end(message.id, 'expired')
}

/** Opens the question again, as long as whoever asked has not acted on the answer. */
export async function withdrawDecision({ id }: { id: Id }): Promise<Inverse> {
  await answered()
  const message = asked(id)
  if (!canWithdraw(state, message)) throw new Refused('actedOn', { name: state.people[message.from]?.name ?? '' })
  callOff(id)
  const { decidedAt: _, note: __, left: ___, ...open } = message.decision
  const back = change((rows) => {
    rows.patch('messages', id, { decision: { ...open, status: 'open' } })
    if (message.thread !== undefined && threadOf(state, message.thread).outcome?.message === id) changeThread(rows, message.thread, () => ({ outcome: undefined }))
    // It asks again, also where one was done with it.
    waitAt(rows, placeOf(message))
  })
  // Taken back after its time: it is open for nobody any more.
  if (isDue(asked(id).decision)) end(id, 'expired')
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
  const back = change((rows) => changeThread(rows, thread, () => ({ outcome: said && { message: said.id, text: firstSentence(said.text), by: state.me, at: now() } })))
  const mine = state.threads[thread]?.outcome
  // What it has led to since then stays: an order that was confirmed is not taken back with a flag.
  return () => { if (state.threads[thread]?.outcome === mine) back() }
}

export function renameThread({ thread, title }: { thread: Id; title: string }): Inverse {
  mayChange()
  // An empty title brings the first sentence back.
  return change((rows) => changeThread(rows, thread, () => ({ title: title.trim() || undefined })))
}
