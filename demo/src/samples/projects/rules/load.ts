// Who has how much planned in which week, against the days they have, and what would even it out.
import type { Day } from '../days'
import { priorities, type Issue, type IssueRow, type Person, type Team } from '../model'
import { daysOf, isOpen } from './issues'
import { daysIn, makers } from './people'

export interface LoadCell { week: Day; /** Planned, done issues included. */ days: number; free: number; issues: Issue[] }
export interface LoadRow { person: Person; cells: LoadCell[] }
export interface Workload {
  weeks: { week: Day; cycle: number | null; days: number; free: number }[]
  rows: LoadRow[]
  /** Open and with nobody, or in none of these weeks: the backlog, the most urgent first. */
  unplanned: Issue[]
}

const inWeek = <Row extends IssueRow>(issues: readonly Row[], person: string, week: Day): Row[] => issues.filter((issue) => issue.assignee === person && issue.week === week && issue.status !== 'cancelled')

export function workload({ issues, people, weeks, team = null }: { issues: readonly Issue[]; people: readonly Person[]; weeks: readonly { week: Day; cycle: number | null }[]; team?: Team | null }): Workload {
  const planned = (issue: Issue): boolean => issue.assignee !== null && weeks.some(({ week }) => week === issue.week)
  const rows = makers(people).filter((person) => team === null || person.team === team).map((person): LoadRow => ({
    person,
    cells: weeks.map(({ week }) => {
      const own = inWeek(issues, person.id, week)
      return { week, days: daysOf(own), free: daysIn(person, week), issues: own }
    }),
  }))
  return {
    rows,
    weeks: weeks.map(({ week, cycle }, index) => ({ week, cycle, days: rows.reduce((sum, row) => sum + row.cells[index]!.days, 0), free: rows.reduce((sum, row) => sum + row.cells[index]!.free, 0) })),
    unplanned: issues.filter((issue) => isOpen(issue) && issue.status !== 'triage' && !planned(issue) && (team === null || issue.team === team)).sort((left, right) => priorities.indexOf(left.priority) - priorities.indexOf(right.priority)),
  }
}

/** Somebody else, another week, or null for both: out of the plan. */
export interface Change { issue: string; person: string | null; week: Day | null }
/** The same weeks once these changes were made, to say what follows before anybody saves them. */
export function withChanges(load: Workload, changes: readonly Change[]): Workload {
  if (changes.length === 0) return load
  const issues = [...load.rows.flatMap(({ cells }) => cells.flatMap((cell) => cell.issues)), ...load.unplanned].map((issue): Issue => {
    const change = changes.find(({ issue: id }) => id === issue.id)
    return change ? { ...issue, assignee: change.person, week: change.week } : issue
  })
  return workload({ issues, people: load.rows.map(({ person }) => person), weeks: load.weeks })
}

/** Who has more than fits, week by week; somebody who is away has no day at all. */
export interface Over { person: Person; days: number; free: number }
export const oversIn = (load: Workload): Over[][] =>
  load.weeks.map((_, index) => load.rows.map(({ person, cells }) => ({ person, days: cells[index]!.days, free: cells[index]!.free })).filter(({ days, free }) => days > free))

/** Who of a team has the most room in that week. */
export const mostRoom = (issues: readonly IssueRow[], people: readonly Person[], team: Team, week: Day): string =>
  makers(people).filter((person) => person.team === team).map((person) => ({ id: person.id, room: daysIn(person, week) - daysOf(inWeek(issues, person.id, week)) })).sort((left, right) => right.room - left.room)[0]!.id

/** The first of these weeks in which a person still has the days for it; the first one where they have them in none. */
export function weekFor(issue: IssueRow, issues: readonly IssueRow[], people: readonly Person[], weeks: readonly Day[]): Day {
  const person = people.find(({ id }) => id === issue.assignee)
  const fits = (week: Day): boolean => person === undefined || daysIn(person, week) - daysOf(inWeek(issues, person.id, week)) >= (issue.estimate ?? 0)
  return weeks.find(fits) ?? weeks[0]!
}

export interface Move { issue: string; person: string; week: Day }

/**
 * Evens out: only what is neither begun nor blocked, the lowest priority first. A colleague of the
 * team with room in the same week gets it, else it goes to the person's next week, unless it is due before that. What nobody
 * has estimated stays: nobody knows what moving it would bring. A rule, no guess.
 */
export function suggest(issues: readonly Issue[], people: readonly Person[], weeks: readonly Day[]): Move[] {
  const plan = issues.map((issue) => ({ ...issue }))
  const team = makers(people)
  const room = (person: Person, week: Day): number => daysIn(person, week) - daysOf(inWeek(plan, person.id, week))
  const moves: Move[] = []
  for (const [index, week] of weeks.entries()) for (const person of team) {
    const movable = inWeek(plan, person.id, week).filter((issue) => issue.status === 'todo' && !issue.blocked && issue.estimate !== null).sort((left, right) => priorities.indexOf(right.priority) - priorities.indexOf(left.priority))
    for (const issue of movable) {
      if (room(person, week) >= 0) break
      const needed = issue.estimate!
      const mate = team.find((other) => other.team === person.team && other.id !== person.id && room(other, week) >= needed)
      const later = weeks[index + 1]
      if (mate !== undefined) issue.assignee = mate.id
      else if (later !== undefined && (issue.due === null || issue.due >= later) && room(person, later) >= needed) issue.week = later
      else continue
      moves.push({ issue: issue.id, person: issue.assignee!, week: issue.week! })
    }
  }
  return moves
}

/** Who has how much planned and how much time in all weeks of a cycle. */
export const roomIn = (load: Workload, cycle: number): { person: Person; days: number; free: number }[] => {
  const weeks = load.weeks.filter((week) => week.cycle === cycle).map(({ week }) => week)
  return load.rows.map(({ person, cells }) => {
    const own = cells.filter(({ week }) => weeks.includes(week))
    return { person, days: own.reduce((sum, cell) => sum + cell.days, 0), free: own.reduce((sum, cell) => sum + cell.free, 0) }
  })
}

/** Who would have more than fits in a week once these issues were planned in it. */
export const crowdedBy = (load: Workload, issues: readonly IssueRow[], week: Day): { person: Person; days: number; free: number }[] =>
  load.rows.flatMap(({ person, cells }) => {
    const added = daysOf(issues.filter((issue) => issue.assignee === person.id && issue.week !== week))
    const cell = cells.find((each) => each.week === week)
    return cell === undefined || added === 0 || cell.days + added <= cell.free ? [] : [{ person, days: cell.days + added, free: cell.free }]
  })
