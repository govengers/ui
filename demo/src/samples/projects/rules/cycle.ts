// How a cycle runs: what it holds on each day, what is done, and where the pace leads. The pace is that of
// the full working days gone: done by the end of yesterday / days gone. What is done today is part of what the day is
// expected to bring, until it is more than that: else a forecast would rise with every issue and fall back overnight.
import { addDays, mondayOf, workdaysBetween, type Day } from '../days'
import type { Cycle, IssueRow, Person, Team } from '../model'
import { daysOf, isOpen, stuckIn, waitsFor } from './issues'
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
/** `left` are the days that were still open at the end of a closed cycle and moved on; `back` those of them that went to the backlog. */
export interface TeamShare { team: Team | null; issues: number; days: number; done: number; left: number; back: number }

/** What is done by the end of each working day at the pace of the full days gone, and never more than can be done: what is planned
 *  without what waits for something outside the cycle. `before`: by the end of yesterday, `done`: by now. */
function courseOf({ before, done, gone, most, days }: { before: number; done: number; gone: number; most: number; days: number }): number[] {
  const pace = before / gone
  const today = Math.max(done, before + pace)
  return Array.from({ length: days }, (_, index) => {
    const sofar = index < gone ? pace * (index + 1) : today + pace * (index - gone)
    return sofar >= most - 1e-9 ? most : sofar
  })
}
/** The same as it is drawn and said. The last one is the forecast: whole days, and all of it only when it is really reached. */
const roundedOf = (course: readonly number[], most: number): number[] =>
  course.map((sofar, index) => (sofar >= most ? most : index === course.length - 1 ? Math.min(Math.round(sofar), most - 0.5) : Math.round(sofar * 10) / 10))
/** The working day on which everything is done; null when the cycle is over before. */
function reachedOn({ scope, done, days, today, course }: { scope: number; done: number; days: readonly Day[]; today: Day; course: readonly number[] | null }): Day | null {
  if (done >= scope && scope > 0) return today <= days.at(-1)! ? today : days.at(-1)!
  return course === null || scope === 0 ? null : days[course.findIndex((sofar) => sofar >= scope)] ?? null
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

/** The days it had when that cycle ended and it moved on; undefined when it did not. */
export const rolledDays = (issue: Pick<IssueRow, 'rolled'>, cycle: number): number | undefined => issue.rolled.find((stay) => stay.cycle === cycle)?.days
/** From when to when an issue was part of a cycle, and with how many days; `added` null: from its beginning, `at` null: to its end, or still. */
const staysIn = (issue: IssueRow, cycle: number): { added: Day | null; at: Day | null; days: number }[] => [
  ...issue.left.filter((stay) => stay.cycle === cycle).map(({ added, at, days }) => ({ added, at, days })),
  ...issue.rolled.filter((stay) => stay.cycle === cycle).map(({ added, days }) => ({ added, at: null, days })),
  ...(issue.cycle === cycle ? [{ added: issue.added, at: null, days: issue.estimate ?? 0 }] : []),
]
const heldOn = (issue: IssueRow, cycle: number, day: Day): number => staysIn(issue, cycle).find(({ added, at }) => (added === null || added <= day) && (at === null || at > day))?.days ?? 0
/** What it changed in the plan of the cycle, day by day: together with what the cycle began with they are what it holds. */
function changesOf(issue: IssueRow, cycle: number): ScopeChange[] {
  const found = new Map<Day, { times: number; days: number }>()
  const count = (day: Day | null, times: 1 | -1, days: number): void => {
    const { times: before, days: sum } = found.get(day ?? '') ?? { times: 0, days: 0 }
    if (day !== null) found.set(day, { times: before + times, days: sum + times * days })
  }
  for (const { added, at, days } of staysIn(issue, cycle)) { count(added, 1, days); count(at, -1, days) }
  return [...found].filter(([, { times }]) => times !== 0).map(([at, { days }]) => ({ issue: issue.id, title: issue.title, at, days }))
}

export function reportCycle({ cycle, issues, people, today, team = null }: { cycle: Cycle; issues: readonly IssueRow[]; people: readonly Person[]; today: Day; team?: Team | null }): CycleReport {
  const { number, state, start, end } = cycle
  const all = issues.filter((issue) => team === null || issue.team === team)
  const now = all.filter((issue) => issue.cycle === number)
  const finished = now.filter((issue) => issue.status === 'done')
  const workdays = workdaysBetween(start, end)
  const gone = workdays.filter((day) => day < today).length
  const scopeOn = (day: Day): number => all.reduce((sum, issue) => sum + heldOn(issue, number, day), 0)
  const doneOn = (day: Day): number => daysOf(finished.filter((issue) => issue.finished !== null && issue.finished <= day))
  // Closed cycles say what was written down when they were closed.
  const scope = (team === null ? cycle.planned : undefined) ?? (state === 'done' ? scopeOn(end) : daysOf(now))
  const done = (team === null ? cycle.done : undefined) ?? daysOf(finished)

  // Across the teams: what one waits for may be another one's.
  const open = issues.filter((issue) => issue.cycle === number && isOpen(issue))
  const stuck = state === 'current' ? stuckIn(open.map((issue) => ({ id: issue.id, waitsFor: waitsFor(issue, issues) }))) : []
  const most = scope - daysOf(now.filter(({ id }) => stuck.includes(id)))
  const course = state === 'current' && gone > 0 ? courseOf({ before: doneOn(workdays[gone - 1]!), done, gone, most, days: workdays.length }) : null
  const pace = course && roundedOf(course, most)
  const forecast = state === 'done' ? done : pace?.at(-1) ?? null
  const doneBy = reachedOn({ scope, done, days: workdays, today, course })
  const days = workdays.map((day, index): CycleDay => ({
    day, scope: scopeOn(day),
    done: state === 'next' || day > today ? null : doneOn(day),
    even: Math.round((scopeOn(day) * (index + 1)) / workdays.length * 10) / 10,
    forecast: pace === null || index < gone - 1 ? null : index === gone - 1 ? doneOn(day) : pace[index]!,
  }))
  const share = (only: Team | null): TeamShare => {
    const mine = issues.filter((issue) => issue.cycle === number && (only === null || issue.team === only))
    const on = issues.filter((issue) => only === null || issue.team === only).flatMap(({ rolled }) => rolled.filter((stay) => stay.cycle === number))
    const sum = (stays: typeof on): number => stays.reduce((all, stay) => all + stay.days, 0)
    return { team: only, issues: mine.length, days: daysOf(mine), done: daysOf(mine.filter((issue) => !isOpen(issue))), left: sum(on), back: sum(on.filter(({ to }) => to === null)) }
  }
  return {
    number, state, start, end, team, issues: now.length, scope, done, capacity: capacityOf(weeksOf(cycle), people, team), forecast, doneBy, days,
    planned: days[0] === undefined ? scope : all.reduce((sum, issue) => sum + (staysIn(issue, number).find(({ added }) => added === null)?.days ?? 0), 0),
    daysLeft: workdays.length - gone,
    even: Math.round((scope * gone) / Math.max(1, workdays.length)),
    changes: all.flatMap((issue) => changesOf(issue, number)).sort((left, right) => left.at.localeCompare(right.at)),
    teams: [share(null), share('FW'), share('HW'), share('APP')],
  }
}

/** The same cycle once issues of so many days have left it today: the scope comes down from now on, what is done stays. `stuck` are the
 *  days that then wait for something outside of it. */
export function without(report: CycleReport, days: number, today: Day, stuck = 0): CycleReport {
  if (days === 0) return report
  const scope = report.scope - days
  const { done } = report
  const gone = report.days.filter(({ day }) => day < today).length
  const course = report.forecast === null ? null : courseOf({ before: report.days[gone - 1]?.done ?? 0, done, gone, most: scope - stuck, days: report.days.length })
  const pace = course && roundedOf(course, scope - stuck)
  return {
    ...report, scope, even: Math.round((scope * gone) / Math.max(1, report.days.length)), forecast: pace?.at(-1) ?? null, doneBy: reachedOn({ scope, done, days: report.days.map(({ day }) => day), today, course }),
    days: report.days.map((each, index) => (each.day < today ? each : { ...each, scope: each.scope - days, forecast: pace?.[index] ?? null })),
  }
}

/** Days a closed cycle got done, on average of the last three: less than its people have, for some of their days go elsewhere. */
export function usualOf(cycles: readonly Pick<Cycle, 'state' | 'done'>[]): number | null {
  const closed = cycles.filter(({ state }) => state === 'done').slice(-3)
  return closed.length === 0 ? null : Math.round(closed.reduce((sum, { done = 0 }) => sum + done, 0) / closed.length)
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
