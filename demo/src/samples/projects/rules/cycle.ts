// How a cycle runs: what it holds on each day, what is done, and where the pace leads. The forecast
// takes the full working days gone and nothing else: done so far / days gone x days in all.
import { addDays, mondayOf, workdaysBetween, type Day } from '../days'
import type { Cycle, IssueRow, Person, Team } from '../model'
import { daysOf, isOpen } from './issues'
import { daysIn, makers } from './people'

export interface CycleDay {
  day: Day
  /** Days of work in the cycle at the end of this day. */
  scope: number
  /** Null for the days ahead. */
  done: number | null
  /** What would be done at an even pace. */
  even: number
  /** Where the pace so far leads: from the end of the last full day, where the line of what is done stands, to the last day. */
  forecast: number | null
}
/** An issue that joined or left while the cycle ran; `days` is negative for one that left. One that did both has two. */
export interface ScopeChange { issue: string; title: string; at: Day; days: number }
/** `left` are the days that were still open at the end of a closed cycle and moved on. */
export interface TeamShare { team: Team | null; issues: number; days: number; done: number; left: number }

/** What is done by the end of each working day at the pace of the full days gone, and never more than is planned. The last one is
 *  the forecast: whole days, and the whole plan only when it is really reached. */
function paceOf({ done, gone, scope, days }: { done: number; gone: number; scope: number; days: number }): number[] {
  return Array.from({ length: days }, (_, index) => {
    const sofar = (done / gone) * (index + 1)
    if (sofar >= scope - 1e-9) return scope
    return index === days - 1 ? Math.min(Math.round(sofar), scope - 0.5) : Math.round(sofar * 10) / 10
  })
}
/** The working day on which so many days are done; null when the cycle is over before. */
function reachedOn(scope: number, done: number, days: readonly Day[], today: Day): Day | null {
  const gone = days.filter((day) => day < today).length
  if (done >= scope && scope > 0) return today <= days.at(-1)! ? today : days.at(-1)!
  if (gone === 0 || done === 0) return null
  return days[Math.max(gone, Math.ceil((scope * gone) / done - 1e-9)) - 1] ?? null
}

export interface CycleReport {
  number: number
  state: Cycle['state']
  start: Day
  end: Day
  team: Team | null
  /** Issues and working days in it now. */
  issues: number
  scope: number
  done: number
  /** What it began with. */
  planned: number
  /** Working days the people have. */
  capacity: number
  /** Working days until its end, today included. */
  daysLeft: number
  /** What will be done at the end; null before a full working day is over. */
  forecast: number | null
  /** The day everything is done at this pace; null when it will not be. */
  doneBy: Day | null
  /** What an even pace would have done by the end of yesterday. */
  even: number
  days: CycleDay[]
  changes: ScopeChange[]
  /** All teams first, then each one. */
  teams: TeamShare[]
}

/** The weeks of a cycle, by their Mondays. */
export function weeksOf(cycle: Pick<Cycle, 'start' | 'end'>): Day[] {
  const weeks: Day[] = []
  for (let week = mondayOf(cycle.start); week <= cycle.end; week = addDays(week, 7)) weeks.push(week)
  return weeks
}
export const capacityOf = (weeks: readonly Day[], people: readonly Person[], team: Team | null = null): number =>
  makers(people).filter((person) => team === null || person.team === team).reduce((sum, person) => sum + weeks.reduce((days, week) => days + daysIn(person, week), 0), 0)

/** Was it still open at the end of that cycle, and moved on? */
export const isRolled = (issue: Pick<IssueRow, 'rolled'>, cycle: number): boolean => issue.rolled.some((stay) => stay.cycle === cycle)
/** From when to when an issue was part of a cycle; `added` null: from its beginning, `at` null: to its end, or still. */
const staysIn = (issue: IssueRow, cycle: number): { added: Day | null; at: Day | null }[] => [
  ...issue.left.filter((stay) => stay.cycle === cycle),
  ...issue.rolled.filter((stay) => stay.cycle === cycle).map(({ added }) => ({ added, at: null })),
  ...(issue.cycle === cycle ? [{ added: issue.added, at: null }] : []),
]
const heldOn = (issue: IssueRow, cycle: number, day: Day): boolean => staysIn(issue, cycle).some(({ added, at }) => (added === null || added <= day) && (at === null || at > day))
/** What it changed in the plan of the cycle, day by day: together with what the cycle began with they are what it holds. */
function changesOf(issue: IssueRow, cycle: number): ScopeChange[] {
  const days = new Map<Day, number>()
  const count = (day: Day | null, by: number): void => { if (day !== null) days.set(day, (days.get(day) ?? 0) + by) }
  for (const { added, at } of staysIn(issue, cycle)) { count(added, 1); count(at, -1) }
  return [...days].filter(([, by]) => by !== 0).map(([at, by]) => ({ issue: issue.id, title: issue.title, at, days: by * (issue.estimate ?? 0) }))
}

export function reportCycle({ cycle, issues, people, today, team = null }: { cycle: Cycle; issues: readonly IssueRow[]; people: readonly Person[]; today: Day; team?: Team | null }): CycleReport {
  const { number, state, start, end } = cycle
  const all = issues.filter((issue) => team === null || issue.team === team)
  const now = all.filter((issue) => issue.cycle === number)
  const finished = now.filter((issue) => issue.status === 'done')
  const workdays = workdaysBetween(start, end)
  const gone = workdays.filter((day) => day < today).length
  const scopeOn = (day: Day): number => daysOf(all.filter((issue) => heldOn(issue, number, day)))
  const doneOn = (day: Day): number => daysOf(finished.filter((issue) => issue.finished !== null && issue.finished <= day))
  // Closed cycles say what was written down when they were closed.
  const scope = (team === null ? cycle.planned : undefined) ?? (state === 'done' ? scopeOn(end) : daysOf(now))
  const done = (team === null ? cycle.done : undefined) ?? daysOf(finished)

  const pace = state === 'current' && gone > 0 ? paceOf({ done, gone, scope, days: workdays.length }) : null
  const forecast = state === 'done' ? done : pace?.at(-1) ?? null
  const doneBy = reachedOn(scope, done, workdays, today)
  const days = workdays.map((day, index): CycleDay => ({
    day, scope: scopeOn(day),
    done: state === 'next' || day > today ? null : doneOn(day),
    even: Math.round((scopeOn(day) * (index + 1)) / workdays.length * 10) / 10,
    forecast: pace === null || index < gone - 1 ? null : index === gone - 1 ? doneOn(day) : pace[index]!,
  }))
  const share = (only: Team | null): TeamShare => {
    const mine = issues.filter((issue) => issue.cycle === number && (only === null || issue.team === only))
    return { team: only, issues: mine.length, days: daysOf(mine), done: daysOf(mine.filter((issue) => !isOpen(issue))), left: daysOf(issues.filter((issue) => isRolled(issue, number) && (only === null || issue.team === only))) }
  }
  return {
    number, state, start, end, team, issues: now.length, scope, done, capacity: capacityOf(weeksOf(cycle), people, team), forecast, doneBy, days,
    planned: days[0] === undefined ? scope : daysOf(all.filter((issue) => staysIn(issue, number).some(({ added }) => added === null))),
    daysLeft: workdays.length - gone,
    even: Math.round((scope * gone) / Math.max(1, workdays.length)),
    changes: all.flatMap((issue) => changesOf(issue, number)).sort((left, right) => left.at.localeCompare(right.at)),
    teams: [share(null), share('FW'), share('HW'), share('APP')],
  }
}

/** The same cycle once issues of so many days have left it today: the scope comes down from now on, what is done stays. */
export function without(report: CycleReport, days: number, today: Day): CycleReport {
  if (days === 0) return report
  const scope = report.scope - days
  const { done } = report
  const gone = report.days.filter(({ day }) => day < today).length
  const pace = report.forecast === null ? null : paceOf({ done, gone, scope, days: report.days.length })
  return {
    ...report, scope, even: Math.round((scope * gone) / Math.max(1, report.days.length)), forecast: pace?.at(-1) ?? null, doneBy: reachedOn(scope, done, report.days.map(({ day }) => day), today),
    days: report.days.map((each, index) => (each.day < today ? each : { ...each, scope: each.scope - days, forecast: pace?.[index] ?? null })),
  }
}

/** What the page of a cycle says first, by where the cycle stands. */
export type Headline = 'empty' | 'noneOfTeam' | 'sums' | 'closed' | 'ahead' | 'allDone' | 'starts' | 'onPlan' | 'behind'
export function headlineOf({ state, start, issues, scope, done, forecast, doneBy, team, teams }: CycleReport, today: Day): Headline {
  if (issues === 0 && team !== null && teams[0]!.issues > 0) return 'noneOfTeam'
  // Of the cycles before the first issue only the sums were taken over.
  if (state === 'done') return issues === 0 ? 'sums' : 'closed'
  if (issues === 0) return 'empty'
  if (today < start) return 'ahead'
  if (done >= scope) return 'allDone'
  return forecast === null ? 'starts' : doneBy === null ? 'behind' : 'onPlan'
}
