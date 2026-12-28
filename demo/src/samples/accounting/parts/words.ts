// Amounts, dates, accounts and reasons as this application writes them. Cents in, text out; the only
// place where an amount gets its point.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatNumber } from '../../../../../ui/format'
import { addMonths, daysBetween } from '../rules/money'
import type { Bill, Entry, Note, Person } from '../rules/types'
import { books, Refused, today } from '../state/books'
import type { Say } from '../state/reason'

/** Which named values of a reason or a refusal are cents, days, months, accounts. */
const cents = new Set(['amount', 'less', 'open', 'rest', 'should', 'first', 'second', 'before', 'now', 'more'])
const dayFields = new Set(['date'])

export function useWords() {
  const { t, te, locale } = useI18n()

  /** 1,754.66 with a real minus sign. `signed` for a difference: +2,332.40. */
  const money = (amount: number, { signed = false } = {}): string =>
    formatNumber(amount / 100, locale.value, { minimumFractionDigits: 2, maximumFractionDigits: 2, ...(signed ? { signDisplay: 'exceptZero' } : {}) }).replace('-', '\u2212')
  /** The seed's "1,000 pcs" in the language of the page: 1.000 Stk. */
  const unit = (id: string): string => {
    const [, pack, word = id] = /^([\d,]+) (.+)$/.exec(id) ?? []
    return [pack && formatNumber(Number(pack.replace(',', '')), locale.value), te(`accounting.unit.${word}`) ? t(`accounting.unit.${word}`) : word].filter(Boolean).join(' ')
  }
  /** 17,413: an amount the form takes in whole euros. */
  const euros = (amount: number): string => formatNumber(Math.trunc(amount / 100), locale.value).replace('-', '\u2212')
  /** 1,000 pcs, and 4 × 500 pcs where the unit is a pack. */
  const quantity = ({ qty, unit: of }: { qty: number; unit: string }): string => `${formatNumber(qty, locale.value)} ${/^\d/.test(of) ? '\u00D7 ' : ''}${unit(of)}`
  /** DK: Denmark */
  const country = (code: string): string => new Intl.DisplayNames(locale.value, { type: 'region' }).of(code) ?? code
  /** 24.11.2026: the way a bank statement in this country writes it, in both languages. */
  const date = (day: string): string => day.slice(0, 10).split('-').reverse().join('.')
  /** 24.11. */
  const shortDate = (day: string): string => `${day.slice(8, 10)}.${day.slice(5, 7)}.`
  /** 07:10 */
  const time = (moment: string): string => moment.slice(11, 16)
  const monthText = (month: string, options: Intl.DateTimeFormatOptions): string => new Intl.DateTimeFormat(locale.value, options).format(new Date(`${month}-15T12:00`))
  /** November */
  const month = (id: string): string => monthText(id, { month: 'long' })
  /** November 2026 */
  const monthYear = (id: string): string => monthText(id, { month: 'long', year: 'numeric' })
  /** Nov */
  const monthShort = (id: string): string => monthText(id, { month: 'short' })
  const weekday = (day: string): string => new Intl.DateTimeFormat(locale.value, { weekday: 'long' }).format(new Date(`${day}T12:00`))
  /** "67 days late", "today", "tomorrow", "Thursday", then the date. */
  const due = (day: string): string => {
    const days = daysBetween(today(), day)
    if (days < 0) return t('accounting.late.days', { n: -days }, -days)
    if (days <= 1) return t(days === 0 ? 'accounting.late.today' : 'accounting.late.tomorrow')
    return days < 7 ? weekday(day) : date(day)
  }

  const accountName = (no: string): string => (te(`accounting.accounts.${no}`) ? t(`accounting.accounts.${no}`) : no)
  /** 1200 Bank */
  const account = (no: string): string => `${no} ${accountName(no)}`
  const person = (id: Person): string => t(`accounting.people.${id}`)
  /** What a bill or a slip is about: "Cotton board, 12 packs". */
  const about = ({ id, text, reading }: Pick<Bill, 'id' | 'text' | 'reading'>): string => {
    const key = `accounting.bills.about.${reading?.from === 'upload' ? 'upload' : id}`
    return te(key) ? t(key) : text
  }
  /** How a bill came in: "by mail on 03.12.2026", and `short` "by mail, 03.12.". */
  const came = ({ date: day, reading }: Pick<Bill, 'date' | 'reading'>, short = false): string => {
    const arrived = reading?.arrived ?? day
    return t(`accounting.bills.${short ? 'arrived' : 'came'}.${reading?.from ?? 'none'}`, { date: short ? shortDate(arrived) : date(arrived) })
  }
  const said = (note: Note): string => (note.key === undefined ? note.text : t(`accounting.said.${note.key}`))

  /** Where an entry comes from, as the column "Document" says it. */
  const source = (entry: Entry): string => t(`accounting.source.${entry.reverses ? 'reversal' : entry.source}`, {
    number: entry.source === 'bill' ? (books.bills[entry.of]?.no ?? entry.of) : entry.of,
    of: shortDate(books.entries[entry.of]?.date ?? entry.date),
  })

  const named = (values: Record<string, string | number> = {}): Record<string, string | number> => Object.fromEntries(Object.entries(values).map(([key, value]) => [
    key,
    cents.has(key) && typeof value === 'number' ? money(value)
      : dayFields.has(key) ? date(String(value))
        : key === 'month' ? month(String(value))
          : key === 'account' ? account(String(value))
            : key === 'unit' ? t(`accounting.bills.unit.${value}`) : value,
  ]))
  /** A reason or a proposal in words: `say('accounting.bank.reason', reasonOf(line))`. */
  const say = (under: string, { key, named: values }: Say): string => {
    const count = values?.['times'] ?? values?.['count']
    return typeof count === 'number' ? t(`${under}.${key}`, named(values), count) : t(`${under}.${key}`, named(values))
  }
  /** Why a command was refused, as a sentence. */
  const refusal = ({ reason, named: values }: Refused): string => say('accounting.refused', {
    key: reason,
    named: { ...values, ...(reason === 'filedDate' ? { next: date(`${addMonths(String(values['month']), 1)}-01`) } : {}) },
  })

  return { money, euros, unit, quantity, country, date, shortDate, time, month, monthYear, monthShort, weekday, due, account, accountName, person, said, source, say, refusal, about, came, locale: computed(() => locale.value) }
}
export type Words = ReturnType<typeof useWords>
