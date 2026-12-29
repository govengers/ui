// The steps of a run as Lanes takes them: one row for each kind of step, the repeated ones folded under it.
import type { LaneBar, LaneRow, LaneState } from '../../../../../ui/blocks/Lanes/lanes'
import type { Id, Moment, Run, State, Step } from '../model'
import { outputOf } from '../rules/outputs'
import { costOf } from '../rules/tokens'
import { secondsOf, type TraceRow } from '../rules/trace'

export const orders = ['time', 'longest', 'dearest'] as const
export type Order = (typeof orders)[number]
export interface TraceWords { /** Where a run was stopped in the middle of a step. */ stopped: string; took(seconds: number): string; cost(cents: number): string; times(n: number): string; nth(n: number, of: number): string }

const states: Record<Step['state'], LaneState> = { running: 'running', done: 'done', failed: 'failed', stopped: 'skipped' }
/** A step stands in the row of its kind and, unfolded, in one of its own: two bars, two ids. */
export const inKind = (id: Id): Id => `all:${id}`
export const kindOf = (id: Id): Id => `kind:${id}`
/** Back from the id of a bar or a row to its step. */
export const stepOf = (id: Id): Id => id.replace(/^\w+:/, '')

const weight: Record<Order, (row: { at: Moment; seconds: number; cents: number }) => number> = { time: ({ at }) => at, longest: ({ seconds }) => -seconds, dearest: ({ cents }) => -cents }

/** What has not ended is named by what it is doing. */
const nameOf = (step: Step): string => (step.state === 'running' ? step.doing : step.done)

/** `goesOn`: the run is at work. In one that was stopped the last step was interrupted: it neither runs nor is it done. */
export function rowsOf(kinds: readonly TraceRow[], order: Order, now: Moment, goesOn: boolean, words: TraceWords): LaneRow[] {
  const bar = (step: Step, id: Id, label = nameOf(step)): LaneBar => {
    const isCut = step.state === 'running' && !goesOn
    return { id, label, text: '', start: step.at, end: step.at + Math.max(0.2, secondsOf(step, now)) * 1000, state: isCut ? states.stopped : states[step.state], note: isCut ? words.stopped : step.back }
  }
  return [...kinds].sort((left, right) => weight[order](left) - weight[order](right) || left.at - right.at).flatMap((kind): LaneRow[] => {
    const values = { time: words.took(kind.seconds), cost: words.cost(kind.cents) }
    if (kind.steps.length === 1) return [{ id: kind.id, label: nameOf(kind.steps[0]!), values, bars: [bar(kind.steps[0]!, inKind(kind.id))] }]
    const own = kind.steps.map((step, index) => ({ step, nth: index + 1, at: step.at, seconds: secondsOf(step, now), cents: costOf(step) * 100 }))
    return [
      { id: kindOf(kind.id), label: kind.name, note: words.times(kind.steps.length), values, bars: kind.steps.map((step) => bar(step, inKind(step.id))) },
      ...own.sort((left, right) => weight[order](left) - weight[order](right) || left.nth - right.nth).map(({ step, nth, seconds, cents }): LaneRow => {
        const label = words.nth(nth, kind.steps.length)
        return { id: step.id, parent: kindOf(kind.id), label, values: { time: words.took(seconds), cost: words.cost(cents) }, bars: [bar(step, `one:${step.id}`, label)] }
      }),
    ]
  })
}
/** What a search looks through, by step: its name, what it was asked, and all that came back. */
export const textsOf = (state: State, run: Run, steps: readonly Step[]): Map<Id, string> =>
  new Map(steps.map((step) => [step.id, [nameOf(step), step.asked, step.back, ...(outputOf(state, run, step) ?? []).map(({ text }) => text)].join(' ').toLowerCase()]))
export function matching(texts: ReadonlyMap<Id, string>, query: string): Set<Id> {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  return new Set([...texts].filter(([, text]) => words.every((word) => text.includes(word))).map(([id]) => id))
}
