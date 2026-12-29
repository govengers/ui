// What to look at before the return goes out, each with the way to the place that settles it. Lines
// that are not reconciled stop it, because then the figures are wrong; a bill or a question is said and does not.
import { useI18n } from 'vue-i18n'
import type { Check } from '../../../../../../ui/blocks/Checklist/checklist'
import { useEntries } from '../../parts/entries'
import { placeOf } from '../../parts/places'
import { useWords } from '../../parts/words'
import { addMonths, monthOf, sum } from '../../rules/money'
import { billGross } from '../../rules/posting'
import type { Bill } from '../../rules/types'
import { taxMonthOf } from '../../rules/vat'
import { linkTo } from '../../routes'
import { books } from '../../state/books'
import { customerOf, entries, figuresOf, missingIn, notesOn, outstandingIn, supplierOf } from '../../state/derived'

/** The bills of a month that are not approved: nobody has checked them, or somebody was asked about them. */
export const uncheckedIn = (month: string): Bill[] => outstandingIn(month).sort((a, b) => a.date.localeCompare(b.date))
/** The entries of a month somebody has a question about, with the question that waits, if one does. */
export const askedIn = (month: string) => entries.value.filter((entry) => taxMonthOf(entry) === month && !entry.total).flatMap((entry) => {
  const notes = notesOn('entries', entry.id)
  const first = notes.find(({ from }) => from !== 'nele')
  return first === undefined ? [] : [{ entry, first, waits: notes.at(-1)?.to === 'nele' ? notes.at(-1)! : undefined }]
})

export function useChecks() {
  const { t } = useI18n()
  const { money, month: nameOf, monthYear, date, person, said } = useWords()
  const { about } = useEntries()
  const under = 'accounting.vat.check'

  return (month: string): Check[] => {
    const { lines } = missingIn(month)
    const open = uncheckedIn(month)
    const asked = askedIn(month)
    const before = books.periods[addMonths(month, -1)]
    const abroad = Object.values(books.invoices).filter((invoice) => invoice.no !== '' && monthOf(invoice.date) === month && invoice.lines.some(({ tax }) => tax === 'IGL')).map((invoice) => customerOf(invoice.customer)!)
    const nameless = abroad.find(({ vatId }) => !vatId)
    const figures = figuresOf(month)
    const apart = Math.abs(figures['83']! - figures['ledger']!)
    const named = { amount: money(sum(open.map(billGross))), tax: money(sum(open.map(({ vat }) => vat))) }
    return [
      ...(before ? [before.state === 'filed'
        ? { key: 'before', state: 'done' as const, label: t(`${under}.before`, { month: monthYear(before.id), date: date(before.filedAt ?? '') }) }
        : { key: 'before', state: 'failed' as const, label: t(`${under}.beforeOpen`, { month: monthYear(before.id) }), action: t(`${under}.beforeTo`), to: linkTo('vat', { month: before.id }) }] : []),
      lines === 0
        ? { key: 'lines', state: 'done', label: t(`${under}.linesDone`, { month: nameOf(month) }) }
        : { key: 'lines', state: 'failed', label: t(`${under}.lines`, { n: lines }, lines), text: t(`${under}.linesText`, { month: nameOf(month) }, lines), action: t(`${under}.linesTo`, lines), to: linkTo('bank') },
      open.length === 0
        ? { key: 'bills', state: 'done', label: t(`${under}.billsDone`, { month: nameOf(month) }) }
        : {
            key: 'bills', state: 'warning', label: t(`${under}.bills`, { n: open.length }, open.length), text: open.length === 1 ? t(`${under}.billsText`, { ...named, supplier: supplierOf(open[0]!.supplier)?.name ?? '' }) : t(`${under}.billsMany`, named),
            action: t(`${under}.billsTo`, open.length), to: placeOf.bills(open[0]!.id),
          },
      ...asked.map(({ entry, first, waits }): Check => {
        const who = { person: person(first.from), what: about(entry) }
        return waits ? { key: `question:${entry.id}`, state: 'warning', label: t(`${under}.question`, who), text: said(waits), action: t(`${under}.questionTo`) } : { key: `question:${entry.id}`, state: 'done', label: t(`${under}.questionDone`, who) }
      }),
      ...(abroad.length === 0 ? [] : [nameless
        ? { key: 'euIds', state: 'failed' as const, label: t(`${under}.euIdsOpen`, { customer: nameless.name }) }
        : { key: 'euIds', state: 'done' as const, label: t(`${under}.euIds`), text: [...new Set(abroad)].map(({ name, vatId }) => t(`${under}.euIdsText`, { customer: name, id: vatId })).join('; ') }]),
      // A base is cut to whole euros five times at most, so a euro is more than rounding can explain.
      apart < 100
        ? { key: 'ledger', state: 'done', label: t(`${under}.ledger`), ...(apart === 0 ? {} : { text: t(`${under}.ledgerText`, { amount: money(apart) }) }) }
        : { key: 'ledger', state: 'failed', label: t(`${under}.ledgerOff`, { amount: money(apart) }) },
    ]
  }
}
