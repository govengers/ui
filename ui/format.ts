// The formatting helpers every page uses (D34): Intl for display, date-fns for arithmetic (D20).
// Pass the app locale; never format in a component with a hard-coded locale.
import { differenceInCalendarDays, differenceInSeconds, parseISO } from 'date-fns'
import { now } from './now'

export type DateInput = Date | string | number

function toDate(value: DateInput): Date {
  if (value instanceof Date) return value
  if (typeof value === 'string') return parseISO(value)
  return new Date(value)
}

/** "9:06 AM" stays in one line: browsers write a space there at which a line may end. */
export const holdClock = (text: string): string => text.replace(/(?<=\d)\s(?=[ap]\.?\s?m\b)/gi, '\u00a0')

export function formatDateTime(value: DateInput, locale: string, options: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' }): string {
  return holdClock(new Intl.DateTimeFormat(locale, options).format(toDate(value)))
}

export function formatDate(value: DateInput, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(toDate(value))
}

export function formatTime(value: DateInput, locale: string): string {
  return formatDateTime(value, locale, { timeStyle: 'short' })
}

const minute = 60
const hour = 60 * minute
const day = 24 * hour

/**
 * "now", "3 minutes ago", "yesterday", "in 2 days"; from a week on the date, which says more than
 * "5 weeks ago". Never rounded up: 100 minutes are 1 hour. Pass `useNow()` so that it goes on.
 */
export function formatAge(value: DateInput, locale: string, at: Date = now()): string {
  const date = toDate(value)
  const seconds = differenceInSeconds(date, at)
  const age = Math.abs(seconds)
  // Days by the calendar, as people count them: Sunday evening is not "yesterday" on Tuesday afternoon, 46 hours later.
  const days = age >= day ? differenceInCalendarDays(date, at) : 0
  if (Math.abs(days) >= 7) return formatDate(date, locale)
  const [unit, count] = days !== 0 ? ['day', days] as const : age >= hour ? ['hour', seconds / hour] as const : age >= minute ? ['minute', seconds / minute] as const : ['second', 0] as const
  return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(Math.trunc(count) || 0, unit)
}

/** "1h 05m", "12s": a duration in seconds, compact. */
export function formatSpan(seconds: number): string {
  const total = Math.max(0, Math.round(seconds))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const rest = total % 60
  if (hours > 0) return `${hours}h ${String(minutes).padStart(2, '0')}m`
  if (minutes > 0) return `${minutes}m ${String(rest).padStart(2, '0')}s`
  return `${rest}s`
}

/** A size in the unit that suits it, or that suits `of`: "0.4 of 3 MB" is compared at a glance, "409.6 kB of 3 MB" is not. A part is rounded down, and less than what the whole says: "3 of 3 MB" is all of it. */
export function formatBytes(bytes: number, locale: string, of: number = bytes): string {
  const units = ['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte'] as const
  let index = 0
  for (let size = Math.abs(of); size >= 1024 && index < units.length - 1; size /= 1024) index += 1
  const value = bytes / 1024 ** index
  if (index === 0) return `${new Intl.NumberFormat(locale).format(value)} B`
  const tenths = bytes < of ? Math.min(Math.floor(value * 10), Math.round((of / 1024 ** index) * 10) - 1) : Math.round(value * 10)
  return new Intl.NumberFormat(locale, { style: 'unit', unit: units[index]!, unitDisplay: 'short', maximumFractionDigits: 1 }).format(tenths / 10)
}

/** Words that go on in a sentence begin small: "This month", "Newest first". "A to Z" and "Q3 2026" stay as they are. */
export const inSentence = (text: string, locale: string): string => (/^\p{Lu}\p{Ll}/u.test(text) ? text.charAt(0).toLocaleLowerCase(locale) + text.slice(1) : text)

/** A text in parts, every second one the number of a record: "SO-4121", "2026-0118", "A-03-2". A browser breaks such a number at its hyphen, unless its part has `white-space: nowrap`. */
export const aroundNumbers = (text: string): string[] => text.split(/(?<![\p{L}\p{N}-])((?:\p{Lu}[\p{Lu}\d]{0,3}|\d{1,6})(?:-\d{1,8}){1,3})(?![\p{L}\p{N}-])/u)

export function formatNumber(value: number, locale: string, options: Intl.NumberFormatOptions = {}): string {
  return new Intl.NumberFormat(locale, options).format(value)
}

/** `options` cannot change the style or the currency: `{ signDisplay: 'exceptZero' }` for a change. */
export function formatCurrency(value: number, locale: string, currency: string, options: Intl.NumberFormatOptions = {}): string {
  return new Intl.NumberFormat(locale, { ...options, style: 'currency', currency }).format(value)
}

export function formatPercent(fraction: number, locale: string, digits = 0): string {
  return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: digits }).format(fraction)
}

/** The country's name for an ISO 3166 code; anything else comes back as it is (`Intl.DisplayNames` throws on it). */
export function formatCountry(code: string, locale: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return code
  return new Intl.DisplayNames([locale], { type: 'region' }).of(code) ?? code
}

/** Select options for country codes, by name in the reader's language. `current` stays choosable when it is not in the list. */
export function countryOptions(codes: readonly string[], locale: string, current?: string | null): { value: string; label: string }[] {
  return [...new Set([...codes, ...(current ? [current] : [])])].map(value => ({ value, label: formatCountry(value, locale) })).sort((a, b) => a.label.localeCompare(b.label, locale))
}

/** What a press on a phone number calls. The "(0)" behind a country code is not dialled, and an extension ("ext. 12", "x12", "Durchwahl 12") goes along as one, not as the end of the number. */
export function phoneHref(phone: string): string {
  const [number = '', extension] = phone.split(/\s*(?:\bext\.?|\bx|\bDurchwahl|\bDW)\s*(?=\d+\s*$)/i)
  const digits = number.replace(/^(\s*(?:\+|00)[\d\s]*)\(0\)/, '$1').replace(/(?!^)\+|[^+\d]/g, '')
  return `tel:${digits}${extension ? `;ext=${extension.trim()}` : ''}`
}
