// The columns a folder needs: invoices have a number and an amount, contracts an end, and a column that
// says the same in every row, like the bank in a folder of its statements, is left out.
import type { TableColumn } from '../../../../../ui/Table/Table.vue'
import type { DocumentType } from '../model/types'
import type { FolderRow } from '../world'

const only = (types: readonly DocumentType[], some: readonly DocumentType[]): boolean => types.length > 0 && types.every((type) => some.includes(type))

export interface Shape extends Pick<FolderRow, 'has'> {
  /** It holds other folders: the list says which one a document is in. */
  nested: boolean
  trash?: boolean
  /** Rows of two lines: what they say does not depend on the room for columns. */
  narrow?: boolean
}
export function columnsOf({ has: { types, senders, states }, nested, trash = false, narrow = false }: Shape, word: (key: string) => string): TableColumn[] {
  const paid = only(types, ['invoice', 'offer', 'insurance'])
  const ends = only(types, ['contract', 'lease', 'insurance'])
  const all: (TableColumn | false)[] = [
    { key: 'title', label: word('title'), sortable: true, kind: 'text' },
    senders > 1 && { key: 'from', label: word('from'), sortable: true, kind: 'text', from: 30 },
    paid && !ends && { key: 'number', label: word('number'), sortable: true, figures: true, from: 50, hideOnPhone: true },
    nested && { key: 'path', label: word('path'), sortable: true, kind: 'text', from: 52, ...(trash ? {} : { hideOnPhone: true }) },
    // Without room for it NameCell says it under the name.
    states && !trash && { key: 'state', label: word('state'), sortable: true, from: 50 },
    ends && { key: 'endsOn', label: word('endsOn'), sortable: true, kind: 'date', figures: true, from: 36 },
    paid && { key: 'amount', label: word('amount'), sortable: 'desc', align: 'end', width: '6rem' },
    trash ? { key: 'trashedAt', label: word('trashedAt'), sortable: 'desc', kind: 'date', figures: true, phone: 'detail' } : { key: 'date', label: word('date'), sortable: 'desc', kind: 'date', figures: true, width: '6.75rem', phone: 'detail' },
  ]
  const kept = all.filter((column) => column !== false)
  // In the second line of a row the state comes last: most rows have none, and the dates stand under each other.
  return narrow ? kept.map(({ from: _, ...column }) => column).sort((one, other) => Number(one.key === 'state') - Number(other.key === 'state')) : kept
}
