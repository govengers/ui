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
  /** From today to the last day, along the pace so far; null before today. */
  forecast: number | null
}
/** An issue that joined or left while the cycle ran; `days` is negative for one that left. */
export interface ScopeChange { issue: string; title: string; at: Day; days: number }
export interface TeamShare { team: Team | null; issues: number; days: number; done: number }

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

/** Was the issue part of the cycle at the end of that day? One that rolled on from it was, to the end. */
function heldOn(issue: IssueRow, cycle: number, day: Day): boolean {
  if (issue.rolled === cycle) return true
  if (issue.cycle === cycle && (issue.added === null || issue.added <= day)) return true
  return issue.left.some((stay) => stay.cycle === cycle && stay.at > day && (stay.added === null || stay.added <= day))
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

  const pace = gone === 0 ? 0 : done / gone
  const forecast = state === 'done' ? done : gone === 0 ? null : Math.min(scope, Math.round(pace * workdays.length))
  const needed = pace > 0 ? Math.max(gone, Math.ceil(scope / pace - 1e-9)) : Infinity
  const doneBy = done >= scope && scope > 0 ? (today <= end ? today : end) : workdays[needed - 1] ?? null
  const ahead = workdays.filter((day) => day >= today)
  const days = workdays.map((day): CycleDay => {
    const step = ahead.indexOf(day)
    return {
      day, scope: scopeOn(day),
      done: state === 'next' || day > today ? null : doneOn(day),
      even: Math.round((scopeOn(day) * (workdays.indexOf(day) + 1)) / workdays.length * 10) / 10,
      forecast: forecast === null || state !== 'current' || step < 0 ? null : ahead.length === 1 ? forecast : Math.round((done + ((forecast - done) * step) / (ahead.length - 1)) * 10) / 10,
    }
  })
  const joined = now.filter((issue) => issue.added !== null).map((issue): ScopeChange => ({ issue: issue.id, title: issue.title, at: issue.added!, days: issue.estimate ?? 0 }))
  const gave = all.flatMap((issue) => issue.left.filter((stay) => stay.cycle === number && issue.cycle !== number).slice(-1).map((stay): ScopeChange => ({ issue: issue.id, title: issue.title, at: stay.at, days: -(issue.estimate ?? 0) })))
  const share = (only: Team | null): TeamShare => {
    const mine = issues.filter((issue) => issue.cycle === number && (only === null || issue.team === only))
    return { team: only, issues: mine.length, days: daysOf(mine), done: daysOf(mine.filter((issue) => !isOpen(issue))) }
  }
  return {
    number, state, start, end, team, issues: now.length, scope, done, capacity: capacityOf(weeksOf(cycle), people, team), forecast, doneBy, days,
    planned: days[0] === undefined ? scope : daysOf(all.filter((issue) => issue.rolled === number || (issue.cycle === number && issue.added === null) || issue.left.some((stay) => stay.cycle === number && stay.added === null))),
    daysLeft: workdays.length - gone,
    even: Math.round((scope * gone) / Math.max(1, workdays.length)),
    changes: [...joined, ...gave].sort((left, right) => left.at.localeCompare(right.at)),
    teams: [share(null), share('FW'), share('HW'), share('APP')],
  }
}
