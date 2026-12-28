// A rule for something that comes back: weekdays at 09:30, the 1st of every month, every second Friday.
// Its dates are days and times as people say them (ui/dates.ts): 09:30 stays 09:30 when the clocks change.
import { daysBetween, endOf, plus, startOf, weekdayOf, type Day, type Weekday } from '../../dates'

export type Unit = 'day' | 'week' | 'month' | 'year'
/** The second Tuesday, or with -1 the last one. */
export interface NthWeekday { nth: 1 | 2 | 3 | 4 | -1; weekday: Weekday }
/** In a week 1 is Monday. In a month the day of the month, and 31 the last one of every month; or a weekday of it. */
export type RuleDay = number | NthWeekday

export interface Recurrence {
  every: Unit
  /** 2 is every second one; counted from the first day, `from`. */
  interval?: number | undefined
  /** On which days of the week, the month or the `month` of a year. Empty for `day`. */
  days: RuleDay[]
  /** 1 to 12, for `year`. */
  month?: number | undefined
  /** `09:30`, as many as it takes. Empty for something that belongs to the whole day. */
  times: string[]
  /** The first day on which it may happen. */
  from?: Day | undefined
  /** The last day on which it may happen. */
  until?: Day | undefined
  /** It ends after so many times, counted from `from`. */
  count?: number | undefined
}

export interface Occurrence { day: Day; time?: string | undefined }

/** A new rule for a kind of rhythm, on the day it is made on. */
export function ruleFor(every: Unit, day: Day, times: string[]): Recurrence {
  const [month, date] = [Number(day.slice(5, 7)), Number(day.slice(8))]
  return { every, days: every === 'day' ? [] : [every === 'week' ? weekdayOf(day) : date], ...(every === 'year' ? { month } : {}), times }
}

export function isWeekdays({ every, days }: Pick<Recurrence, 'every' | 'days'>): boolean {
  return every === 'week' && days.length === 5 && [1, 2, 3, 4, 5].every((day) => days.includes(day))
}

/** Nothing is missing: it has a day where it needs one. */
export function isComplete({ every, days }: Recurrence): boolean {
  return every === 'day' || days.length > 0
}

/** The day of a month a rule means; `first` is the month's first day. A month that is too short gives its last one. */
function dayIn(first: Day, day: RuleDay): Day {
  const last = endOf(first, 'month')
  if (typeof day === 'number') return day > Number(last.slice(8)) ? last : plus(first, { days: day - 1 })
  return day.nth === -1
    ? plus(last, { days: -((weekdayOf(last) - day.weekday + 7) % 7) })
    : plus(first, { days: ((day.weekday - weekdayOf(first) + 7) % 7) + 7 * (day.nth - 1) })
}

/** The day, the week, the month or the year the counting begins in. */
function beginning({ every, month }: Recurrence, day: Day): Day {
  if (every === 'day') return day
  if (every === 'year') return `${day.slice(0, 4)}-${String(month ?? Number(day.slice(5, 7))).padStart(2, '0')}-01`
  return startOf(day, every, 1)
}
/** How many whole steps lie between two days, so that a rule of ten years ago begins to count today. */
function stepsTo({ every, interval = 1 }: Recurrence, first: Day, day: Day): number {
  const months = (Number(day.slice(0, 4)) - Number(first.slice(0, 4))) * 12 + Number(day.slice(5, 7)) - Number(first.slice(5, 7))
  const units = { day: daysBetween(first, day), week: daysBetween(first, day) / 7, month: months, year: months / 12 }[every]
  return Math.max(0, Math.floor(units / interval))
}

/**
 * The next `n` times, after `now` for a time and from today on for a whole day. Fewer when the rule
 * ends before, none while it is not complete.
 */
export function nextDates(rule: Recurrence, now: Occurrence, n = 3): Occurrence[] {
  if (!isComplete(rule)) return []
  const { every, interval = 1, days, until, count } = rule
  const from = rule.from ?? now.day
  const first = beginning(rule, from)
  const times: (string | undefined)[] = rule.times.length > 0 ? [...rule.times].sort() : [undefined]
  const dates: Occurrence[] = []
  let happened = 0
  // Whoever counts to twelve has to start at one.
  for (let step = count === undefined ? stepsTo(rule, first, now.day) : 0; dates.length < n; step++) {
    const start = plus(first, { [`${every}s`]: step * Math.max(1, interval) })
    const those = every === 'day' ? [start] : every === 'week' ? days.map((day) => plus(start, { days: Number(day) - 1 })) : days.map((day) => dayIn(start, day))
    for (const day of [...new Set(those)].sort()) {
      if (day < from) continue
      if (until !== undefined && day > until) return dates
      for (const time of times) {
        if (count !== undefined && ++happened > count) return dates
        const ahead = day > now.day || (day === now.day && (time === undefined || now.time === undefined || time > now.time))
        if (ahead && dates.length < n) dates.push(time === undefined ? { day } : { day, time })
      }
    }
  }
  return dates
}
