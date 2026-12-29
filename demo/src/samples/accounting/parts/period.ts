// What a month is, for every PeriodPicker: filed and since when, due and on which day, or still running.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import type { Period, PeriodKind, PeriodMark } from '../../../../../ui/blocks/PeriodPicker/period'
import { daysOf, isPeriod, kindOf } from '../../../../../ui/blocks/PeriodPicker/period'
import { addMonths, monthOf } from '../rules/money'
import { resultGroups } from '../rules/result'
import { vatDueOf } from '../rules/vat'
import { accounts } from '../seed'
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

/** The day the previous software handed over its balances; there is none in books that began here. */
export const takenOver = (): string => books.entries['opening']?.date ?? ''

/** What an account held at the end of a day before the previous software handed over its balances: that is in no entry. Costs and revenue came month by month, and the account that stands against them with them. */
export const isBeforeBalance = (no: string, day: string): boolean => {
  const known = accounts.find((account) => account.no === no)
  return known !== undefined && ![...resultGroups, 'Carried forward'].includes(known.group) && day < takenOver()
}

/** The last day of a period there can be entries on: today, while it runs. */
export const lastDayIn = (period: Period): string => [daysOf(period).to, today()].sort()[0]!

/** `?period=2026-11` of a page that asks what was in it, and what it means for the books. Without one, or with a kind the page does not know, the month people work on. */
export function useBookPeriod(kinds: () => readonly PeriodKind[]) {
  const route = useRoute()
  const router = useRouter()
  const asked = computed(() => String(route.query['period'] ?? ''))
  const period = computed(() => {
    if (!isPeriod(asked.value)) return workingMonth()
    if (kinds().includes(kindOf(asked.value))) return asked.value
    // From a quarter or a year to a page of months: the one people work on, when it is in there, else its last.
    const { from, to } = daysOf(asked.value)
    return workingMonth() >= monthOf(from) && workingMonth() <= monthOf(to) ? workingMonth() : monthOf(to)
  })
  const days = computed(() => daysOf(period.value))
  return {
    period, days,
    /** There are books for some of it. */
    known: computed(() => monthOf(days.value.to) >= firstMonth() && monthOf(days.value.from) <= runningMonth()),
    /** The previous software handed over totals and, at their end, the balances: only after that are there single entries. */
    detailed: computed(() => takenOver() < days.value.from),
    /** An open entry belongs to the period it was opened in. */
    go: (to: Period): void => void router.replace({ query: { ...route.query, entry: undefined, period: to === workingMonth() ? undefined : to } }),
  }
}
