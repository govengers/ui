// The search over everything, behind Ctrl or Cmd K. It reads the books directly, and what it finds
// leads to where the record stands (parts/places.ts). What can be done from everywhere: parts/commands.ts.
import type { RouteLocationRaw } from 'vue-router'
import type { PaletteAnswer, PaletteGroup, PaletteResult } from '../../../../ui/blocks/CommandPalette/palette'
import type { IconName } from '../../../../ui/Icon/icons'
import { inSentence } from '../../../../ui/format'
import { fold } from '../../../../ui/listbox'
import { originalOf } from './commands/bills'
import { areaIcons, billMarks, invoiceMarks, type Mark } from './marks'
import { placeOf } from './parts/places'
import type { useEntries } from './parts/entries'
import type { Words } from './parts/words'
import { linkTo } from './routes'
import type { Line } from './rules/types'
import { sum } from './rules/money'
import { amountOfEntry } from './rules/posting'
import { accounts, suppliers } from './seed'
import { books } from './state/books'
import { accountOf, billRows, customerOf, entries, inbox, invoiceRows, moved, openInvoicesOf, supplierOf, type BillState } from './state/derived'
import { grossOf, senderOf } from './state/documents'

/** An amount as people type it: 2191.98 for 2,191.98. */
const ungrouped = (text: string): string => text.replace(/(\d)[.,](?=\d{3}(?!\d))/g, '$1')
/** With the minus of the keyboard for the one of the page. */
const plain = (text: string): string => fold(text).replaceAll('\u2212', '-')
/** Every typed word occurs somewhere, accents, case and the marks between thousands aside: "uber" finds "Übersee". */
export const holds = (text: string, ...in_: (string | undefined)[]): boolean => {
  const said = plain(in_.filter(Boolean).join(' '))
  const all = `${said} ${ungrouped(said)}`
  return plain(text).split(/\s+/).every((word) => all.includes(word))
}
const most = 5

type Speech = Words & Pick<ReturnType<typeof useEntries>, 'title'> & { t: (key: string, named?: Record<string, unknown>) => string }
/** What still waits says so, what is settled is the plain case: two bills of one supplier are told apart. */
const waits = ({ word }: Mark, { t, locale }: Pick<Speech, 't' | 'locale'>): string => inSentence(t(word), locale.value)
/** What a bill waits for, in a word. One the bank has paid already waits for nobody but its line. */
export const waitsFor = (id: string, state: BillState, words: Pick<Speech, 't' | 'locale'>): string => (state === 'approved' && moved.value.has(id) ? inSentence(words.t('accounting.state.bill.moved'), words.locale.value) : waits(billMarks[state], words))
interface Kind { icon: IconName; to: (id: string) => RouteLocationRaw; find: (text: string, words: Speech) => PaletteResult[]; all?: (text: string, words: Speech) => RouteLocationRaw }

const isLine = (text: string, line: Line, { money, date }: Pick<Speech, 'money' | 'date'>): boolean => holds(text, line.party, line.text, money(line.amount), date(line.date))

const kinds: Readonly<Record<string, Kind>> = {
  invoices: {
    icon: areaIcons.invoices, to: placeOf.invoices, all: (q) => linkTo('invoices', {}, { tab: 'all', q }),
    // Also by what is left of it: that is the amount a customer asks about.
    find: (text, words) => invoiceRows.value.filter(({ row, gross, open }) => holds(text, row.no, customerOf(row.customer)?.name, words.money(gross), open === 0 ? '' : words.money(open), ...row.lines.map((line) => line.text)))
      .map(({ row, gross, open, state }) => ({ id: row.id, label: row.no || words.t('accounting.search.draft'), hint: [customerOf(row.customer)?.name, ['open', 'overdue', 'cancelled'].includes(state) && waits(invoiceMarks[state], words)].filter(Boolean).join(', '), detail: open > 0 && open < gross ? words.t('accounting.search.openOf', { open: words.money(open), gross: words.money(gross) }) : words.money(gross) })).reverse(),
  },
  bills: {
    icon: areaIcons.bills, to: placeOf.bills, all: (q) => linkTo('bills.all', {}, { q }),
    // With the receipts that still lie in the list. Later they are entries.
    find: (text, words) => [
      ...billRows.value.map(({ row, state }) => ({ document: { kind: 'bill' as const, id: row.id, row }, no: originalOf(row) ? words.t('accounting.search.copyOf', { number: row.no }) : row.no, state })),
      ...inbox.value.map((row) => ({ document: { kind: 'receipt' as const, id: row.id, row }, no: undefined, state: 'check' as const })),
    ].sort((a, b) => Number(a.state === 'paid') - Number(b.state === 'paid'))
      .map(({ document, no, state }) => ({ id: document.id, label: senderOf(document), hint: [no, state !== 'paid' && waitsFor(document.id, state, words), document.row.text].filter(Boolean).join(', '), detail: words.money(grossOf(document)) }))
      .filter(({ label, hint, detail }) => holds(text, label, hint, detail)),
  },
  lines: {
    icon: areaIcons.bank, to: placeOf.lines,
    // Those that are reconciled stand in a list of their own, which is the long one.
    all: (q, words) => linkTo('bank', {}, { ...(Object.values(books.lines).some((line) => line.reconciled && isLine(q, line, words)) ? { tab: 'reconciled' } : {}), q }),
    find: (text, words) => Object.values(books.lines).filter((line) => isLine(text, line, words))
      .sort((a, b) => Number(a.reconciled) - Number(b.reconciled) || b.date.localeCompare(a.date))
      .map((line) => ({ id: line.id, label: line.party, hint: `${words.shortDate(line.date)}, ${line.reconciled ? line.text : words.t('accounting.search.toReconcile')}`, detail: words.money(line.amount), also: [line.text] })),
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
      .map((entry) => ({ entry, label: title(entry), amount: amountOfEntry(entry) }))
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
/** While the books are read, `coming` settles when they are there: a text typed before is answered then, and nothing is said to be gone. */
export const searchGroups = (words: Speech, coming?: Promise<void>): PaletteGroup[] => Object.entries(kinds).map(([key, { icon, find, all }]) => {
  const look = (text: string): PaletteAnswer => {
    const found = nearest(text, find(text, words))
    return { results: found.slice(0, most), total: found.length }
  }
  return {
    key, icon, label: words.t(`accounting.search.${key}`), all: all && ((text: string) => all(text, words)), ...(coming ? {} : { known: (id: string) => find('', words).find((result) => result.id === id) }),
    search: (_connection, text) => (coming ? coming.then(() => look(text)) : look(text)),
  }
})
export const resultLink = (group: string, id: string): RouteLocationRaw => kinds[group]!.to(id)
