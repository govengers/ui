// due: until when something has to be done, in the words a person uses, and whether it is late. A date
// without a time counts to the end of that day; with a time it counts to the minute.
import { formatAge, formatDateTime, formatTime } from './format'
import { now } from './now'

export interface Due {
  /** To stand after "due" or "until": "today", "in 18 minutes", "10:00", "tomorrow, 10:00", "Jan 22". */
  text: string
  /** `soon`: today, or with a time within the hour. */
  state: 'ahead' | 'soon' | 'late'
}

const minute = 60_000
const hour = 60 * minute
const day = (date: Date): number => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / (24 * hour)
/** The year only once it is another one: beside the day of today nobody has to be told it. */
const dayName = (date: Date, locale: string, today: Date): string =>
  formatDateTime(date, locale, { day: 'numeric', month: 'short', ...(date.getFullYear() === today.getFullYear() ? {} : { year: 'numeric' }) })

/** `due` as `2027-01-15` or as an ISO time; what is none, as a 30th of February, stands there as it was written, and is never late. Pass `useNow()`, so that it goes on while the page stays open. */
export function dueIn(due: string, locale: string, at: Date = now()): Due {
  const whole = /^\d{4}-\d{2}-\d{2}$/.test(due)
  const date = new Date(whole ? `${due}T00:00` : due)
  if (Number.isNaN(date.getTime()) || (whole && date.getDate() !== Number(due.slice(-2)))) return { text: due, state: 'ahead' }
  const days = day(date) - day(at)
  const near = Math.abs(days) < 7
  const named = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(days, 'day')
  if (whole) return { text: near ? named : dayName(date, locale, at), state: days < 0 ? 'late' : days === 0 ? 'soon' : 'ahead' }
  const left = date.getTime() - at.getTime()
  const state = left < 0 ? 'late' : left < hour ? 'soon' : 'ahead'
  if (Math.abs(left) < hour) return { text: formatAge(date, locale, at), state }
  if (days === 0) return { text: formatTime(date, locale), state }
  return { text: `${Math.abs(days) === 1 ? named : dayName(date, locale, at)}, ${formatTime(date, locale)}`, state }
}

/**
 * When something was done, in as few words as say it: "14:20" today, else "16 Dec, 14:20", with the year
 * once it is another one. `days` leaves the time out where it was another day: "16 Dec".
 */
export function doneAt(at: string, locale: string, today: Date = now(), days = false): string {
  const date = new Date(at)
  if (Number.isNaN(date.getTime())) return at
  const time = formatTime(date, locale)
  if (day(date) === day(today)) return time
  const which = dayName(date, locale, today)
  return days ? which : `${which}, ${time}`
}
