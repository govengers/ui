// What stands beside a channel: the questions that are open in it and what its threads led to, what
// somebody pinned, and the files that were posted there. Pure functions of the state.
import type { DecisionStatus, FileItem, Id, Message, Moment, State } from '../types'
import { decisionsOf } from './decisions'
import { replacedBy } from './files'
import { byTime } from './places'

/** A question that waits for its answer, or something that was settled. */
export interface Standing {
  /** The message with the question, or the one that settled it. */
  id: Id
  thread?: Id | undefined
  text: string
  status: DecisionStatus | 'told'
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
  // Asked in the channel itself: no thread holds what it led to.
  const answered = decisions.filter(({ message, decision }) => message.thread === undefined && decision.status !== 'open')
    .map(({ message, decision }): Standing => ({ id: message.id, text: decision.title, status: decision.status, by: decision.of, at: decision.decidedAt ?? message.at }))
  return [...open.sort(byTime), ...[...led, ...answered].sort((one, other) => -byTime(one, other))]
}

/** What was pinned last stands first. */
export const pinnedIn = (state: State, conversation: Id): Message[] =>
  Object.values(state.messages).filter((message) => message.in === conversation && message.pinned !== undefined && message.deletedAt === undefined).sort((one, other) => (one.pinned!.at < other.pinned!.at ? 1 : -1))

export interface Posted { file: FileItem; /** Where it was posted here last. */ message: Message }
/** Every file once, the newest first. One that a newer version took the place of is left out: here nobody picks an old plan. */
export function filesIn(state: State, conversation: Id): Posted[] {
  const posted = Object.values(state.messages).filter((message) => message.in === conversation && message.deletedAt === undefined && message.files !== undefined).sort((one, other) => -byTime(one, other))
  const seen = new Set<Id>()
  return posted.flatMap((message) => message.files!.flatMap((id) => {
    const file = state.files[id]
    if (file === undefined || seen.has(id) || replacedBy(state, id) !== undefined) return []
    seen.add(id)
    return [{ file, message }]
  }))
}
