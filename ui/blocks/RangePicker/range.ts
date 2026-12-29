// The model of RangePicker, without a framework: what a range of time is, its name, the two conditions
// it means for a filter, its text in an address, the range before it. A side of a range is a day
// ('2026-12-28', which belongs to the range), a moment, a time relative to now, or '' for open.
import type { RelativeTime } from '@/api/runtime'
import { dateOf, dayOf, daysBetween, endOf, formatDays, isDay, plus, startOf, today, type Day, type Days, type Weekday } from '../../dates'
import { now as clock } from '../../now'

export type TimeValue = Day | string | RelativeTime

export const calendarKeys = ['today', 'yesterday', 'thisWeek', 'lastWeek', 'last7Days', 'last30Days', 'thisMonth', 'lastMonth', 'thisQuarter', 'lastQuarter', 'thisYear', 'lastYear', 'last12Months'] as const
/** A range that moves with the calendar. The address and a saved view keep the word, not its days. */
export type CalendarKey = (typeof calendarKeys)[number]

export interface TimeRange {
  from: TimeValue
  to: TimeValue
  /** Set for a range that has a name; `from` and `to` are its days when it was chosen. */
  calendar?: CalendarKey | undefined
}

/** One quick choice: a named range, `-15m`, or a range of your own with its words. */
export type RangePreset = CalendarKey | `-${number}${'m' | 'h' | 'd' | 'w'}` | { key: string; label: string; range: TimeRange }

/** For records with a date: what people ask a list or a report for. */
export const dayPresets: readonly RangePreset[] = ['today', 'last7Days', 'last30Days', 'thisMonth', 'lastMonth', 'thisQuarter', 'thisYear']
/** For events with a time: logs, runs, measurements. */
export const logPresets: readonly RangePreset[] = ['-15m', '-1h', '-6h', '-24h', '-7d', 'today', 'yesterday']

export type Comparison = 'none' | 'previous' | 'year'
export type TimeCondition = { field: string; op: 'gte' | 'lt'; value: string | RelativeTime }
/** The translate function of vue-i18n, as far as the names need it. */
export type Translate = (key: string, named: Record<string, unknown>, plural: number) => string

/** No range: no conditions, nothing in the address; the usual start of a list. */
export const anyTime: TimeRange = { from: '', to: '' }

export function isAnyTime(range: TimeRange): boolean {
  return !range.calendar && range.from === '' && range.to === ''
}

export function relativeRange(relative: string): TimeRange {
  return { from: { relative }, to: '' }
}

/** The days a named range has on a day. "This month" ends with the month: what is due on the 31st belongs to it. */
export function calendarRange(key: CalendarKey, at: Day = today(), firstDay: Weekday = 1): TimeRange {
  const whole = (day: Day, unit: 'week' | 'month' | 'quarter' | 'year'): Days => ({ from: startOf(day, unit, firstDay), to: endOf(day, unit, firstDay) })
  const days: Record<CalendarKey, () => Days> = {
    today: () => ({ from: at, to: at }),
    yesterday: () => ({ from: plus(at, { days: -1 }), to: plus(at, { days: -1 }) }),
    thisWeek: () => whole(at, 'week'),
    lastWeek: () => whole(plus(at, { days: -7 }), 'week'),
    last7Days: () => ({ from: plus(at, { days: -6 }), to: at }),
    last30Days: () => ({ from: plus(at, { days: -29 }), to: at }),
    thisMonth: () => whole(at, 'month'),
    lastMonth: () => whole(plus(at, { months: -1 }), 'month'),
    thisQuarter: () => whole(at, 'quarter'),
    lastQuarter: () => whole(plus(at, { months: -3 }), 'quarter'),
    thisYear: () => whole(at, 'year'),
    lastYear: () => whole(plus(at, { years: -1 }), 'year'),
    last12Months: () => ({ from: plus(startOf(at, 'month'), { months: -11 }), to: endOf(at, 'month') }),
  }
  return { ...days[key](), calendar: key }
}

/** What of a range lies between two days: a named one keeps its name, for it grows with the limit. Undefined when nothing does. */
export function clipRange(range: TimeRange, min?: Day | undefined, max?: Day | undefined, now: Date = clock()): TimeRange | undefined {
  const { from, to } = range
  if ((!min && !max) || isAnyTime(range)) return range
  if ([from, to].some((side) => side !== '' && !isDay(side))) return clipMoments(range, min ? midnight(min) : undefined, max ? midnight(plus(max, { days: 1 })) : undefined, now)
  const [first, last] = [min && String(from) < min ? min : String(from), max && (to === '' || String(to) > max) ? max : String(to)]
  if ((max && first > max) || (min && last !== '' && last < min)) return undefined
  return first === from && last === to ? range : { ...range, from: first, to: last }
}

/** The same between two midnights. One that moves is kept as long as it touches what may be. */
function clipMoments(range: TimeRange, first: Date | undefined, last: Date | undefined, now: Date): TimeRange | undefined {
  const { from, to } = range
  const moves = [from, to].some((side) => typeof side !== 'string')
  const start = from === '' ? undefined : instantOf(from, now)
  const end = to === '' ? (moves ? now : undefined) : typeof to === 'string' && isDay(to) ? midnight(plus(to, { days: 1 })) : instantOf(to, now)
  if ((last && start && start >= last) || (first && end && end <= first)) return undefined
  if (moves) return range
  return { from: first && (!start || start < first) ? first.toISOString() : from, to: last && (!end || end > last) ? last.toISOString() : to }
}

/** Whether the clocks jump over a time on that day: 02:30 in the night in which summer begins. */
export function isSkipped(day: Day, time: string): boolean {
  const [hours, minutes] = time.split(':').map(Number) as [number, number]
  const at = dateOf(day)
  at.setHours(hours, minutes, 0, 0)
  return at.getHours() !== hours || at.getMinutes() !== minutes
}

export function sameRange(left: TimeRange, right: TimeRange): boolean {
  return toQuery(left) === toQuery(right)
}

const seconds: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400, w: 604800 }
const relativePattern = /^[+-](\d+[smhdw])+$/

/** The moment a time stands for: a day begins at midnight where the browser stands, '' is now. */
export function instantOf(value: TimeValue, now: Date = clock()): Date {
  if (typeof value !== 'string') {
    let offset = 0
    for (const [, amount, unit] of value.relative.matchAll(/(\d+)([smhdw])/g)) offset += Number(amount) * (seconds[unit ?? 's'] ?? 0)
    return new Date(now.getTime() + (value.relative.startsWith('+') ? offset : -offset) * 1000)
  }
  if (value === '') return now
  return isDay(value) ? midnight(value) : new Date(value)
}

/** The first moment of a day: midnight, or an hour later where the clocks skip it. */
function midnight(day: Day): Date {
  const noon = dateOf(day)
  return new Date(noon.getFullYear(), noon.getMonth(), noon.getDate())
}

/** The days a range covers, for a column of dates, a chart, or rows in the browser; an open side is missing. */
export function rangeToDays(range: TimeRange, now: Date = clock()): Partial<Days> {
  if (isAnyTime(range)) return {}
  const relative = typeof range.from !== 'string'
  const day = (value: TimeValue, before = 0): Day => (typeof value === 'string' && isDay(value) ? value : dayOf(new Date(instantOf(value, now).getTime() - before)))
  return {
    ...(range.from === '' ? {} : { from: day(range.from) }),
    // A moment is where the range ends, so midnight belongs to the day before it. "The last 6 hours" end today.
    ...(range.to !== '' ? { to: day(range.to, 1) } : relative ? { to: dayOf(now) } : {}),
  }
}

/**
 * The conditions a page adds to its filter: `field >= from` and `field < to`. A day is taken whole: until the 31st means
 * before the 1st. A relative time stays relative, so the server keeps it moving. An open side has no condition.
 */
export function rangeToConditions(field: string, range: TimeRange): TimeCondition[] {
  const conditions: TimeCondition[] = []
  if (range.from !== '') conditions.push({ field, op: 'gte', value: wire(range.from) })
  if (range.to !== '') conditions.push({ field, op: 'lt', value: wire(typeof range.to === 'string' && isDay(range.to) ? plus(range.to, { days: 1 }) : range.to) })
  return conditions
}
const wire = (value: TimeValue): string | RelativeTime => (typeof value === 'string' && isDay(value) ? midnight(value).toISOString() : value)

// ---- names ----
const units: Record<string, string> = { m: 'Minutes', h: 'Hours', d: 'Days', w: 'Weeks' }
const single = (value: TimeValue): [number, string] | undefined => {
  const match = typeof value === 'string' ? null : /^-(\d+)([mhdw])$/.exec(value.relative)
  return match ? [Number(match[1]), units[match[2]!]!] : undefined
}

function sideLabel(value: TimeValue, t: Translate, locale: string): string {
  const relative = single(value)
  if (relative) return t(`ui.ago${relative[1]}`, { n: relative[0] }, relative[0])
  if (typeof value !== 'string') return value.relative
  if (isDay(value)) return formatDays({ from: value, to: value }, locale)
  return new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value))
}

/** "This month", "Last 15 minutes", "December 2026" (`short`: "Dec 2026"), "Dec 1 – 14, 2026", "From 12/01/2026", "Until 06/30/2026". */
export function labelOf(range: TimeRange, t: Translate, locale: string, month: 'long' | 'short' = 'long'): string {
  if (range.calendar === 'last7Days' || range.calendar === 'last30Days') return t('ui.lastDays', { n: range.calendar === 'last7Days' ? 7 : 30 }, 7)
  if (range.calendar) return t(`ui.${range.calendar}`, {}, 1)
  if (isAnyTime(range)) return t('ui.anyTime', {}, 1)
  const { from, to } = range
  const relative = single(from)
  if (relative && to === '') return t(`ui.last${relative[1]}`, { n: relative[0] }, relative[0])
  if (from === '') return t('ui.untilTime', { time: sideLabel(to, t, locale) }, 1)
  if (to === '') return t('ui.fromTime', { time: sideLabel(from, t, locale) }, 1)
  if (typeof from === 'string' && typeof to === 'string') {
    if (isDay(from) && isDay(to)) return formatDays({ from, to }, locale, month)
    // One day is said once: "12/28/26, 10:00 – 12:00".
    return new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }).formatRange(instantOf(from), instantOf(to))
  }
  return t('ui.timeToTime', { from: sideLabel(from, t, locale), to: sideLabel(to, t, locale) }, 1)
}

// ---- the text in an address: `today`, `-7d`, `2026-12-01..2026-12-14`, `..2026-06-30` ----
export function toQuery(range: TimeRange): string {
  if (range.calendar) return range.calendar
  if (isAnyTime(range)) return ''
  const side = (value: TimeValue): string => (typeof value === 'string' ? value : value.relative)
  return range.to === '' && typeof range.from !== 'string' ? range.from.relative : `${side(range.from)}..${side(range.to)}`
}

/** The range an address names; undefined when it names none. `any` is one without a beginning and an end. */
export function fromQuery(text: unknown, at: Day = today(), firstDay: Weekday = 1): TimeRange | undefined {
  if (typeof text !== 'string' || text === '') return undefined
  if (text === 'any') return { ...anyTime }
  const key = calendarKeys.find((known) => known === text)
  if (key) return calendarRange(key, at, firstDay)
  if (relativePattern.test(text)) return relativeRange(text)
  const sides = text.split('..').map((side): TimeValue | undefined => (side === '' || isDay(side) ? side : relativePattern.test(side) ? { relative: side } : /^\d{4}-\d\d-\d\dT/.test(side) && !Number.isNaN(Date.parse(side)) ? side : undefined))
  const [from, to] = sides
  if (sides.length !== 2 || from === undefined || to === undefined || (from === '' && to === '')) return undefined
  return inOrder({ from, to })
}

/** From December to March is a slip of the hand: the earlier day begins. */
export function inOrder(range: TimeRange): TimeRange {
  const { from, to } = range
  return from !== '' && to !== '' && instantOf(from) > instantOf(to) ? { from: to, to: from } : range
}

// ---- the range before and after ----
/** All days of a name, also where a limit has cut some off: the one before "this month" is a month, on the 10th as well. */
function whole(range: TimeRange): TimeRange {
  const { from, to, calendar = '' } = range
  if (typeof from !== 'string' || typeof to !== 'string' || !isDay(from) || !isDay(to)) return range
  const unit = /(Month|Quarter|Year)$/.exec(calendar)?.[1]?.toLowerCase() as 'month' | 'quarter' | 'year' | undefined
  if (unit) return { from: startOf(from, unit), to: endOf(to, unit) }
  if (calendar === 'last12Months') return { from: plus(startOf(to, 'month'), { months: -11 }), to: endOf(to, 'month') }
  return calendar.endsWith('Week') ? { from, to: plus(from, { days: 6 }) } : range
}

/** The same length further on or back: the month before a month, the seven days before seven days. Undefined for a range with an open or a moving side. */
export function shiftRange(range: TimeRange, by: number): TimeRange | undefined {
  const { from, to } = whole(range)
  if (typeof from !== 'string' || typeof to !== 'string' || !isDay(from) || !isDay(to)) return undefined
  if (from === startOf(from, 'month') && to === endOf(to, 'month')) {
    const months = (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7)) + 1
    return { from: plus(from, { months: by * months }), to: endOf(plus(startOf(to, 'month'), { months: by * months }), 'month') }
  }
  const days = by * (daysBetween(from, to) + 1)
  return { from: plus(from, { days }), to: plus(to, { days }) }
}

/** What a range is compared with: the one before it, or the same days a year earlier. */
export function comparedRange(range: TimeRange, comparison: Comparison): TimeRange | undefined {
  if (comparison === 'none') return undefined
  if (comparison === 'previous') return shiftRange(range, -1)
  const { from, to } = whole(range)
  if (typeof from !== 'string' || typeof to !== 'string' || !isDay(from) || !isDay(to)) return undefined
  const year = { years: -1 }
  // Whole months end where the month ended then; one day stays one day.
  const months = from === startOf(from, 'month') && to === endOf(to, 'month')
  return { from: plus(from, year), to: months ? endOf(plus(startOf(to, 'month'), year), 'month') : plus(to, year) }
}
