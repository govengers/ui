// The facts of a record as people here read them: "26 Jan", "40 pcs", "EUR 186.00", "Assembly".
// say() fills a message with them; every sentence of the application that has a figure goes through it.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatCurrency, formatNumber, formatTime } from '../../../../ui/format'
import { ops, type Op, type Unit } from './data/model'

export type Facts = Readonly<Record<string, string | number | undefined>>
export interface Words {
  /** "26 Jan": the year is this one everywhere, so nobody has to read it. */
  day: (date: string) => string
  /** "Tue 26 Jan". */
  weekday: (date: string) => string
  time: (moment: string) => string
  money: (amount: number) => string
  /** "96 m", "40 pcs", "1 pc". */
  quantity: (amount: number, unit: string) => string
  /** The unit alone, for a field that has the number: "pcs". */
  unit: (unit: string) => string
  /** "SO-4121, SO-4125 and SO-4127". */
  list: (words: readonly string[]) => string
  /** One fact by its name, ready to read. */
  fact: (name: string, value: string | number | undefined, unit?: string | number) => string
  /** A message with the facts in it, ready to read; `count` picks the plural and fills {n}. */
  say: (key: string, facts?: Facts, count?: number) => string
}

/** Which form of the plural an amount takes: "1 hour", "0.8 hours", "2.5 hours". */
export const formOf = (amount: number): number => (amount === 1 ? 1 : 2)

const isDate = (value: string | number): boolean => typeof value === 'string' && /^\d{4}-\d\d-\d\dT/.test(value)
const isOp = (value: string | number): boolean => ops.includes(value as Op)
const moneyKeys = new Set(['amount', 'total', 'cost', 'freight', 'more'])
const countKeys = new Set(['quantity', 'rest', 'least', 'before'])

/** How a page asks for a message; the news behind the bell are written without one (world/notices.ts). */
type Say = (key: string, facts?: Readonly<Record<string, unknown>>, count?: number) => string

export function useWords(): ComputedRef<Words> {
  const { t, locale } = useI18n()
  return computed(() => wordsIn((key, facts = {}, count) => (count === undefined ? t(key, facts) : t(key, facts, count)), locale.value))
}

export function wordsIn(t: Say, locale: string): Words {
  // A day and its month stay in one line.
  const format = (options: Intl.DateTimeFormatOptions) => (date: string) => new Intl.DateTimeFormat(locale, options).format(new Date(date)).replaceAll(' ', '\u00a0')
  const words: Words = {
    day: format({ day: 'numeric', month: 'short' }),
    weekday: format({ weekday: 'short', day: 'numeric', month: 'short' }),
    time: (moment) => formatTime(moment, locale),
    money: (amount) => formatCurrency(amount, locale, 'EUR'),
    quantity: (amount, unit) => t(`erp.unit.${unit === 'pcs' && amount === 1 ? 'pc' : unit as Unit}`, { n: formatNumber(amount, locale) }),
    unit: (unit) => t(`erp.unit.${unit as Unit}`, { n: '' }).trim(),
    list: (all) => new Intl.ListFormat(locale, { type: 'conjunction' }).format(all),
    fact(name, value, unit) {
      if (value === undefined) return ''
      if (name === 'since') return words.time(String(value))
      if (isDate(value)) return words.day(String(value))
      if (isOp(value)) return t(`erp.op.${value}`)
      if (name === 'pause') return t(`erp.production.at.pauses.${value}`)
      if (moneyKeys.has(name) && typeof value === 'number') return words.money(value)
      // What a server refuses with comes as text, figures too.
      if (countKeys.has(name) && value !== '' && Number.isFinite(Number(value))) return words.quantity(Number(value), typeof unit === 'string' ? unit : 'pcs')
      return typeof value === 'number' ? formatNumber(value, locale) : value
    },
    say(key, facts = {}, count) {
      const ready = Object.fromEntries(Object.entries(facts).map(([name, value]) => [name, words.fact(name, value, facts['unit'])]))
      const said = count === undefined ? t(key, ready) : t(key, { ...ready, n: formatNumber(count, locale) }, count)
      // "26. Jan." at the end of a sentence has its full stop already.
      return said.replaceAll('..', '.')
    },
  }
  return words
}
