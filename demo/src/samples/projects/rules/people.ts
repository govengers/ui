// Who leads whom, and how much time somebody has.
import { addDays, type Day } from '../days'
import type { Person, Team } from '../model'

/** The lead of each team: takes in its reports and reviews its work. */
export const leads: Record<Team, string> = { FW: 'ines', HW: 'henrike', APP: 'priya' }
export const teamLed = (person: string): Team | undefined => (Object.keys(leads) as Team[]).find((team) => leads[team] === person)

/** Working days somebody has in the week that begins on this Monday; none in a week with a day off. */
export const daysIn = (person: Person, week: Day): number => (person.away && person.away.from <= addDays(week, 4) && person.away.to >= week ? 0 : person.capacity)
/** Who takes issues. */
export const makers = (people: readonly Person[]): Person[] => people.filter((person) => person.team !== null)

/** Who is asked to review: the lead of the team; for the lead's own work the first colleague who is there. */
export function reviewerFor(assignee: string | null, team: Team, people: readonly Person[], today: Day): string {
  if (leads[team] !== assignee) return leads[team]
  return people.find((person) => person.team === team && person.id !== assignee && !(person.away && person.away.from <= today && person.away.to >= today))?.id ?? leads[team]
}
