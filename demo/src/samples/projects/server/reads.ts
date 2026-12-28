// What the server works out, so that no view adds up by itself. Each read runs again after every
// change, on every screen that shows it.
import { parseFilter, Refusal } from '../../../fake/query'
import { fieldsOf, worldOf } from '../../../fake/world'
import { addDays, mondayOf, type Day } from '../days'
import { priorities, teams, type Cycle, type Gate, type Issue, type Phase, type Shown, type ShownEntry, type ShownProject, type Tables, type Team } from '../model'
import { reportCycle, weeksOf, type CycleReport } from '../rules/cycle'
import { daysOf, isOpen } from '../rules/issues'
import { mostRoom, suggest, workload, type Move, type Workload } from '../rules/load'
import { reportFlow, type FlowReport } from '../rules/pace'
import { teamLed } from '../rules/people'
import { conflictsIn, type Conflict } from '../rules/push'
import { requestsFor, type Request } from '../rules/today'
import { issueFields } from './tables'
import { today, type Context } from './change'
import { consequences, type ProposalRead } from './dates'
import { isMet } from './plan'

const { read } = worldOf<Tables, Shown>()

const teamOf = (given: string | undefined): Team | null => teams.find((team) => team === given) ?? null
/** The cycle of that number, or the running one. */
const cycleOf = (context: Context, given: string | undefined): Cycle => (given === undefined ? context.tables.cycles.find((cycle) => cycle.state === 'current') : context.tables.cycles.find((cycle) => cycle.id === given)) ?? context.get('cycles', given)
const report = (context: Context, cycle: Cycle, team: Team | null = null): CycleReport => reportCycle({ cycle, issues: context.tables.issues, people: context.tables.people, today: today(context), team })

/** One issue with its text, its history from the oldest entry on, what it waits for and what it holds up. */
export interface IssueRecord { issue: Issue; entries: ShownEntry[]; waits: Issue[]; holds: Issue[] }
export interface TodayRead {
  requests: Request[]
  /** The person's own open issues of the running cycle, the next one first. */
  work: Issue[]
  /** Open issues of the team they lead that wait for others; for who leads none, their own. */
  blocked: Issue[]
  team: Team | null
  /** The last day of the running cycle; null when none runs. */
  until: Day | null
  /** Everything the pane shows of the entries above, so that walking through them never waits. */
  records: Record<string, IssueRecord>
  dates: Record<string, ProposalRead>
  /** Who of the team has room for a report, and in which cycle: what its form begins with. */
  plan: { cycle: number; assignee: string } | null
}
/** The page of a cycle: its figures, its issues and the cycle that takes what does not fit. */
export interface CyclePage {
  report: CycleReport
  /** What is not done yet: what can wait stands first, by priority. */
  open: Issue[]
  /** Done in it, the last one first. */
  finished: Issue[]
  /** Still open at its end, and moved on from. */
  rolled: Issue[]
  /** The one after it, for the same team: where to its issues move, and from which week on. */
  next: { number: number; scope: number; capacity: number; week: Day } | null
  /** The cycles on both sides that can be looked at. */
  beside: { before: number | null; after: number | null }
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
    const { entries, people, proposals, cycles } = context.tables
    const requests = requestsFor({ person, issues, entries, proposals })
    // What is in review is with somebody else.
    const work = issues.filter((issue) => issue.assignee === person.id && isOpen(issue) && issue.status !== 'review' && cycle !== undefined && issue.cycle === cycle.number).sort((left, right) => urgency(left) - urgency(right) || left.position - right.position)
    const blocked = issues.filter((issue) => issue.blocked && isOpen(issue) && issue.cycle === cycle?.number && (team === null ? issue.assignee === person.id : issue.team === team)).sort((left, right) => urgency(left) - urgency(right))
    const shown = new Set([...requests.flatMap((request) => (request.kind === 'dates' ? [] : [request.issue])), ...work.map(({ id }) => id), ...blocked.map(({ id }) => id)])
    const next = cycles.find((each) => each.state === 'next')
    return {
      requests, work, blocked, team, until: cycle?.end ?? null,
      records: Object.fromEntries([...shown].map((id) => [id, recordOf(context, id)])),
      dates: Object.fromEntries(requests.flatMap((request) => (request.kind === 'dates' ? [[request.proposal, consequences(context, request.proposal)]] : []))),
      plan: next === undefined || team === null ? null : { cycle: next.number, assignee: mostRoom(issues, people, team, weeksOf(next)[0]!) },
    }
  }),
  issue: read((context, { id }: { id: string }): IssueRecord => recordOf(context, id)),
  proposal: read((context, { id }: { id: string }): ProposalRead => consequences(context, id)),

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
  cycle: read((context, { number, team }: { number?: string | undefined; team?: string | undefined }): CycleReport => report(context, cycleOf(context, number), teamOf(team))),
  cyclePage: read((context, { number, team: given }: { number?: string | undefined; team?: string | undefined }): CyclePage => {
    const cycle = cycleOf(context, number)
    const team = teamOf(given)
    const { cycles } = context.tables
    const at = (other: number): Cycle | undefined => cycles.find((each) => each.number === other)
    const all = context.rows('issues').filter((issue) => team === null || issue.team === team)
    const own = all.filter((issue) => issue.cycle === cycle.number)
    const after = at(cycle.number + 1)
    const next = after && report(context, after, team)
    return {
      report: report(context, cycle, team),
      open: own.filter(isOpen).sort((left, right) => priorities.indexOf(right.priority) - priorities.indexOf(left.priority) || left.position - right.position),
      finished: own.filter((issue) => !isOpen(issue)).sort((left, right) => (right.finished ?? '').localeCompare(left.finished ?? '')),
      rolled: all.filter((issue) => issue.rolled === cycle.number),
      next: next === undefined || cycle.state === 'done' ? null : { number: next.number, scope: next.scope, capacity: next.capacity, week: mondayOf(next.start) },
      // Of the cycles before the first issue there is nothing to look at but two sums, which Flow has.
      beside: { before: context.tables.issues.some((issue) => issue.cycle === cycle.number - 1) ? cycle.number - 1 : null, after: after?.number ?? null },
    }
  }),
  /** The weeks from this one to the end of the next cycle. */
  workload: read((context, { team }: { team?: string | undefined }): Workload => workload({ issues: context.rows('issues'), people: context.tables.people, weeks: weeksAhead(context), team: teamOf(team) })),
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
  flow: read((context, { team }: { team?: string | undefined }): FlowReport => reportFlow(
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

function recordOf(context: Context, id: string): IssueRecord {
  const issue = context.shown('issues', id)
  const shown = (ids: readonly string[]): Issue[] => ids.map((each) => context.shown('issues', each))
  return { issue, entries: context.rows('entries').filter((entry) => entry.issue === id), waits: shown(issue.waitsFor), holds: shown(issue.holdsUp) }
}
