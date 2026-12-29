// time: moments and whole days as Lanes takes them, and which days are worked. On the axis everything is a
// moment in ms; days as texts are ui/dates.ts. A day is counted by the calendar, never as 24 hours: the day
// the clocks change has 23 or 25.
import { dayOf, isDay } from '../../dates'

/** A moment in ms (or an ISO text with a time), or a whole day: '2027-02-26'. */
export type LaneTime = number | string

/** When work is done. Everything else is shaded, and a bar of whole days keeps its working days when it moves. */
export interface Working {
  /** 1 is Monday, 7 is Sunday. */
  days: readonly number[]
  /** From and to on such a day: ['07:00', '17:00']. */
  hours?: readonly [string, string] | undefined
  /** Days that are not worked, a holiday: '2027-01-01'. */
  closed?: readonly string[] | undefined
}

export const minute = 60_000
export const hour = 60 * minute

export function dayStart(moment: number): number {
  const date = new Date(moment)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}
export function addDays(moment: number, days: number): number {
  const date = new Date(moment)
  date.setDate(date.getDate() + days)
  return date.getTime()
}

const two = (value: number): string => String(value).padStart(2, '0')
/** The day a moment falls on, '2027-02-26'. */
export const dayText = (moment: number): string => dayOf(new Date(moment))
/** The time of that day, '09:30'. */
export const clockText = (moment: number): string => `${two(new Date(moment).getHours())}:${two(new Date(moment).getMinutes())}`

/** The moment it stands for. As an end, a whole day counts to its last moment. */
export function momentOf(value: LaneTime, asEnd = false): number {
  if (typeof value === 'number') return value
  if (!isDay(value)) return new Date(value).getTime()
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year!, month! - 1, day! + (asEnd ? 1 : 0)).getTime()
}

/** A moment in the form the caller wrote this one: a day, an ISO text, ms. */
export function asGiven(like: LaneTime, moment: number, asEnd = false): LaneTime {
  if (typeof like === 'number') return moment
  return isDay(like) ? dayText(asEnd ? moment - 1 : moment) : new Date(moment).toISOString()
}

const clock = (day: number, text: string): number => {
  const [hours = 0, minutes = 0] = text.split(':').map(Number)
  const date = new Date(day)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), hours, minutes).getTime()
}

/** The days somebody works, and counting in them. Without `working` every day is one. */
export interface Calendar {
  isWorked: (moment: number) => boolean
  /** From and to on that day; undefined when it is not worked. */
  hoursOf: (moment: number) => readonly [number, number] | undefined
  /** The first worked day at or after that moment; `back`: at or before. */
  worked: (moment: number, back?: boolean) => number
  /** Worked days in [start, end). */
  count: (start: number, end: number) => number
  /** The end of a span of so many worked days that begins there. */
  endAfter: (start: number, days: number) => number
}

export function calendarOf(working?: Working): Calendar {
  const closed = new Set(working?.closed)
  const isWorked = (moment: number): boolean => !working || (working.days.includes(new Date(moment).getDay() || 7) && !closed.has(dayText(moment)))
  // A calendar without a single working day would be searched for ever.
  const longest = 400
  const worked = (moment: number, back = false): number => {
    let day = dayStart(moment)
    if (!back && day < moment) day = addDays(day, 1)
    for (let tries = 0; tries < longest && !isWorked(day); tries++) day = addDays(day, back ? -1 : 1)
    return day
  }
  return {
    isWorked,
    hoursOf: (moment) => {
      if (!isWorked(moment)) return undefined
      const day = dayStart(moment)
      return working?.hours ? [clock(day, working.hours[0]), clock(day, working.hours[1])] : [day, addDays(day, 1)]
    },
    worked,
    count: (start, end) => {
      let days = 0
      for (let day = dayStart(start); day < end; day = addDays(day, 1)) if (isWorked(day)) days += 1
      return days
    },
    endAfter: (start, days) => {
      let day = worked(start)
      for (let left = days; left > 1; left--) day = worked(addDays(day, 1))
      return addDays(day, 1)
    },
  }
}
