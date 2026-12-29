// dates: a day without a time. It is the text '2026-12-28' everywhere: in a v-model, in an address,
// in a call. A Date is a moment, and the same moment is another day further west; a text is the day
// somebody meant. Two days compare as text ('2026-02-01' < '2026-12-28').
import { add, differenceInCalendarDays, getISODay, getISOWeek, type Duration } from 'date-fns'
import { holdClock } from './format'
import { now } from './now'

/** `yyyy-MM-dd`, the value of `<input type="date">` and of a date column. */
export type Day = string
/** From one day to another, both included. */
export interface Days { from: Day; to: Day }
/** 1 is Monday, 7 is Sunday (ISO 8601). */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7
export type DayUnit = 'week' | 'month' | 'quarter' | 'year'

const pattern = /^(\d{4})-(\d\d)-(\d\d)$/
const two = (value: number): string => String(value).padStart(2, '0')

/** The day of a year, a month (1 to 12) and a day of it; undefined for the 30th of February. */
export function dayFrom(year: number, month: number, day: number): Day | undefined {
  // Asked this way round, so that NaN is refused too.
  const exists = [year, month, day].every(Number.isInteger) && year >= 1000 && year <= 9999 && month >= 1 && month <= 12 && day >= 1 && day <= new Date(year, month, 0).getDate()
  return exists ? `${year}-${two(month)}-${two(day)}` : undefined
}

/** The day a Date falls on, where this browser stands. */
export function dayOf(date: Date): Day {
  return `${String(date.getFullYear()).padStart(4, '0')}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

/** A Date for Intl and date-fns: noon, because in some countries a day has no midnight when the clocks change. */
export function dateOf(day: Day): Date {
  const [, year, month, date] = pattern.exec(day) ?? []
  return new Date(Number(year), Number(month) - 1, Number(date), 12)
}

export function isDay(value: unknown): value is Day {
  const [, year, month, date] = (typeof value === 'string' ? pattern.exec(value) : null) ?? []
  return dayFrom(Number(year), Number(month), Number(date)) !== undefined
}

/** Today by the application's clock (`now`). In a page that stays open: `dayOf(useNow().value)`. */
export function today(): Day {
  return dayOf(now())
}

/** `plus(day, { days: 14 })`, `plus(day, { months: -1 })`: the 31st of a shorter month is its last day. */
export function plus(day: Day, duration: Pick<Duration, 'days' | 'weeks' | 'months' | 'years'>): Day {
  return dayOf(add(dateOf(day), duration))
}

/** How many days `to` comes after `from`; negative before it. */
export function daysBetween(from: Day, to: Day): number {
  return differenceInCalendarDays(dateOf(to), dateOf(from))
}

export function weekdayOf(day: Day): Weekday {
  return getISODay(dateOf(day)) as Weekday
}

/** The number of the week by ISO 8601: week 1 holds the first Thursday of the year. */
export function weekNumber(day: Day): number {
  return getISOWeek(dateOf(day))
}

/** Where Intl does not say it (Firefox): the countries that begin on Sunday or Saturday, Monday everywhere else. */
const sunday = 'AG AS BD BR BS BT BW BZ CA CO DM DO ET GT GU HK HN ID IL IN JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PT PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW'.split(' ')
const saturday = 'AE AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY'.split(' ')

/** The day a week begins with where the language is spoken: Monday in Germany, Sunday in the United States. */
export function firstWeekday(locale: string): Weekday {
  const place = new Intl.Locale(locale) as Intl.Locale & { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } }
  const known = place.getWeekInfo?.() ?? place.weekInfo
  if (known) return known.firstDay as Weekday
  const region = place.maximize().region ?? ''
  return sunday.includes(region) ? 7 : saturday.includes(region) ? 6 : 1
}

const monthOf = (day: Day): number => Number(day.slice(5, 7))

/** The first day of the week, month, quarter or year a day lies in. */
export function startOf(day: Day, unit: DayUnit, first: Weekday = 1): Day {
  if (unit === 'week') return plus(day, { days: -((weekdayOf(day) - first + 7) % 7) })
  const month = unit === 'year' ? 1 : unit === 'quarter' ? monthOf(day) - ((monthOf(day) - 1) % 3) : monthOf(day)
  return `${day.slice(0, 5)}${two(month)}-01`
}

/** The last day of it. */
export function endOf(day: Day, unit: DayUnit, first: Weekday = 1): Day {
  const start = dateOf(startOf(day, unit, first))
  // On the Date, not on the text between: the month after December 9999 has none.
  const last = add(add(start, unit === 'week' ? { days: 7 } : { months: unit === 'month' ? 1 : unit === 'quarter' ? 3 : 12 }), { days: -1 })
  return last.getFullYear() > 9999 ? '9999-12-31' : dayOf(last)
}

const formats = new Map<string, Intl.DateTimeFormat>()
/** One per language and form: a month on the screen asks for 42, and making one is slow. In UTC, like `utc`: a laptop that travels keeps its days.
    Gregorian everywhere, as a Day is: in Thailand Intl writes 2569, and nobody could type it back. */
function format(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale} ${JSON.stringify(options)}`
  let known = formats.get(key)
  if (!known) formats.set(key, known = new Intl.DateTimeFormat(locale, { ...options, calendar: 'gregory', timeZone: 'UTC' }))
  return known
}
const utc = (day: Day): number => Date.parse(`${day}T12:00:00Z`)

const digits = { day: '2-digit', month: '2-digit', year: 'numeric' } as const

/** 28.12.2026, 12/28/2026: in digits, as people type it. Other forms by the options of Intl. */
export function formatDay(day: Day, locale: string, options: Intl.DateTimeFormatOptions = digits): string {
  return format(locale, options).format(utc(day))
}

/** Where the parts of a date stand and what is between them: 'dmy' and '.', 'mdy' and '/', 'ymd' and '-'. */
export function dayShape(locale: string): { order: string; separator: string } {
  const parts = format(locale, digits).formatToParts(utc('2026-12-28'))
  return {
    order: parts.filter(({ type }) => type !== 'literal').map(({ type }) => type[0]).join(''),
    separator: parts.find(({ type }) => type === 'literal')?.value ?? '/',
  }
}

/**
 * A span as short as it can be said: "December 2026" for a whole month, "2026" for a whole year,
 * "28.12.2026" for one day, else "1 – 14 Dec 2026". `short` for a whole month in a place without room: "Dec 2026".
 */
export function formatDays({ from, to }: Days, locale: string, month: 'long' | 'short' = 'long'): string {
  if (from === to) return formatDay(from, locale)
  if (from === startOf(from, 'year') && to === endOf(from, 'year')) return formatDay(from, locale, { year: 'numeric' })
  if (from === startOf(from, 'month') && to === endOf(from, 'month')) return formatDay(from, locale, { month, year: 'numeric' })
  return formatBetween({ from, to }, locale, { day: 'numeric', month: 'short', year: 'numeric' })
}

/** From one day to another in another form, by the options of Intl: "Dec 1 – 14". */
export function formatBetween({ from, to }: Days, locale: string, options: Intl.DateTimeFormatOptions): string {
  return format(locale, options).formatRange(utc(from), utc(to))
}

/** January to December. */
export function monthNames(locale: string, month: 'long' | 'short' | 'narrow' = 'long'): string[] {
  return Array.from({ length: 12 }, (_, index) => formatDay(`2026-${two(index + 1)}-01`, locale, { month }))
}

/** Seven names, beginning with `first`. */
export function weekdayNames(locale: string, weekday: 'long' | 'short' | 'narrow' = 'long', first: Weekday = 1): string[] {
  // 05.01.2026 is a Monday.
  return Array.from({ length: 7 }, (_, index) => formatDay(plus('2026-01-05', { days: first - 1 + index }), locale, { weekday }))
}

/** A time of the day without a day, '09:30', as it is written there: 09:30, 9:30 AM. */
export function formatClock(time: string, locale: string): string {
  return holdClock(format(locale, { timeStyle: 'short' }).format(Date.parse(`2026-01-01T${time}:00Z`)))
}
