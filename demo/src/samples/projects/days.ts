// Days without a clock: "2027-02-10", compared as text, counted in UTC so that no change to summer
// time adds or takes an hour. Weekends do not count anywhere in Lathwork.
import { format } from 'date-fns'

export type Day = string

const noon = (day: Day): Date => new Date(`${day}T12:00:00Z`)

/** The day a moment falls on, where the reader is. */
export const dayOf = (moment: number | string | Date): Day => format(new Date(moment), 'yyyy-MM-dd')
export const addDays = (day: Day, days: number): Day => new Date(noon(day).getTime() + days * 86_400_000).toISOString().slice(0, 10)
export const isWorkday = (day: Day): boolean => noon(day).getUTCDay() % 6 !== 0
/** The Monday of a day's week. */
export const mondayOf = (day: Day): Day => addDays(day, -((noon(day).getUTCDay() + 6) % 7))
/** The Friday of the week that begins on this Monday. */
export const fridayOf = (monday: Day): Day => addDays(monday, 4)

/** The working days from one day to another, both included. */
export function workdaysBetween(from: Day, to: Day): Day[] {
  const days: Day[] = []
  for (let day = from; day <= to; day = addDays(day, 1)) if (isWorkday(day)) days.push(day)
  return days
}
export const countWorkdays = (from: Day, to: Day): number => workdaysBetween(from, to).length

/** The first working day after a day. */
export function nextWorkday(day: Day): Day {
  let next = addDays(day, 1)
  while (!isWorkday(next)) next = addDays(next, 1)
  return next
}

/** The last day of a span of so many working days. */
export function endAfter(start: Day, workdays: number): Day {
  let end = start
  for (let count = 1; count < workdays; count++) end = nextWorkday(end)
  return end
}

/** The same span so many working days later, or earlier when negative; it keeps its length in working days. */
export function shift(day: Day, workdays: number): Day {
  let at = day
  for (let left = Math.abs(workdays); left > 0; left--) do at = addDays(at, Math.sign(workdays)); while (!isWorkday(at))
  return at
}

/** A day for `Intl`: noon where the reader is, so that it is that day in every time zone. */
export const dateOf = (day: Day): Date => new Date(`${day}T12:00:00`)
