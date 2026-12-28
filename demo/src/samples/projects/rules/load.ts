// Who has how much planned in which week, against the days they have, and what would even it out.
import type { Day } from '../days'
import { priorities, type Issue, type IssueRow, type Person, type Team } from '../model'
import { daysOf } from './issues'
import { daysIn, makers } from './people'

export interface LoadCell { week: Day; /** Planned, done issues included. */ days: number; free: number; issues: Issue[] }
export interface LoadRow { person: Person; cells: LoadCell[] }
export interface Workload {
  weeks: { week: Day; cycle: number | null; days: number; free: number }[]
  rows: LoadRow[]
  /** Nobody and no week yet. */
  unplanned: Issue[]
}

const inWeek = <Row extends IssueRow>(issues: readonly Row[], person: string, week: Day): Row[] => issues.filter((issue) => issue.assignee === person && issue.week === week && issue.status !== 'cancelled')

export function workload({ issues, people, weeks, team = null }: { issues: readonly Issue[]; people: readonly Person[]; weeks: readonly { week: Day; cycle: number | null }[]; team?: Team | null }): Workload {
  const rows = makers(people).filter((person) => team === null || person.team === team).map((person): LoadRow => ({
    person,
    cells: weeks.map(({ week }) => {
      const planned = inWeek(issues, person.id, week)
      return { week, days: daysOf(planned), free: daysIn(person, week), issues: planned }
    }),
  }))
  return {
    rows,
    weeks: weeks.map(({ week, cycle }, index) => ({ week, cycle, days: rows.reduce((sum, row) => sum + row.cells[index]!.days, 0), free: rows.reduce((sum, row) => sum + row.cells[index]!.free, 0) })),
    unplanned: issues.filter((issue) => issue.status === 'backlog' && (team === null || issue.team === team)),
  }
}

/** Who of a team has the most room in that week. */
export const mostRoom = (issues: readonly IssueRow[], people: readonly Person[], team: Team, week: Day): string =>
  makers(people).filter((person) => person.team === team).map((person) => ({ id: person.id, room: daysIn(person, week) - daysOf(inWeek(issues, person.id, week)) })).sort((left, right) => right.room - left.room)[0]!.id

export interface Move { issue: string; person: string; week: Day }

/**
 * Evens out: only what is neither begun nor blocked, the lowest priority first. A colleague of the
 * team with room in the same week gets it, else it goes to the person's next week. A rule, no guess.
 */
export function suggest(issues: readonly Issue[], people: readonly Person[], weeks: readonly Day[]): Move[] {
  const plan = issues.map((issue) => ({ ...issue }))
  const team = makers(people)
  const room = (person: Person, week: Day): number => daysIn(person, week) - daysOf(inWeek(plan, person.id, week))
  const moves: Move[] = []
  for (const [index, week] of weeks.entries()) for (const person of team) {
    const movable = inWeek(plan, person.id, week).filter((issue) => issue.status === 'todo' && !issue.blocked).sort((left, right) => priorities.indexOf(right.priority) - priorities.indexOf(left.priority))
    for (const issue of movable) {
      if (room(person, week) >= 0) break
      const needed = issue.estimate ?? 0
      const mate = team.find((other) => other.team === person.team && other.id !== person.id && room(other, week) >= needed)
      const later = weeks[index + 1]
      if (mate !== undefined) issue.assignee = mate.id
      else if (later !== undefined && room(person, later) >= needed) issue.week = later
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
