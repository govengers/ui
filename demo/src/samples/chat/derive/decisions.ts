// The money behind a decision: what the project has kept for the unplanned, and what an answer leaves.
import type { Decision, Id, Message, State } from '../types'

export const decisionsOf = (state: State): { message: Message; decision: Decision }[] =>
  Object.values(state.messages).flatMap((message) => (message.decision === undefined || message.deletedAt !== undefined ? [] : [{ message, decision: message.decision }]))

/** Cents of a project's contingency that nobody has spent: approved decisions are taken off. */
export function contingencyLeft(state: State, project: Id): number {
  const { contingency, spent } = state.projects[project] ?? { contingency: 0, spent: 0 }
  const approved = decisionsOf(state).filter(({ decision }) => decision.project === project && decision.status === 'approved')
  return contingency - spent - approved.reduce((sum, { decision }) => sum + (decision.amount ?? 0), 0)
}

/** What is left once this decision is approved; the same figure before and after. One that was declined costs nothing. */
export function leftAfter(state: State, decision: Decision): number | undefined {
  if (decision.project === undefined || decision.amount === undefined) return undefined
  return contingencyLeft(state, decision.project) - (decision.status === 'open' ? decision.amount : 0)
}

/** An answer can be taken back until the person who asked has written again. */
export function canWithdraw(state: State, message: Message): boolean {
  const { decision } = message
  if (decision?.decidedAt === undefined || decision.of !== state.me) return false
  return !Object.values(state.messages).some((each) => each.from === message.from && each.at > decision.decidedAt! && (each.thread ?? each.in) === (message.thread ?? message.in))
}
