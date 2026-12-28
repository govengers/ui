// The push rule of the timeline: a link means "starts after the end of". A move uses up the slack
// first; when none is left, the phase after it shifts by the least that is needed and keeps its
// working days, and so on along the chain. A gap is never closed by itself. A booked or a finished
// phase never moves: there the conflict stands.
import { addDays, countWorkdays, endAfter, nextWorkday, type Day } from '../days'
import type { Phase } from '../model'

export interface Dates { id: string; start: Day; end: Day }
/** `phase` begins before `after` ends; `days` is how many working days too late it is. */
export interface Conflict { phase: string; after: string; days: number }
export interface Push { moved: Dates[]; conflicts: Conflict[] }

/** Where a plan contradicts itself. */
export function conflictsIn(phases: readonly Phase[]): Conflict[] {
  const ends = new Map(phases.map((phase) => [phase.id, phase.end]))
  return phases.flatMap((phase) => phase.after.flatMap((after) => {
    const end = ends.get(after)
    return end === undefined || end < phase.start ? [] : [{ phase: phase.id, after, days: countWorkdays(phase.start, end) }]
  }))
}

/** What follows from new dates for one phase; `alone` moves nothing else and shows the conflict. */
export function push(phases: readonly Phase[], change: Dates, alone = false): Push {
  const plan = new Map(phases.map((phase) => [phase.id, { ...phase }]))
  Object.assign(plan.get(change.id) ?? {}, { start: change.start, end: change.end })
  // A chain is as long as there are phases; a plan with a circle ends here instead of never.
  for (let round = 0, again = !alone; again && round < phases.length; round++) {
    again = false
    for (const phase of plan.values()) {
      if (phase.fixed || phase.done || phase.id === change.id) continue
      const last = phase.after.map((id) => plan.get(id)?.end ?? '').reduce((latest, end) => (end > latest ? end : latest), '')
      if (last < phase.start) continue
      const length = countWorkdays(phase.start, phase.end)
      phase.start = nextWorkday(last)
      phase.end = endAfter(phase.start, length)
      again = true
    }
  }
  const after = [...plan.values()]
  return {
    moved: after.filter((phase) => phase.id !== change.id && phase.start !== phases.find(({ id }) => id === phase.id)?.start).map(({ id, start, end }) => ({ id, start, end })),
    conflicts: conflictsIn(after),
  }
}

/** Working days between the end of a phase and the first one that waits for it; null when none does. */
export function slackOf(phases: readonly Phase[], id: string): { days: number; before: string } | null {
  const end = phases.find((phase) => phase.id === id)?.end
  if (end === undefined) return null
  const [next] = phases.filter((phase) => phase.after.includes(id)).sort((left, right) => left.start.localeCompare(right.start))
  return next === undefined ? null : { days: countWorkdays(addDays(end, 1), addDays(next.start, -1)), before: next.id }
}

/** Does this phase come after the other one, itself or through others? Then the other must not come after it. */
export function comesAfter(phases: readonly Phase[], id: string, other: string): boolean {
  const before = phases.find((phase) => phase.id === id)?.after ?? []
  return before.some((each) => each === other || comesAfter(phases, each, other))
}
