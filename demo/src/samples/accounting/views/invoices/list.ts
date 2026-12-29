// The rows of the Invoices view: which tab, what is searched, in which order, and the columns that say
// something in that tab. All of it stands in the address: ?tab=open&age=days30&q=queller&sort=open.
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { TableColumn, TableSort } from '../../../../../../ui/Table/Table.vue'
import { useAddress } from '../../parts/address'
import { useWords } from '../../parts/words'
import { holds } from '../../search'
import { aging, arrivedFor, customerOf, invoiceRows, isOfAge, partIn, type InvoiceRow, type InvoiceState } from '../../state/derived'
import { paidOn } from '../../state/history'

export const tabs = ['overdue', 'open', 'draft', 'paid', 'all'] as const
export type Tab = (typeof tabs)[number]
const inTab: Record<Tab, (row: InvoiceRow) => boolean> = {
  overdue: ({ state }) => state === 'overdue',
  open: ({ state }) => state === 'open' || state === 'overdue',
  draft: ({ state }) => state === 'draft',
  paid: ({ state }) => state === 'paid',
  all: () => true,
}

/** What the table shows; every column sorts by the value under its key. `reminder`: the day of what happened last, `level`: how many letters went out, `open`: what of it belongs to the chosen age. */
export interface Row { id: string; customer: string; number: string; date: string; due: string; paid: string; reminder: string; level: number; open: number; arrived: number; gross: number; late: number; state: InvoiceState }

const columnsOf: Record<Tab, (keyof Row)[]> = {
  overdue: ['customer', 'number', 'date', 'due', 'reminder', 'open'],
  open: ['customer', 'number', 'date', 'due', 'reminder', 'open'],
  draft: ['customer', 'date', 'gross'],
  paid: ['customer', 'number', 'date', 'paid', 'gross'],
  all: ['customer', 'number', 'date', 'state', 'gross'],
}
/** What has waited longest comes first; where nothing waits, the newest. */
const firstBy: Record<Tab, TableSort> = {
  overdue: { key: 'due', direction: 'asc' }, open: { key: 'due', direction: 'asc' }, draft: { key: 'date', direction: 'desc' },
  paid: { key: 'paid', direction: 'desc' }, all: { key: 'number', direction: 'desc' },
}

export function useInvoiceList() {
  const { t } = useI18n()
  const { money, date } = useWords()
  const at = useAddress('invoices', { tab: 'overdue', q: '', sort: '', age: '', id: '' }, { key: 'id' })
  const tab = computed((): Tab => tabs.find((each) => each === at.tab) ?? 'overdue')

  /** How long the money has been late: a part of the open ones, so choosing one leads there. */
  const age = computed({
    get: () => (tab.value === 'open' ? aging.value.find(({ key, count }) => key === at.age && count > 0)?.key ?? null : null),
    set: (key: string | null) => { Object.assign(at, { tab: 'open', age: key ?? '' }) },
  })
  watch(tab, (now) => { if (now !== 'open') at.age = '' })
  const inAge = (row: Row): boolean => age.value === null || isOfAge(age.value, row)

  const counts = computed(() => Object.fromEntries(tabs.map((key) => [key, invoiceRows.value.filter(inTab[key]).length])) as Record<Tab, number>)
  const sort = computed({
    get: (): TableSort => {
      const key = at.sort.replace(/^-/, '')
      return columnsOf[tab.value].some((each) => each === key) ? { key, direction: at.sort.startsWith('-') ? 'desc' : 'asc' } : firstBy[tab.value]
    },
    set: ({ key, direction }: TableSort) => { at.sort = `${direction === 'desc' ? '-' : ''}${key}` },
  })

  const all = computed((): Row[] => invoiceRows.value.filter(inTab[tab.value]).map(({ row, state, open, arrived, gross, late }) => ({
    id: row.id, customer: customerOf(row.customer)?.name ?? '', number: row.no, date: row.date, due: row.due, paid: paidOn(row) ?? '', reminder: arrivedFor(row)?.line.date ?? row.reminders?.at(-1) ?? '', level: row.reminders?.length ?? 0, open, arrived, gross, late, state,
  })))
  const rows = computed(() => {
    const { key, direction } = sort.value
    const way = direction === 'desc' ? -1 : 1
    const value = (row: Row): string | number => row[key as keyof Row]
    // Where nothing stands it comes last, up or down.
    const isEmpty = (row: Row): number => Number(value(row) === '')
    return all.value.filter((row) => inAge(row) && (at.q.trim() === '' || holds(at.q, row.customer, row.number, money(row.gross), date(row.date))))
      .map((row) => ({ ...row, open: partIn(age.value, row) }))
      .sort((a, b) => isEmpty(a) - isEmpty(b) || way * (typeof value(a) === 'number' ? Number(value(a)) - Number(value(b)) : String(value(a)).localeCompare(String(value(b)), 'de')) || a.id.localeCompare(b.id))
  })
  const columns = computed((): TableColumn[] => columnsOf[tab.value].map((key) => ({
    key, label: t(`accounting.invoices.column.${key === 'open' && age.value === 'arrived' ? 'arrived' : key}`), sortable: true,
    ...(key === 'open' || key === 'gross' ? { align: 'end' as const } : {}),
    ...(key === 'customer' ? { kind: 'text' as const, wrap: true } : key === 'date' || key === 'due' || key === 'paid' || key === 'reminder' ? { kind: 'date' as const } : {}),
    // With an invoice open beside it the list is narrow: the names stay whole, the older dates go first. Without its column the last letter stands behind the day, where the number was.
    ...(key === 'date' && tab.value !== 'draft' ? { from: 54 } : key === 'reminder' ? { from: 44 } : key === 'number' ? { from: columnsOf[tab.value].includes('reminder') ? 42 : 38 } : {}),
    // A phone shows who, since when and how much; the rest is one press away.
    ...((key === 'date' && tab.value !== 'draft') || (key === 'number' && (tab.value === 'overdue' || tab.value === 'open')) ? { hideOnPhone: true } : {}),
  })))
  return { at, tab, age, counts, sort, rows, columns }
}
