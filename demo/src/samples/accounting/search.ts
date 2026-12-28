// The search over everything, behind Ctrl or Cmd K: bank lines, invoices, bills, customers,
// suppliers, accounts. It reads the books directly; a group appears with the view it leads to.
import type { RouteLocationRaw } from 'vue-router'
import type { PaletteGroup, PaletteResult } from '../../../../ui/blocks/CommandPalette/palette'
import type { Words } from './parts/words'
import { linkTo } from './routes'
import { accounts } from './seed'
import { books } from './state/books'
import { customerOf, invoiceRows, supplierOf, billRows } from './state/derived'

const plain = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
/** Every typed word occurs somewhere, accents and case aside: "uber" finds "Übersee". */
export const holds = (text: string, ...in_: (string | undefined)[]): boolean => {
  const all = plain(in_.filter(Boolean).join(' '))
  return plain(text).split(/\s+/).every((word) => all.includes(word))
}
const most = 6

interface Kind { key: string; to: (id: string) => RouteLocationRaw | undefined; find: (text: string, words: Words) => PaletteResult[] }

const kinds: readonly Kind[] = [
  {
    key: 'invoices', to: (id) => linkTo('invoices.detail', { id }),
    find: (text, { money }) => invoiceRows.value.filter(({ row }) => holds(text, row.no, customerOf(row.customer)?.name, ...row.lines.map((line) => line.text)))
      .map(({ row, gross }) => ({ id: row.id, label: [row.no, customerOf(row.customer)?.name].filter(Boolean).join(' '), hint: money(gross) })),
  },
  {
    key: 'bills', to: (id) => linkTo('bills', undefined, { id }),
    find: (text, { money }) => billRows.value.filter(({ row }) => holds(text, row.no, supplierOf(row.supplier)?.name, row.text))
      .map(({ row, gross }) => ({ id: row.id, label: `${row.no} ${supplierOf(row.supplier)?.name ?? ''}`, hint: money(gross) })),
  },
  {
    key: 'lines', to: (id) => linkTo('bank', undefined, { ...(books.lines[id]?.placed ? { tab: 'placed' } : {}), line: id }),
    find: (text, { money, date }) => Object.values(books.lines).filter((line) => holds(text, line.party, line.text, money(line.amount), date(line.date)))
      .sort((a, b) => Number(a.placed) - Number(b.placed) || b.date.localeCompare(a.date))
      .map((line) => ({ id: line.id, label: `${line.party}, ${date(line.date)}`, hint: money(line.amount) })),
  },
  {
    key: 'accounts', to: (no) => linkTo('reports.account', { no }),
    find: (text, { account }) => accounts.filter(({ no }) => holds(text, account(no))).map(({ no }) => ({ id: no, label: account(no) })),
  },
]

/** The groups whose view exists. `label` names them, `words` writes amounts and accounts. */
export function searchGroups(label: (key: string) => string, words: Words): PaletteGroup[] {
  return kinds.filter(({ to }) => to('') !== undefined).map(({ key, find }) => ({ key, label: label(key), search: (_connection, text) => Promise.resolve(find(text, words).slice(0, most)) }))
}
export const resultLink = (group: string, id: string): RouteLocationRaw | undefined => kinds.find(({ key }) => key === group)?.to(id)
