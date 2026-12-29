// What a report does not hold yet: bank lines nobody has assigned and bills nobody has checked, each with
// the way to it. In the words of the period it is asked for, and of the months of its year before it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { daysOf, kindOf, labelOf } from '../../../../../../ui/blocks/PeriodPicker/period'
import { placeOf } from '../../parts/places'
import { useWords } from '../../parts/words'
import { sum } from '../../rules/money'
import { monthsOf } from '../../rules/result'
import type { Bill, Line } from '../../rules/types'
import { linkTo } from '../../routes'
import { books } from '../../state/books'
import { toCheck } from '../../state/derived'
import { reading } from '../../state/start'

function missingIn(period: string): { lines: Line[]; bills: Bill[] } {
  const { from, to } = daysOf(period)
  const inside = ({ date }: { date: string }): boolean => date >= from && date <= to
  return { lines: Object.values(books.lines).filter((line) => !line.placed && inside(line)), bills: toCheck.value.filter((bill) => bill.duplicateOf === undefined && inside(bill)) }
}

export function useMissing(period: () => string) {
  const { t } = useI18n()
  const { money, month: nameOf, locale } = useWords()

  return computed(() => {
    const { lines, bills } = missingIn(period())
    if (reading.value === 'loading') return undefined
    const [open, unchecked] = [lines.length, bills.length]
    const single = kindOf(period()) === 'month'
    const list = (parts: readonly string[]): string => new Intl.ListFormat(locale.value).format(parts)
    /** Months of the same year before this one: the figures of the year hold them, too. */
    const earlier = single ? monthsOf(period().slice(0, 4), period()).filter((month) => month < period() && missingIn(month).lines.length + missingIn(month).bills.length > 0) : []
    if (open + unchecked + earlier.length === 0) return undefined
    const both = open > 0 && unchecked > 0
    const waits = [
      ...(open > 0 ? [{ what: t('accounting.reports.missing.lines', { n: open }, open), to: linkTo('bank'), action: t(`accounting.reports.missing.${both ? 'lineOf' : 'toBank'}`, open) }] : []),
      ...(unchecked > 0 ? [{ what: t('accounting.reports.missing.bills', { n: unchecked, amount: money(sum(bills.map(({ net }) => net))) }, unchecked), to: placeOf.bills(bills[0]!.id), action: t(`accounting.reports.missing.${both ? 'billOf' : 'toBills'}`, unchecked) }] : []),
    ]
    const what = list(waits.map((wait) => wait.what))
    return {
      waits, earlier: list(earlier.map(nameOf)), months: earlier.length,
      /** Of the month, whose result still changes. */
      text: waits.length === 0 ? '' : t('accounting.reports.missing.text', { what, month: nameOf(period()) }, open + unchecked),
      /** Of any period, over a list of accounts. */
      here: waits.length === 0 ? undefined : t('accounting.reports.missing.here', { what, period: single ? nameOf(period()) : labelOf(period(), t, locale.value) }, open + unchecked),
    }
  })
}
