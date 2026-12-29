// The grid behind Calendar: which days a month shows, and what the keys do in it.
import { plus, startOf, weekdayOf, type Day, type Days, type Weekday } from '../dates'

/** Something about a day: a public holiday, a delivery, a due invoice. The dot shows that there is something, the words what. */
export interface DayMark {
  label: string
  /** What kind of thing it is; the accent when it is none of these. */
  tone?: 'success' | 'warning' | 'danger' | 'info' | undefined
}

/** `yyyy-MM`. */
export type Month = string

/** A Day has four figures for its year. "Until 31.12.9999" is how some books write "for ever", and it is looked at, too. */
export const reach: Days = { from: '1000-01-01', to: '9999-12-31' }

export const monthOfDay = (day: Day): Month => day.slice(0, 7)

export function plusMonths(month: Month, months: number): Month {
  return monthOfDay(plus(`${month}-01`, { months }))
}

/** Six weeks, always: a month never changes the height of the panel it stands in. */
export function weeksOf(month: Month, first: Weekday): Day[][] {
  const start = startOf(`${month}-01`, 'week', first)
  return Array.from({ length: 6 }, (_, week) => Array.from({ length: 7 }, (_, day) => plus(start, { days: week * 7 + day })))
}

/** Where a key leads from a day in the grid (APG, date picker dialog); undefined for a key that is not the grid's. */
export function moveDay(day: Day, { key, shiftKey = false }: { key: string; shiftKey?: boolean }, first: Weekday, rtl = false): Day | undefined {
  const inWeek = (weekdayOf(day) - first + 7) % 7
  switch (key) {
    case 'ArrowRight': return plus(day, { days: rtl ? -1 : 1 })
    case 'ArrowLeft': return plus(day, { days: rtl ? 1 : -1 })
    case 'ArrowDown': return plus(day, { days: 7 })
    case 'ArrowUp': return plus(day, { days: -7 })
    case 'Home': return plus(day, { days: -inWeek })
    case 'End': return plus(day, { days: 6 - inWeek })
    case 'PageDown': return plus(day, shiftKey ? { years: 1 } : { months: 1 })
    case 'PageUp': return plus(day, shiftKey ? { years: -1 } : { months: -1 })
    default: return undefined
  }
}
