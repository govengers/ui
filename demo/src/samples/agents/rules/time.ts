// Moments of the demo's calendar. The day is Thursday, 19.11.2026; every time is local wall time, so the
// clock on the screen says 09:42 wherever the visitor sits.
import type { Moment } from '../model'

export const second = 1000
export const minute = 60 * second
export const hour = 60 * minute
export const day = 24 * hour

const on = (month: number) => (date: number, time = '00:00'): Moment => {
  const [hours = 0, minutes = 0, seconds = 0] = time.split(':').map(Number)
  return new Date(2026, month - 1, date, hours, minutes).getTime() + Math.round(seconds * second)
}
/** A day of November 2026 and a time: `nov(19, '09:42')`, to a tenth of a second where it counts: '09:00:08.4'. */
export const nov = on(11)
export const oct = on(10)
/** The moment the application opens at. */
export const opening = nov(19, '09:42')

export function startOfDay(at: Moment): Moment {
  const date = new Date(at)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}
/** Days ahead by the calendar, right across a change of the clocks. */
export function addDays(at: Moment, days: number): Moment {
  const date = new Date(at)
  date.setDate(date.getDate() + days)
  return date.getTime()
}
export const startOfMonth = (at: Moment): Moment => new Date(new Date(at).getFullYear(), new Date(at).getMonth(), 1).getTime()
export const daysInMonth = (at: Moment): number => new Date(new Date(at).getFullYear(), new Date(at).getMonth() + 1, 0).getDate()
