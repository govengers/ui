// A period of the books: a month, a quarter or a year as a whole. It is a text that sorts, fits into
// an address and says what it is. A year may begin in another month than January: `starts` is that
// month, and 2026 is then the year that begins in it.
import { endOf, formatDay, monthNames, plus, type Day, type Days } from '../../dates'

/** `2026-11`, `2026-Q4` or `2026`. */
export type Period = string
export type PeriodKind = 'month' | 'quarter' | 'year'
export type Comparison = 'none' | 'previous' | 'year'

/** What is to be known about a period: filed, still open, due on Thursday. */
export interface PeriodMark {
  label: string
  /** Nothing can be changed in it any more: it carries a lock. It can still be opened. */
  closed?: boolean | undefined
  /** For a period that waits for somebody: a dot. */
  tone?: 'success' | 'warning' | 'danger' | 'info' | undefined
}

/** The translate function of vue-i18n, as far as the names need it. */
type Translate = (key: string, named: Record<string, unknown>) => string

const shape = /^([1-9]\d{3})(?:-(?:(0[1-9]|1[0-2])|Q([1-4])))?$/

/** For what comes from outside: an address, a stored view. */
export function isPeriod(value: unknown): value is Period {
  return typeof value === 'string' && shape.test(value)
}

/** What a mark says to those who do not see the ground or the lock: its words, and that the period is closed. */
export function wordsOf(mark: PeriodMark | undefined, t: Translate): string[] {
  const closed = t('ui.periodClosed', {})
  return mark ? [mark.label, ...(mark.closed && mark.label !== closed ? [closed] : [])] : []
}

export function kindOf(period: Period): PeriodKind {
  return period.length === 4 ? 'year' : period.includes('Q') ? 'quarter' : 'month'
}

/** The period a day falls in. */
export function periodOf(day: Day, kind: PeriodKind, starts = 1): Period {
  if (kind === 'month') return day.slice(0, 7)
  const moved = plus(`${day.slice(0, 7)}-01`, { months: 1 - starts })
  return kind === 'year' ? moved.slice(0, 4) : `${moved.slice(0, 4)}-Q${Math.ceil(Number(moved.slice(5, 7)) / 3)}`
}

/** Its first and its last day; both belong to it. */
export function daysOf(period: Period, starts = 1): Days {
  const [, year, month, quarter] = shape.exec(period) ?? []
  const from = plus(`${year}-01-01`, { months: month ? Number(month) - 1 : starts - 1 + 3 * (Number(quarter ?? 1) - 1) })
  return { from, to: endOf(plus(from, { months: month ? 0 : quarter ? 2 : 11 }), 'month') }
}

/** The one before is -1, the one after 1. */
export function shiftPeriod(period: Period, by: number): Period {
  // The names of quarters and years go on in the same steps, whatever month a year begins in.
  return periodOf(plus(daysOf(period).from, { months: by * { month: 1, quarter: 3, year: 12 }[kindOf(period)] }), kindOf(period))
}

/** What a period is compared with: the one before it, or the same one a year earlier. With `min`, the first period there is,
    nothing where the books do not reach back that far: a quarter that is only half there is no measure. */
export function comparedPeriod(period: Period, comparison: Comparison, { min, starts = 1 }: { min?: Period | undefined; starts?: number } = {}): Period | undefined {
  if (comparison === 'none') return undefined
  const other = shiftPeriod(period, comparison === 'previous' ? -1 : -{ month: 12, quarter: 4, year: 1 }[kindOf(period)])
  return min && daysOf(other, starts).from < daysOf(min, starts).from ? undefined : other
}

/** The months of a year in their order. */
export function monthsOf(year: Period, starts = 1): Period[] {
  return Array.from({ length: 12 }, (_, index) => plus(daysOf(year, starts).from, { months: index }).slice(0, 7))
}

/** "2026", or "2026/27" for one that begins in April. */
export function yearName(year: Period, starts = 1): string {
  return starts === 1 ? year.slice(0, 4) : `${year.slice(0, 4)}/${String(Number(year.slice(0, 4)) + 1).slice(2)}`
}

/** "November 2026", "Q4 2026", "2026"; `short` for a place without room: "Nov 2026". */
export function labelOf(period: Period, t: Translate, locale: string, { starts = 1, short = false }: { starts?: number; short?: boolean } = {}): string {
  const kind = kindOf(period)
  if (kind === 'month') return formatDay(`${period}-01`, locale, { month: short ? 'short' : 'long', year: 'numeric' })
  return kind === 'year' ? yearName(period, starts) : t('ui.quarterOf', { n: period.slice(-1), year: yearName(period, starts) })
}

/** The longest name a neighbour of this period can have: a button of its width stands still while somebody steps. */
export function longestLabel(period: Period, t: Translate, locale: string, options: { starts?: number; short?: boolean } = {}): string {
  if (kindOf(period) !== 'month') return labelOf(period, t, locale, options)
  const names = monthNames(locale, options.short ? 'short' : 'long')
  const longest = names.reduce((best, name, index) => (name.length > names[best]!.length ? index : best), 0)
  return labelOf(`${period.slice(0, 4)}-${String(longest + 1).padStart(2, '0')}`, t, locale, options)
}
