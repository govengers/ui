// The office's wall clock as text. The sample's Date starts at 08:52 local time for every visitor, so
// a moment is written and read without a time zone and sorts as it stands.
import type { Moment } from './types'

const two = (value: number): string => String(value).padStart(2, '0')

/** A day of January 2027 and a time: `on(19, '07:31')`. */
export const on = (day: number, time: string): Moment => `2027-01-${two(day)}T${time}:00.000`

/** A Date, or milliseconds, as a moment. */
export function momentOf(time: Date | number): Moment {
  const date = new Date(time)
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}T${clockOf(date)}:${two(date.getSeconds())}.${String(date.getMilliseconds()).padStart(3, '0')}`
}
const clockOf = (date: Date): string => `${two(date.getHours())}:${two(date.getMinutes())}`

export const dateOf = (moment: Moment): Date => new Date(moment)
/** "2027-01-19" */
export const dayOf = (moment: Moment): string => moment.slice(0, 10)
/** "07:31" */
export const timeOf = (moment: Moment): string => moment.slice(11, 16)
/** 1 is Monday, 7 is Sunday. */
export const weekdayOf = (moment: Moment): number => dateOf(moment).getDay() || 7

/** The moment `minutes` later. */
export const later = (moment: Moment, minutes: number): Moment => momentOf(dateOf(moment).getTime() + minutes * 60_000)

/** `time` o'clock, so many days after the day of `moment`. */
export function dayAt(moment: Moment, days: number, time: string): Moment {
  const date = dateOf(`${dayOf(moment)}T12:00:00.000`)
  date.setDate(date.getDate() + days)
  return `${dayOf(momentOf(date))}T${time}:00.000`
}

/** Next Monday, never today. */
export const nextMonday = (moment: Moment, time: string): Moment => dayAt(moment, 8 - weekdayOf(moment), time)

/** Whole days between the days of two moments: 0 today, 1 yesterday. */
export const daysBefore = (moment: Moment, now: Moment): number => Math.round((Date.parse(`${dayOf(now)}T12:00:00Z`) - Date.parse(`${dayOf(moment)}T12:00:00Z`)) / 86_400_000)
