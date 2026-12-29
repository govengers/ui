// What stands beside a conversation: the questions that are open in a channel and what its threads led to, what
// somebody pinned, the files that were posted there, and what one has going on with a person elsewhere. Pure
// functions of the state.
import type { FileItem, Id, Message, Moment, Place, State } from '../types'
import { waiting, type Entry } from './catchup'
import { decisionsOf } from './decisions'
import { filesOfMessage, replacedBy } from './files'
import { byTime, isMine, messagesByPlace, placeId, threadOf } from './places'

/** A question that waits for its answer, or something that was settled. */
export interface Standing {
  /** The message with the question, or the one that settled it. */
  id: Id
  thread?: Id | undefined
  text: string
  status: 'open' | 'approved' | 'declined' | 'told'
  /** Who has to answer, or who settled it. */
  by: Id
  /** Until when, or since when. */
  at: Moment
  /** Cents. */
  amount?: number | undefined
}

/** Open questions first, the most urgent on top; then what was settled, the newest first. */
export function standingIn(state: State, conversation: Id): Standing[] {
  const decisions = decisionsOf(state).filter(({ message }) => message.in === conversation)
  const open = decisions.filter(({ decision }) => decision.status === 'open')
    .map(({ message, decision }): Standing => ({ id: message.id, thread: message.thread, text: decision.title, status: 'open', by: decision.of, at: decision.until, amount: decision.amount }))
  const led = Object.values(state.threads).flatMap(({ id, outcome }): Standing[] => (outcome === undefined || state.messages[id]?.in !== conversation ? [] : [{ id: outcome.message, thread: id, text: outcome.text, status: outcome.status ?? 'told', by: outcome.by, at: outcome.at }]))
  // Asked in the channel itself, or approved while its thread says something else by now: the money is spent all the same.
  const said = new Set(Object.values(state.threads).flatMap(({ outcome }) => (outcome === undefined ? [] : [outcome.message, outcome.decision])))
  const answered = decisions.flatMap(({ message, decision: { status, title, of, decidedAt } }): Standing[] =>
    (said.has(message.id) || (status !== 'approved' && (status !== 'declined' || message.thread !== undefined)) ? [] : [{ id: message.id, thread: message.thread, text: title, status, by: of, at: decidedAt ?? message.at }]))
  return [...open.sort(byTime), ...[...led, ...answered].sort((one, other) => -byTime(one, other))]
}

/** What was pinned last stands first. */
export const pinnedIn = (state: State, conversation: Id): Message[] =>
  Object.values(state.messages).filter((message) => message.in === conversation && message.pinned !== undefined && message.deletedAt === undefined).sort((one, other) => (one.pinned!.at < other.pinned!.at ? 1 : -1))

export interface Posted { file: FileItem; /** Where it was posted here last. */ message: Message }
/** Every file once, the newest first. One that a newer version took the place of is left out: here nobody picks an old plan. */
export function filesIn(state: State, conversation: Id): Posted[] {
  const posted = Object.values(state.messages).filter((message) => message.in === conversation && message.deletedAt === undefined).sort((one, other) => -byTime(one, other))
  const seen = new Set<Id>()
  return posted.flatMap((message) => filesOfMessage(message).flatMap((id) => {
    const file = state.files[id]
    if (file === undefined || seen.has(id) || replacedBy(state, id) !== undefined) return []
    seen.add(id)
    return [{ file, message }]
  }))
}

/** A thread somebody and you are both in, or a place where they wait for you. */
export interface Shared { place: Place; asks?: Entry | undefined; /** The newest message there. */ last: Message }
/** What they wait for in the order of Catch up, then the threads the two of you are in, the newest first. */
export function sharedWith(state: State, person: Id, now: Moment): Shared[] {
  const places = messagesByPlace(state)
  const asks = waiting(state, now, state.workspace, places).filter(({ message, place }) => message.from === person && state.conversations[place.conversation]?.kind === 'channel')
    .map((entry): Shared => ({ place: entry.place, asks: entry, last: entry.message }))
  const asked = new Set(asks.map(({ place }) => placeId(place)))
  const threads = [...places].flatMap(([thread, messages]): Shared[] => {
    const root = state.messages[thread]
    const last = messages.filter(({ deletedAt }) => deletedAt === undefined).at(-1)
    if (root === undefined || last === undefined || asked.has(thread) || !isMine(state, root.in) || state.conversations[root.in]?.workspace !== state.workspace) return []
    const people = new Set([...threadOf(state, thread).followers, ...messages.map(({ from }) => from)])
    return people.has(person) && people.has(state.me) ? [{ place: { conversation: root.in, thread }, last }] : []
  })
  return [...asks, ...threads.sort((one, other) => -byTime(one.last, other.last))]
}
