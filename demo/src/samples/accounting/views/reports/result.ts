// The rows of profit and loss as the table shows them: groups that open to their accounts, the month in
// question beside the two before it, the change, the year so far. Costs stand below zero, so that every
// column adds up to its result.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useColumns } from '../../../../../../ui/blocks/ColumnsPicker/columns'
import { firstMonth, runningMonth } from '../../parts/period'
import { useWords } from '../../parts/words'
import { addMonths } from '../../rules/money'
import { monthsOf, resultTable, type ResultRow } from '../../rules/result'
import { result } from '../../state/derived'
import { reading } from '../../state/start'

export type FigureKey = 'second' | 'first' | 'month' | 'change' | 'total' | 'average' | 'share'
export interface Row {
  key: string
  /** The account; a group and the result have none. */
  no?: string
  name: string
  /** In cents; `share` in hundredths. Undefined where there is no such month in the books. */
  figures: Partial<Record<FigureKey, number>>
  children?: Row[]
}
/** The month a column stands for, and the year where it adds up or averages the months of one. */
export const periodOfColumn = (key: string, month: string): string | undefined => ({ month, first: addMonths(month, -1), second: addMonths(month, -2), total: month.slice(0, 4), average: month.slice(0, 4) })[key]

export function useResultRows(month: () => string) {
  const { t } = useI18n()
  const { account, month: nameOf, monthShort } = useWords()
  const inBooks = (id: string): boolean => id >= firstMonth()
  /** Half a month against a whole one says nothing. */
  const ended = computed(() => month() < runningMonth())
  const shown = computed(() => [addMonths(month(), -2), addMonths(month(), -1), month()])
  /** The year up to the month; what has not ended does not count for the average. */
  const over = computed(() => monthsOf(month().slice(0, 4), month()).filter(inBooks))
  const past = computed(() => over.value.filter((id) => id < runningMonth()))
  const table = computed(() => resultTable(result.value, shown.value, over.value, past.value))

  const figuresOf = ({ months: [second = 0, first = 0, now = 0], total, average }: ResultRow): Row['figures'] => {
    const income = table.value.groups.find(({ key }) => key === 'Revenue')?.months[2] ?? 0
    return {
      month: now, total, average,
      ...(inBooks(shown.value[0]!) ? { second } : {}),
      ...(inBooks(shown.value[1]!) ? { first, ...(ended.value ? { change: now - first } : {}) } : {}),
      ...(income === 0 ? {} : { share: now / income }),
    }
  }
  const rows = computed((): Row[] => (reading.value === 'loading' ? [] : table.value.groups.map((group) => ({
    key: group.key, name: t(`accounting.reports.group.${group.key}`), figures: figuresOf(group),
    children: group.accounts.map((row) => ({ key: row.key, no: row.key, name: account(row.key), figures: figuresOf(row) })),
  }))))
  const sums = computed((): Row => ({ key: 'result', name: t('accounting.reports.result'), figures: figuresOf(table.value.result) }))

  const end = { align: 'end' as const, hideOnPhone: true }
  const choice = useColumns(() => [
    { key: 'name', label: t('accounting.reports.column.name'), required: true },
    ...(inBooks(shown.value[0]!) ? [{ key: 'second', label: nameOf(shown.value[0]!), ...end, width: '8.5rem', from: 62 }] : []),
    ...(inBooks(shown.value[1]!) ? [{ key: 'first', label: nameOf(shown.value[1]!), ...end, width: '8.5rem', ...(ended.value ? { from: 44 } : {}) }] : []),
    { key: 'month', label: nameOf(month()), align: 'end' as const, phone: 'figure' as const, required: true, width: '8.5rem' },
    ...(inBooks(shown.value[1]!) && ended.value ? [{ key: 'change', label: t('accounting.reports.column.change'), ...end, width: '8.5rem' }] : []),
    // In the first month of a year it would say the same as the month beside it.
    ...(over.value.length > 1 ? [{ key: 'total', label: t('accounting.reports.column.total', { from: monthShort(over.value[0]!), to: monthShort(month()) }), ...end, width: '9rem', from: 52 }] : []),
    // Over the months that have ended, which are not always those of the column beside it.
    { key: 'average', label: past.value.length < 2 ? t('accounting.reports.column.average') : t('accounting.reports.column.averageOf', { from: monthShort(past.value[0]!), to: monthShort(past.value.at(-1)!) }), ...end, width: '10rem', optional: true },
    { key: 'share', label: t('accounting.reports.column.share'), ...end, width: '8.5rem', optional: true },
  ], { storageKey: 'strazze.result.columns' })
  return { rows, sums, choice }
}
