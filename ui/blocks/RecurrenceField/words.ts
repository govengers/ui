// A rule in one sentence: "Every weekday at 09:30", "On the 1st of every month", "Every 2 weeks on Friday".
import { dayFrom, endOf, formatClock, formatDay, weekdayNames, type Day } from '../../dates'
import { isComplete, isWeekdays, type Recurrence, type RuleDay } from './recurrence'

/** The translate function of vue-i18n, as far as the sentence needs it. */
export type Translate = (key: string, named: Record<string, unknown>, plural?: number) => string

const endings: Record<string, string> = { one: 'st', two: 'nd', few: 'rd', other: 'th' }
/** 1st, 22nd; with a full stop where English is not spoken. */
export function ordinal(n: number, locale: string): string {
  return locale.startsWith('en') ? `${n}${endings[new Intl.PluralRules(locale, { type: 'ordinal' }).select(n)]}` : `${n}.`
}

const list = (items: string[], locale: string): string => new Intl.ListFormat(locale).format(items)
const byDay = (left: RuleDay, right: RuleDay): number => (typeof left === 'number' ? left : 40 + left.nth) - (typeof right === 'number' ? right : 40 + right.nth)

/** "the 1st", "the last day", "the last Friday". */
function dayOfMonth(day: RuleDay, t: Translate, locale: string): string {
  if (day === 31) return t('ui.ruleLastDay', {})
  if (typeof day === 'number') return t('ui.ruleNth', { nth: ordinal(day, locale) })
  return t('ui.ruleNthWeekday', { nth: day.nth === -1 ? t('ui.ruleLast', {}) : ordinal(day.nth, locale), weekday: weekdayNames(locale)[day.weekday - 1] })
}
/** "December 31", "the last day of February", "the last Friday of November". */
function dayOfYear(day: RuleDay, month: number, t: Translate, locale: string): string {
  // 2024 has a 29th of February.
  const date = typeof day === 'number' ? dayFrom(2024, month, day) : undefined
  if (date && (month !== 2 || date !== endOf(date, 'month'))) return t('ui.ruleDate', { date: formatDay(date, locale, { day: 'numeric', month: 'long' }) })
  return t('ui.ruleOfMonth', { day: dayOfMonth(typeof day === 'number' ? 31 : day, t, locale), month: formatDay(`2024-${String(month).padStart(2, '0')}-01`, locale, { month: 'long' }) })
}

/** Empty while the rule is not complete. With `today` it says from when it holds, as long as that lies ahead. */
export function recurrenceText(rule: Recurrence, t: Translate, locale: string, { today, off = false }: { today?: Day | undefined; off?: boolean | undefined } = {}): string {
  if (!isComplete(rule)) return ''
  const { every, interval: n = 1, times, from, until, count } = rule
  const days = [...rule.days].sort(byDay)
  /** Each once, whatever a stored rule holds. */
  const once = (names: string[]): string => list([...new Set(names)], locale)
  const plain: Record<Recurrence['every'], () => string> = {
    day: () => t('ui.ruleDay', { n }, n),
    week: () => n === 1 && isWeekdays(rule) ? t('ui.ruleWeekday', {}) : n === 1 && days.length === 7 ? t('ui.ruleDay', { n }, 1) : t('ui.ruleWeek', { n, days: list(days.map((day) => weekdayNames(locale)[Number(day) - 1]!), locale) }, n),
    month: () => t('ui.ruleMonth', { n, days: once(days.map((day) => dayOfMonth(day, t, locale))) }, n),
    year: () => t('ui.ruleYear', { n, days: once(days.map((day) => dayOfYear(day, rule.month ?? 1, t, locale))) }, n),
  }
  let text = plain[every]()
  if (times.length > 0) text = t('ui.ruleAt', { rule: text, times: list([...times].sort().map((time) => formatClock(time, locale)), locale) })
  if (from && today && from > today) text = t('ui.ruleFrom', { rule: text, day: formatDay(from, locale) })
  if (until) text = t('ui.ruleUntil', { rule: text, day: formatDay(until, locale) })
  if (count) text = t('ui.ruleTimes', { rule: text, n: count }, count)
  return off ? t('ui.ruleOff', { rule: text }) : text
}
