// What the server works out, so that no view adds up by itself. Each read runs again after every
// change, on every screen that shows it.
import { parseFilter, Refusal } from '../../../fake/query'
import { fieldsOf, worldOf } from '../../../fake/world'
import { addDays, mondayOf, type Day } from '../days'
import { teams, type Cycle, type Gate, type Issue, type Phase, type Proposal, type Shown, type ShownProject, type Tables, type Team } from '../model'
import { reportCycle, weeksOf, type CycleReport } from '../rules/cycle'
import { daysOf, isOpen } from '../rules/issues'
import { suggest, workload, type Move, type Workload } from '../rules/load'
import { reportFlow, type FlowReport } from '../rules/pace'
import { teamLed } from '../rules/people'
import { conflictsIn, push, slackOf, type Conflict, type Dates } from '../rules/push'
import { requestsFor, type Request } from '../rules/today'
import { issueFields } from './tables'
import { today, type Context } from './change'
import { isMet } from './plan'

const { read } = worldOf<Tables, Shown>()

const teamOf = (given: string | undefined): Team | null => teams.find((team) => team === given) ?? null
/** The cycle of that number, or the running one. */
const cycleOf = (context: Context, given: string | undefined): Cycle => (given === undefined ? context.tables.cycles.find((cycle) => cycle.state === 'current') : context.tables.cycles.find((cycle) => cycle.id === given)) ?? context.get('cycles', given)
const report = (context: Context, cycle: Cycle, team: Team | null = null): CycleReport => reportCycle({ cycle, issues: context.tables.issues, people: context.tables.people, today: today(context), team })

export interface TodayRead {
  requests: Request[]
  /** The person's own open issues of the running cycle, the next one first. */
  work: Issue[]
  /** Open issues of the team they lead that wait for others; for who leads none, their own. */
  blocked: Issue[]
  team: Team | null
  /** The last day of the running cycle; null when none runs. */
  until: Day | null
}
/** What a change of dates would do, for whoever decides it. */
export interface ProposalRead extends Proposal {
  phaseName: string; projectName: string; byName: string
  before: Dates; after: Dates
  /** Working days until the phase that waits for it, now and then. */
  slack: { before: number; after: number; phase: string; fixed: boolean; start: Day } | null
  moved: (Dates & { name: string })[]
  conflicts: (Conflict & { name: string })[]
}
export type IssueTab = 'current' | 'next' | 'backlog' | 'triage' | 'open'
export interface IssueCounts { current: number; next: number; backlog: number; triage: number; open: number; /** The numbers of the running cycle and the one after. */ cycles: { current: number | null; next: number | null } }
export interface IssueGroup { key: string | null; count: number; days: number }
export interface PlanRead { projects: (ShownProject & { phases: Phase[]; gates: (Omit<Gate, 'needs'> & { needs: (Gate['needs'][number] & { met: boolean })[]; ready: boolean })[] })[]; conflicts: Conflict[] }

/** Begun first, then what may be started, by priority; what waits for others or for a review comes last. */
const urgency = (issue: Issue): number => (issue.blocked ? 40 : issue.status === 'review' ? 30 : issue.status === 'doing' ? 0 : 10) + ['urgent', 'high', 'medium', 'low', 'none'].indexOf(issue.priority)

export const reads = {
  me: read((context) => context.get('people', context.user)),
  notificationCount: read((context) => ({ unread: context.tables.notifications.filter((notice) => notice.readAt === null).length })),

  today: read((context): TodayRead => {
    const person = context.get('people', context.user)
    const issues = context.rows('issues')
    const cycle = context.tables.cycles.find((each) => each.state === 'current')
    const team = teamLed(person.id) ?? null
    const { entries, proposals, phases, projects } = context.tables
    return {
      requests: requestsFor({ person, issues, entries, proposals, titleOf: ({ phase }) => projects.find((project) => project.id === phases.find((each) => each.id === phase)?.project)?.name ?? '' }),
      work: issues.filter((issue) => issue.assignee === person.id && isOpen(issue) && cycle !== undefined && issue.cycle === cycle.number).sort((left, right) => urgency(left) - urgency(right) || left.position - right.position),
      blocked: issues.filter((issue) => issue.blocked && isOpen(issue) && issue.cycle === cycle?.number && (team === null ? issue.assignee === person.id : issue.team === team)).sort((left, right) => urgency(left) - urgency(right)),
      team, until: cycle?.end ?? null,
    }
  }),
  proposal: read((context, { id }: { id: string }): ProposalRead => {
    const proposal = context.get('proposals', id)
    const { phases } = context.tables
    const phase = context.get('phases', proposal.phase)
    const change = { id: phase.id, start: proposal.start, end: proposal.end }
    const { moved, conflicts } = push(phases, change)
    const later = phases.map((each) => ({ ...each, ...[change, ...moved].find((dates) => dates.id === each.id) }))
    const slack = slackOf(phases, phase.id)
    const next = slack && context.get('phases', slack.before)
    const name = (of: string): string => context.get('phases', of).name
    return {
      ...proposal, phaseName: phase.name, projectName: context.get('projects', phase.project).name, byName: context.get('people', proposal.by).name,
      before: { id: phase.id, start: phase.start, end: phase.end }, after: change,
      slack: slack && next && { before: slack.days, after: slackOf(later, phase.id)?.days ?? 0, phase: next.name, fixed: next.fixed !== undefined, start: next.start },
      moved: moved.map((dates) => ({ ...dates, name: name(dates.id) })), conflicts: conflicts.map((conflict) => ({ ...conflict, name: name(conflict.phase) })),
    }
  }),

  /** The numbers in the tabs of Issues. */
  issueCounts: read((context): IssueCounts => {
    const { issues, cycles } = context.tables
    const numberOf = (state: Cycle['state']): number | null => cycles.find((cycle) => cycle.state === state)?.number ?? null
    const current = numberOf('current')
    const next = numberOf('next')
    const count = (fits: (issue: (typeof issues)[number]) => boolean): number => issues.filter(fits).length
    return {
      current: count((issue) => current !== null && issue.cycle === current), next: count((issue) => next !== null && issue.cycle === next),
      backlog: count((issue) => issue.status === 'backlog'), triage: count((issue) => issue.status === 'triage'), open: count(isOpen), cycles: { current, next },
    }
  }),
  /** Count and days per value of a field, under a filter of `live.issues` written as JSON. */
  issueGroups: read((context, { by, filter }: { by: string; filter?: string }): IssueGroup[] => {
    if (!['status', 'assignee', 'project', 'cycle', 'priority', 'team'].includes(by)) throw new Refusal('invalid_request', { by: 'is not a field to group by' })
    const fits = parseFilter(fieldsOf(issueFields), filter === undefined ? undefined : JSON.parse(filter), context.clock.now())
    const groups = new Map<string | null, Issue[]>()
    for (const issue of context.rows('issues').filter(fits)) {
      const value = issue[by as 'status']
      const key = value === null ? null : String(value)
      groups.set(key, [...(groups.get(key) ?? []), issue])
    }
    return [...groups].map(([key, issues]) => ({ key, count: issues.length, days: daysOf(issues) }))
  }),

  /** One cycle, the running one without a number; `team` for the figures of one team. */
  cycle: read((context, { number, team }: { number?: string; team?: string }): CycleReport => report(context, cycleOf(context, number), teamOf(team))),
  /** The weeks from this one to the end of the next cycle. */
  workload: read((context, { team }: { team?: string }): Workload => workload({ issues: context.rows('issues'), people: context.tables.people, weeks: weeksAhead(context), team: teamOf(team) })),
  /** Moves after which nobody has more than fits; nothing is changed yet. */
  suggestion: read((context): Move[] => suggest(context.rows('issues'), context.tables.people, weeksAhead(context).map(({ week }) => week))),
  plan: read((context): PlanRead => {
    const { phases, gates } = context.tables
    return {
      projects: context.rows('projects').map((project) => ({
        ...project, phases: phases.filter((phase) => phase.project === project.id),
        gates: gates.filter((gate) => gate.project === project.id).map((gate) => {
          const needs = gate.needs.map((need) => ({ ...need, met: isMet(context, need) }))
          return { ...gate, needs, ready: needs.every(({ met }) => met) }
        }),
      })),
      conflicts: conflictsIn(phases),
    }
  }),
  flow: read((context, { team }: { team?: string }): FlowReport => reportFlow(
    context.rows('issues'), context.tables.cycles,
    (number) => report(context, context.get('cycles', String(number))), teamOf(team),
  )),
}

function weeksAhead(context: Context): { week: Day; cycle: number | null }[] {
  const { cycles } = context.tables
  const last = cycles.filter((cycle) => cycle.state !== 'done').map((cycle) => cycle.end).sort().at(-1)
  const weeks: { week: Day; cycle: number | null }[] = []
  for (let week = mondayOf(today(context)); last !== undefined && week <= last; week = addDays(week, 7)) weeks.push({ week, cycle: cycles.find((cycle) => weeksOf(cycle).includes(week))?.number ?? null })
  return weeks
}
