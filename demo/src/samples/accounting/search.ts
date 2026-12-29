// The search over everything, behind Ctrl or Cmd K. It reads the books directly, and what it finds
// leads to where the record stands (parts/places.ts). What can be done from everywhere: parts/commands.ts.
import type { RouteLocationRaw } from 'vue-router'
import type { PaletteGroup, PaletteResult } from '../../../../ui/blocks/CommandPalette/palette'
import type { IconName } from '../../../../ui/Icon/icons'
import { inSentence } from '../../../../ui/format'
import { fold } from '../../../../ui/listbox'
import { originalOf } from './commands/bills'
import { areaIcons, billMarks, invoiceMarks, type Mark } from './marks'
import { placeOf } from './parts/places'
import type { useEntries } from './parts/entries'
import type { Words } from './parts/words'
import { linkTo } from './routes'
import { sum } from './rules/money'
import { accounts, suppliers } from './seed'
import { books } from './state/books'
import { accountOf, billRows, customerOf, entries, inbox, invoiceRows, openInvoicesOf, supplierOf } from './state/derived'
import { grossOf, senderOf } from './state/documents'

/** An amount as people type it: 2191.98 for 2,191.98. */
const ungrouped = (text: string): string => text.replace(/(\d)[.,](?=\d{3}(?!\d))/g, '$1')
/** Every typed word occurs somewhere, accents, case and the marks between thousands aside: "uber" finds "Übersee". */
export const holds = (text: string, ...in_: (string | undefined)[]): boolean => {
  const said = fold(in_.filter(Boolean).join(' '))
  const all = `${said} ${ungrouped(said)}`
  return fold(text).split(/\s+/).every((word) => all.includes(word))
}
const most = 5

type Speech = Words & Pick<ReturnType<typeof useEntries>, 'title'> & { t: (key: string, named?: Record<string, unknown>) => string }
/** What still waits says so, what is settled is the plain case: two bills of one supplier are told apart. */
const waits = ({ word }: Mark, { t, locale }: Speech): string => inSentence(t(word), locale.value)
interface Kind { icon: IconName; to: (id: string) => RouteLocationRaw; find: (text: string, words: Speech) => PaletteResult[]; all?: (text: string) => RouteLocationRaw }

const kinds: Readonly<Record<string, Kind>> = {
  invoices: {
    icon: areaIcons.invoices, to: placeOf.invoices, all: (q) => linkTo('invoices', {}, { tab: 'all', q }),
    find: (text, words) => invoiceRows.value.filter(({ row, gross }) => holds(text, row.no, customerOf(row.customer)?.name, words.money(gross), ...row.lines.map((line) => line.text)))
      .map(({ row, gross, state }) => ({ id: row.id, label: row.no || words.t('accounting.search.draft'), hint: [customerOf(row.customer)?.name, ['open', 'overdue', 'cancelled'].includes(state) && waits(invoiceMarks[state], words)].filter(Boolean).join(', '), detail: words.money(gross) })).reverse(),
  },
  bills: {
    icon: areaIcons.bills, to: placeOf.bills, all: (q) => linkTo('bills.all', {}, { q }),
    // With the receipts that still lie in the list. Later they are entries.
    find: (text, words) => [
      ...billRows.value.map(({ row, state }) => ({ document: { kind: 'bill' as const, id: row.id, row }, no: originalOf(row) ? words.t('accounting.search.copyOf', { number: row.no }) : row.no, state })),
      ...inbox.value.map((row) => ({ document: { kind: 'receipt' as const, id: row.id, row }, no: undefined, state: 'check' as const })),
    ].sort((a, b) => Number(a.state === 'paid') - Number(b.state === 'paid'))
      .map(({ document, no, state }) => ({ id: document.id, label: senderOf(document), hint: [no, state !== 'paid' && waits(billMarks[state], words), document.row.text].filter(Boolean).join(', '), detail: words.money(grossOf(document)) }))
      .filter(({ label, hint, detail }) => holds(text, label, hint, detail)),
  },
  lines: {
    icon: areaIcons.bank, to: placeOf.lines,
    find: (text, { money, date, shortDate, t }) => Object.values(books.lines).filter((line) => holds(text, line.party, line.text, money(line.amount), date(line.date)))
      .sort((a, b) => Number(a.placed) - Number(b.placed) || b.date.localeCompare(a.date))
      .map((line) => ({ id: line.id, label: line.party, hint: `${shortDate(line.date)}, ${line.placed ? line.text : t('accounting.search.toPlace')}`, detail: money(line.amount) })),
  },
  customers: {
    icon: 'users', to: (id) => linkTo('invoices', {}, { tab: 'all', q: customerOf(id)?.name ?? '' }),
    find: (text, { money, t }) => Object.values(books.customers).filter(({ name, city }) => holds(text, name, city)).map(({ id, name, city }) => {
      const open = sum(openInvoicesOf(id).map((invoice) => invoice.open))
      return { id, label: name, hint: city, ...(open > 0 ? { detail: t('accounting.search.owes', { amount: money(open) }) } : {}) }
    }),
  },
  suppliers: {
    icon: 'truck', to: (id) => linkTo('bills.all', {}, { q: supplierOf(id)?.name ?? '' }),
    find: (text, { accountName }) => suppliers.filter(({ name }) => holds(text, name)).map(({ id, name, account }) => ({ id, label: name, hint: accountName(account) })),
  },
  /** What no invoice, bill or bank line stands for: receipts, corrections, the end of a month. */
  entries: {
    icon: 'book', to: placeOf.entries,
    find: (text, { money, date, title, source }) => entries.value.filter(({ source: from, total }) => !total && !['invoice', 'bill', 'line'].includes(from))
      .map((entry) => ({ entry, label: title(entry), amount: sum(entry.postings.map(({ amount }) => Math.max(amount, 0))) }))
      .filter(({ entry, label, amount }) => holds(text, label, source(entry), date(entry.date), money(amount)))
      .map(({ entry, label, amount }) => ({ id: entry.id, label, hint: `${source(entry)}, ${date(entry.date)}`, detail: money(amount) })),
  },
  accounts: {
    icon: areaIcons.reports, to: placeOf.accounts, all: (q) => linkTo('reports.accounts', {}, { q }),
    find: (text, { account }) => accounts.filter(({ no }) => holds(text, account(no), accountOf(no)?.name)).sort((a, b) => a.no.localeCompare(b.no)).map(({ no }) => ({ id: no, label: account(no) })),
  },
}

/** A record that begins with what was typed comes before one that only holds it. */
const nearest = (text: string, results: readonly PaletteResult[]): PaletteResult[] => {
  const begins = ({ label }: PaletteResult): boolean => fold(label).startsWith(fold(text).trim())
  return [...results.filter(begins), ...results.filter((result) => !begins(result))]
}
export const searchGroups = (words: Speech): PaletteGroup[] => Object.entries(kinds).map(([key, { icon, find, all }]) => ({
  key, icon, label: words.t(`accounting.search.${key}`), all, now: (id) => find('', words).find((result) => result.id === id),
  search: (_connection, text) => {
    const found = nearest(text, find(text, words))
    return { results: found.slice(0, most), total: found.length }
  },
}))
export const resultLink = (group: string, id: string): RouteLocationRaw => kinds[group]!.to(id)
