// An entry in the words of a list: whom it is about, what it was made from, and the way to that document.
import type { RouteLocationRaw } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Entry } from '../rules/types'
import { invoiceLink, linkTo } from '../routes'
import { books } from '../state/books'
import { customerOf, supplierOf } from '../state/derived'
import { useWords } from './words'

/** Customer or supplier; a slip and a month end entry have none. */
export function partyOf({ source, of }: Entry): string | undefined {
  if (source === 'invoice') return customerOf(books.invoices[of]?.customer ?? '')?.name
  if (source === 'bill') return supplierOf(books.bills[of]?.supplier ?? '')?.name
  if (source === 'line') return books.lines[of]?.party
  return undefined
}

/** Where the document of an entry stands. A correction leads to nothing of its own: it names the entry it is about. */
export function documentLink({ source, of }: Entry): RouteLocationRaw | undefined {
  if (source === 'invoice') return invoiceLink(of)
  if (source === 'bill') return linkTo('bills.all', undefined, { id: of })
  if (source === 'line') return linkTo('bank', undefined, { tab: 'placed', line: of })
  return undefined
}

export function useEntries() {
  const { t } = useI18n()
  const { month, source } = useWords()
  /** What it is about, without the party. */
  const about = (entry: Entry): string => {
    const named = { month: month(entry.date.slice(0, 7)) }
    if (entry.total) return t(entry.id === 'opening' ? 'accounting.entry.balances' : 'accounting.entry.monthly')
    if (entry.source === 'payroll') return t('accounting.entry.payroll', named)
    if (entry.source === 'assets') return t('accounting.entry.depreciation', named)
    return entry.text
  }
  /** Papierkontor Eider GmbH, Cotton board 350 g, 12 packs. The text of a bank line begins with the party already. */
  const title = (entry: Entry): string => [entry.source === 'line' ? undefined : partyOf(entry), about(entry)].filter(Boolean).join(', ')
  /** The same in two parts, for a list that has room for the first alone. */
  const inTwo = (entry: Entry): { who: string; what: string } => {
    const [who, all] = [partyOf(entry), title(entry)]
    return who && all.startsWith(`${who}, `) ? { who, what: all.slice(who.length) } : { who: all, what: '' }
  }
  return { title, inTwo, about, party: partyOf, source, link: documentLink }
}
