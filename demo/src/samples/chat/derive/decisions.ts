// The money behind a decision: what the project has kept for the unplanned, and what an answer leaves.
import type { Decision, Id, Message, Place, State } from '../types'
import { messagesAt } from './places'

/** Every question that was asked. One that has not arrived yet, or was refused, has been put to nobody. */
export const decisionsOf = (state: State): { message: Message; decision: Decision }[] =>
  Object.values(state.messages).flatMap((message) => (message.decision === undefined || message.deletedAt !== undefined || message.state !== undefined ? [] : [{ message, decision: message.decision }]))

export type Question = Message & { decision: Decision }
/** The question among these messages that waits for this person's answer, or for anybody's; the last one that was asked. */
export const openIn = (messages: readonly Message[], person?: Id): Question | undefined =>
  messages.filter((message): message is Question => message.decision?.status === 'open' && message.deletedAt === undefined && message.state === undefined && (person === undefined || message.decision.of === person)).at(-1)
/** Answered: others act on it, and what it costs is spent. It stays where it stands. */
export const isSettled = ({ decision }: Message): boolean => decision?.status === 'approved' || decision?.status === 'declined'
/** Nobody can answer it any more: its time is over, or it was taken back. */
export const isOver = ({ decision }: Message): boolean => decision?.status === 'expired' || decision?.status === 'withdrawn'
/** The one that waits for you at a place. */
export const openAt = (state: State, place: Place): Question | undefined => openIn(messagesAt(state, place), state.me)

/** What waits for you in a conversation and its threads, the most urgent one. */
export const urgentIn = (state: State, conversation: Id): Question | undefined =>
  decisionsOf(state).filter(({ message, decision }) => message.in === conversation && decision.status === 'open' && decision.of === state.me)
    .sort((one, other) => (one.decision.until < other.decision.until ? -1 : 1)).map(({ message, decision }) => ({ ...message, decision }))[0]

/** Cents of a project's contingency that nobody has spent: approved decisions are taken off. */
export function contingencyLeft(state: State, project: Id): number {
  const { contingency, spent } = state.projects[project] ?? { contingency: 0, spent: 0 }
  const approved = decisionsOf(state).filter(({ decision }) => decision.project === project && decision.status === 'approved')
  return contingency - spent - approved.reduce((sum, { decision }) => sum + (decision.amount ?? 0), 0)
}

/** What is left once this decision is approved; the same figure before and after, whatever is spent later. One that was declined costs nothing. */
export function leftAfter(state: State, decision: Decision): number | undefined {
  if (decision.project === undefined || decision.amount === undefined) return undefined
  if (decision.status === 'approved' && decision.left !== undefined) return decision.left
  return contingencyLeft(state, decision.project) - (decision.status === 'open' ? decision.amount : 0)
}

/** An answer can be taken back until the person who asked has written again. */
export function canWithdraw(state: State, message: Message): boolean {
  const { decision } = message
  if (decision?.decidedAt === undefined || decision.of !== state.me) return false
  return !Object.values(state.messages).some((each) => each.from === message.from && each.at > decision.decidedAt! && (each.thread ?? each.in) === (message.thread ?? message.in))
}
