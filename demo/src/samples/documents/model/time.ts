// Days and moments. The seed writes local wall time ("2027-01-11 15:42"), so the page says the same
// everywhere on earth.
import type { Day, Moment } from './types'

const two = (value: number): string => String(value).padStart(2, '0')

/** "2027-01-11 15:42" as a moment. */
export const at = (local: string): Moment => new Date(local.replace(' ', 'T')).toISOString()
export const dayOf = (moment: number | string | Date): Day => {
  const date = new Date(moment)
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}
export const day = (year: number, month: number, date: number): Day => dayOf(new Date(year, month - 1, date, 12))
export const lastDay = (year: number, month: number): Day => day(year, month + 1, 0)
export const plusDays = (from: Day, days: number): Day => {
  const [year, month, date] = parts(from)
  return day(year, month, date + days)
}
export const parts = (value: Day): [year: number, month: number, date: number] => value.split('-').map(Number) as [number, number, number]
export const yearOf = (value: Day): number => parts(value)[0]
/** Whole days from one to the other; negative when it lies before. */
export const daysBetween = (from: Day, to: Day): number => Math.round((Date.UTC(...utc(to)) - Date.UTC(...utc(from))) / 86_400_000)
const utc = (value: Day): [number, number, number] => {
  const [year, month, date] = parts(value)
  return [year, month - 1, date]
}
export const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const
export const monthName = (month: number): string => monthNames[month - 1]!
