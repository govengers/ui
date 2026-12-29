// Who leads whom, and how much time somebody has.
import { addDays, type Day } from '../days'
import type { Person, Team } from '../model'

/** The lead of each team: accepts its reports and reviews its work. */
export const leads: Record<Team, string> = { FW: 'ines', HW: 'henrike', APP: 'priya' }
export const teamLed = (person: string): Team | undefined => (Object.keys(leads) as Team[]).find((team) => leads[team] === person)

/** Working days somebody has in the week that begins on this Monday; none in a week with a day off. */
export const daysIn = (person: Person, week: Day): number => (person.away && person.away.from <= addDays(week, 4) && person.away.to >= week ? 0 : person.capacity)
/** Who takes issues, in the order of the plan, whatever order they were read in. */
export const makers = (people: readonly Person[]): Person[] => people.filter((person) => person.team !== null).sort((left, right) => left.position - right.position)

/** Who is asked to review: the lead of the team; when the lead works on it, or is the one who asks, the first colleague who is there. */
export function reviewerFor({ assignee, team, by }: { assignee: string | null; team: Team; by: string }, people: readonly Person[], today: Day): string {
  if (leads[team] !== assignee && leads[team] !== by) return leads[team]
  return people.find((person) => person.team === team && person.id !== assignee && person.id !== by && !(person.away && person.away.from <= today && person.away.to >= today))?.id ?? leads[team]
}
