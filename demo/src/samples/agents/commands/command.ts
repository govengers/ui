// What a person can do. A command is a pure function of the state, its input and the moment; it gives the
// state after it, or says why not. perform() adds the way back, the same way for every command.
import type { Entry, Moment, State } from '../model'
import { duringRest } from '../play/plan'
import { log as write, you } from '../rules/runs'
import { wayBack, type WayBack } from '../rules/tables'

/** A message of messages.ts below `agents.`, with what it names; a moment is `at`, and act.ts writes it in the reader's language. */
export interface Said { key: string; params?: Record<string, string | number> }
export interface Refusal extends Said {
  /** The element that settles it, for the focus: an id or the `name` of a field. */
  at?: string
}
export interface Refused { refused: Refusal }
export type Outcome = { state: State; said?: Said } | Refused
export type Command<Input> = (state: State, input: Input, at: Moment) => Outcome

export const refuse = (key: string, params?: Said['params'], at?: string): Refused => ({ refused: { key: `agents.refused.${key}`, ...(params ? { params } : {}), ...(at === undefined ? {} : { at }) } })
export const done = (state: State, key?: string, params?: Said['params']): Outcome => ({ state, ...(key === undefined ? {} : { said: { key: `agents.said.${key}`, ...(params ? { params } : {}) } }) })
/** The line every command writes into the history of its run or agent, in the name of whoever sits here. */
export const log = (state: State, at: Moment, text: string, of: Partial<Pick<Entry, 'agent' | 'run'>>): State => write(state, { at, by: you(state), agent: null, run: null, ...of, text })

export type Performed = { state: State; said: Said | undefined; undo: WayBack } | Refused
export function perform<Input>(command: Command<Input>, state: State, input: Input, at: Moment): Performed {
  const outcome = command(state, input, at)
  if ('refused' in outcome) return outcome
  const after = duringRest(state, outcome.state, at)
  return { state: after, said: outcome.said, undo: wayBack(state, after) }
}
