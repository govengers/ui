// What a change of dates would do to the plan, for whoever decides it: the phase before and after, how
// much room is left before the next one, and what would move or collide.
import type { Day } from '../days'
import type { Proposal } from '../model'
import { planOf, push, slackOf, withDates, type Conflict, type Dates } from '../rules/push'
import type { Context } from './change'

export interface ProposalRead extends Proposal {
  phaseName: string; projectName: string; byName: string
  before: Dates; after: Dates
  /** Working days until the phase that waits for it, now and then. */
  slack: { before: number; after: number; phase: string; fixed: boolean; start: Day; end: Day } | null
  moved: (Dates & { name: string })[]
  conflicts: (Conflict & { name: string })[]
}

/** What a change of dates would do to the plan as it is now. */
export function consequences(context: Context, id: string): ProposalRead {
  const proposal = context.get('proposals', id)
  const { phases, gates } = context.tables
  const phase = context.get('phases', proposal.phase)
  const change = { id: phase.id, start: proposal.start, end: proposal.end }
  const { moved, conflicts } = push(planOf(context.tables), change)
  const later = withDates(phases, [change, ...moved])
  const slack = slackOf(phases, phase.id)
  const next = slack && context.get('phases', slack.before)
  const name = (of: string): string => (gates.find(({ id }) => id === of) ?? context.get('phases', of)).name
  return {
    ...proposal, phaseName: phase.name, projectName: context.get('projects', phase.project).name, byName: context.get('people', proposal.by).name,
    before: { id: phase.id, start: phase.start, end: phase.end }, after: change,
    slack: slack && next && { before: slack.days, after: slackOf(later, phase.id)?.days ?? 0, phase: next.name, fixed: next.fixed !== undefined, start: next.start, end: next.end },
    moved: moved.map((dates) => ({ ...dates, name: name(dates.id) })), conflicts: conflicts.map((conflict) => ({ ...conflict, name: name(conflict.phase) })),
  }
}
