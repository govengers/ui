// Talks and calls: who speaks, how long it was, and whether it is a good moment for somebody.
import { dayAt, later, timeOf, weekdayOf } from '../time'
import type { Huddle, Id, Moment, Person } from '../types'

const turn = 6 // seconds
/**
 * Who speaks in this second. There is no sound, so they take turns: the others, then you, with a breath in
 * between. Whoever is muted is not heard.
 */
export function speakerIn({ people, muted, state, lostAt }: Huddle, me: Id, seconds: number): Id | undefined {
  if (state !== 'running' || lostAt !== undefined || seconds < 1 || seconds % turn >= turn - 1) return undefined
  const others = people.filter((id) => id !== me)
  const turns = [...others, ...(muted || others.length === 0 ? [undefined] : [me]), ...others]
  return turns[Math.floor(seconds / turn) % turns.length]
}

/** Somebody shows a file; the talk remembers all that were shown, in their order. */
export const showing = (talk: Huddle, file: Id, by: Id): Huddle => ({ ...talk, file, fileBy: by, files: [...(talk.files ?? []).filter((id) => id !== file), file] })

/** Whole minutes, 0 for less than one: nobody remembers a talk by its seconds. */
export const minutesOf = (seconds: number): number => (seconds < 60 ? 0 : Math.round(seconds / 60))

/** What their clock shows. */
export const clockFor = ({ hoursAhead }: Pick<Person, 'hoursAhead'>, now: Moment): Moment => later(now, hoursAhead * 60)
/** When they begin to work next, by the office's clock and by theirs; undefined while they do. */
export function startOf(person: Pick<Person, 'hours' | 'hoursAhead'>, now: Moment): { at: Moment; theirs: Moment } | undefined {
  const [from, to] = person.hours
  const theirs = clockFor(person, now)
  const works = weekdayOf(theirs) <= 5
  if (works && timeOf(theirs) >= from && timeOf(theirs) < to) return undefined
  let days = works && timeOf(theirs) < from ? 0 : 1
  while (weekdayOf(dayAt(theirs, days, from)) > 5) days += 1
  const start = dayAt(theirs, days, from)
  return { at: later(start, -person.hoursAhead * 60), theirs: start }
}
