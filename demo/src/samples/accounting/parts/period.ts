// What a month is, for every PeriodPicker: filed and since when, due and on which day, or still running.
import { useI18n } from 'vue-i18n'
import type { Period, PeriodMark } from '../../../../../ui/blocks/PeriodPicker/period'
import { kindOf } from '../../../../../ui/blocks/PeriodPicker/period'
import { addMonths, monthOf } from '../rules/money'
import { vatDueOf } from '../rules/vat'
import { books, today } from '../state/books'
import { useWords } from './words'

export const runningMonth = (): string => monthOf(today())
/** The first month in the books. */
export const firstMonth = (): string => Object.keys(books.periods).sort()[0] ?? runningMonth()
/** The month people work on: the one before this, whose return falls due next. Books that begin today have only this one. */
export const workingMonth = (): string => [addMonths(runningMonth(), -1), firstMonth()].sort().at(-1)!

export function usePeriodMarks(): (period: Period) => PeriodMark | undefined {
  const { t } = useI18n()
  const { date } = useWords()
  return (period) => {
    const known = kindOf(period) === 'month' ? books.periods[period] : undefined
    if (known === undefined || period > runningMonth()) return undefined
    if (known.state === 'filed') return { label: t('accounting.vat.marks.filed', { date: date(known.filedAt ?? '') }), closed: true }
    if (period === runningMonth()) return { label: t('accounting.vat.marks.running') }
    return { label: t('accounting.vat.marks.due', { date: date(vatDueOf(period)) }), tone: 'warning' }
  }
}
