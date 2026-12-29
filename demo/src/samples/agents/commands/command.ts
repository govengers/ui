// What a person can do. A command is a pure function of the state, its input and the moment; it gives the
// state after it, or says why not. perform() adds the way back, the same way for every command.
import type { Entry, Id, Moment, State } from '../model'
import { goOnAfter } from '../play/advance'
import { duringRest } from '../play/plan'
import { log as write, you } from '../rules/runs'
import { wayBack } from '../rules/tables'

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

/** Takes the command back in a later state, at that moment. undefined: something it changed has gone on since, or the moment it would bring back has passed, so it is too late. */
export type TakeBack = (later: State, now?: Moment) => State | undefined
/** A planned run that had been left out would begin in the past. */
const missed = (later: State, before: State, now: Moment): boolean => before.cues.some((cue) => cue.kind === 'planned' && cue.at <= now && !later.cues.includes(cue))
/** A version that has gone live and that a run works by meanwhile stays: without it the run would do the rest by other rights. */
const isInUse = (later: State, before: State): boolean => later.versions.length > before.versions.length && later.versions.some((version) => !before.versions.includes(version) && before.runs.some((run) => run.agent === version.agent && run.version === version.number))
/** What was made and is taken back keeps its number: an address somebody has copied never leads to something else. */
function keepNumbers(later: State, before: State): State {
  const numbered = ({ runs, requests, threads, docs, tests }: State): { id: Id }[] => [...runs, ...requests, ...threads, ...docs, ...tests]
  const here = new Set(numbered(before).map(({ id }) => id))
  const gone = numbered(later).filter(({ id }) => !here.has(id)).map(({ id }) => ({ id }))
  return gone.length === 0 ? before : { ...before, gone: [...before.gone, ...gone] }
}
export type Performed = { state: State; said: Said | undefined; undo: TakeBack } | Refused
export function perform<Input>(command: Command<Input>, state: State, input: Input, at: Moment): Performed {
  const outcome = command(state, input, at)
  if ('refused' in outcome) return outcome
  const after = duringRest(state, outcome.state, at)
  const back = wayBack(state, after)
  return {
    state: after, said: outcome.said,
    undo(later, now = at) {
      const before = back(later)
      return before === undefined || missed(later, before, now) || isInUse(later, before) ? undefined : goOnAfter(later, keepNumbers(later, before), now - at)
    },
  }
}
