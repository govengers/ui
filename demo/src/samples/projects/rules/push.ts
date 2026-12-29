// The push rule of the timeline: a link means "starts after the end of". A move uses up the slack
// first; when none is left, the phase after it shifts by the least that is needed and keeps its
// working days, and so on along the chain. A gap is never closed by itself. A booked phase, one that has
// begun and a finished one never give way: there the conflict stands. A gate that asks for a phase gives way like one: it is a
// single day, and closes with it, so a phase may end on the day of its gate.
import { addDays, countWorkdays, endAfter, nextWorkday, type Day } from '../days'
import type { Gate, Phase } from '../model'

/** What stands in the plan: a phase as it is stored, or a gate as `asStep` makes one of it. */
export interface Step { id: string; start: Day; end: Day; after: readonly string[]; fixed?: object | undefined; done?: boolean | undefined; /** Its first day is behind us. */ begun?: boolean | undefined; gate?: true | undefined }
export const asStep = ({ id, date, needs, signers }: Pick<Gate, 'id' | 'date' | 'needs' | 'signers'>): Step =>
  ({ id, start: date, end: date, after: needs.flatMap(({ phase }) => phase ?? []), done: signers.every(({ at }) => at !== null), gate: true })
export const planOf = ({ phases, gates }: { phases: readonly Phase[]; gates: readonly Gate[] }, today: Day): Step[] =>
  [...phases.map((phase) => ({ ...phase, begun: stateOf(phase, today) === 'running' })), ...gates.map(asStep)]

export interface Dates { id: string; start: Day; end: Day }
/** `phase`, or the gate of that id, begins before `after` ends, by so many working days. */
export interface Conflict { phase: string; after: string; days: number }
export interface Push { moved: Dates[]; conflicts: Conflict[] }

/** The first day something may begin that waits for one with this end; a gate stands on that very day. */
const beginsAfter = (step: Step, end: Day): Day => (step.gate ? end : nextWorkday(end))

/** Where a plan contradicts itself. */
export function conflictsIn(steps: readonly Step[]): Conflict[] {
  const ends = new Map(steps.map((step) => [step.id, step.end]))
  return steps.flatMap((step) => step.after.flatMap((after) => {
    const end = ends.get(after)
    const first = step.gate ? addDays(step.start, 1) : step.start
    return end === undefined || end < first ? [] : [{ phase: step.id, after, days: countWorkdays(first, end) }]
  }))
}

/**
 * Whatever begins before the end of what it waits for goes later by the least that is needed, and so on along the chain;
 * `counts` says which of the ones before it matter. It changes `plan`, and answers what gave way.
 */
function giveWay(plan: ReadonlyMap<string, Step>, counts: (before: string, step: Step, moved: ReadonlySet<string>) => boolean): Set<string> {
  const moved = new Set<string>()
  // A chain is as long as there are steps; a plan with a circle ends here instead of never.
  for (let round = 0, again = true; again && round < plan.size; round++) {
    again = false
    for (const step of plan.values()) {
      if (step.fixed || step.done || step.begun) continue
      const last = lastOf(step.after.flatMap((id) => (counts(id, step, moved) ? plan.get(id)?.end ?? [] : [])))
      if (last === undefined || beginsAfter(step, last) <= step.start) continue
      const length = countWorkdays(step.start, step.end)
      step.start = beginsAfter(step, last)
      step.end = endAfter(step.start, length)
      moved.add(step.id)
      again = true
    }
  }
  return moved
}

/**
 * What follows from new dates for one phase, for what waits for it and for what waits for that; a conflict somebody left
 * elsewhere stays as it was left. `alone` moves nothing else and shows the conflict, `only` lets just this one give way at first.
 */
export function push(steps: readonly Step[], change: Dates, { alone = false, only }: { alone?: boolean | undefined; only?: string | undefined } = {}): Push {
  const plan = new Map(steps.map((step) => [step.id, { ...step }]))
  Object.assign(plan.get(change.id) ?? {}, { start: change.start, end: change.end })
  const moved = alone ? new Set() : giveWay(plan, (before, step, pushed) => step.id !== change.id && (before === change.id ? only === undefined || only === step.id : pushed.has(before)))
  const after = [...plan.values()]
  return {
    moved: after.filter(({ id }) => moved.has(id)).map(({ id, start, end }) => ({ id, start, end })),
    conflicts: conflictsIn(after),
  }
}
const lastOf = (days: readonly Day[]): Day | undefined => [...days].sort().at(-1)
/** The plan with other dates in it, to ask it something before anybody saves them. */
export const withDates = <Kind extends Step>(steps: readonly Kind[], dates: readonly Dates[]): Kind[] => steps.map((step) => ({ ...step, ...dates.find(({ id }) => id === step.id) }))

/** How much the plan has to spare before the next phase that is booked with somebody outside. */
export interface Margin { phase: string; start: Day; /** Working days; below 0 so many are missing. */ days: number; /** What ends last before it. */ last: string[]; until: Day | null }
/** Counted as if everything waited for what it waits for: a phase that was left where it cannot begin yet promises no days. */
export function marginOf(given: readonly Step[]): Margin | null {
  const steps = given.map((step) => ({ ...step }))
  giveWay(new Map(steps.map((step) => [step.id, step])), () => true)
  const booked = steps.filter((step) => step.fixed && !step.done).sort((left, right) => left.start.localeCompare(right.start))[0]
  return booked === undefined ? null : roomBefore(steps, booked)
}
/** The same before any phase: what all it waits for leaves together, however much room one of them has alone. */
export function roomBefore(steps: readonly Step[], phase: Step): Margin {
  const before = steps.filter((step) => phase.after.includes(step.id))
  const until = lastOf(before.map(({ end }) => end)) ?? null
  const days = until === null ? 0 : until < phase.start ? countWorkdays(addDays(until, 1), addDays(phase.start, -1)) : -countWorkdays(phase.start, until)
  return { phase: phase.id, start: phase.start, days, until, last: before.filter(({ end }) => end === until).map(({ id }) => id) }
}

/** A step and everything that has to be done before it, itself or through others. */
export function chainOf(steps: readonly Step[], id: string): Set<string> {
  const found = new Set<string>()
  const add = (each: string): void => {
    if (found.has(each)) return
    found.add(each)
    for (const before of steps.find((step) => step.id === each)?.after ?? []) add(before)
  }
  add(id)
  return found
}

/** What a phase is on a day. Nothing begins or ends by itself: who leads it says when it is done. */
export function stateOf(step: Pick<Step, 'start' | 'fixed' | 'done'>, today: Day): 'done' | 'running' | 'booked' | 'planned' {
  return step.done ? 'done' : step.start <= today ? 'running' : step.fixed ? 'booked' : 'planned'
}

/** Working days between the end of a phase and the first one that waits for it; null when none does. */
export function slackOf(phases: readonly Step[], id: string): { days: number; before: string } | null {
  const end = phases.find((phase) => phase.id === id)?.end
  if (end === undefined) return null
  const [next] = phases.filter((phase) => phase.after.includes(id)).sort((left, right) => left.start.localeCompare(right.start))
  return next === undefined ? null : { days: countWorkdays(addDays(end, 1), addDays(next.start, -1)), before: next.id }
}

/** Does this phase come after the other one, itself or through others? Then the other must not come after it. */
export function comesAfter(phases: readonly Step[], id: string, other: string): boolean {
  const before = phases.find((phase) => phase.id === id)?.after ?? []
  return before.some((each) => each === other || comesAfter(phases, each, other))
}
