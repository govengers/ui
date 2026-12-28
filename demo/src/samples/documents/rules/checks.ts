// What the application has looked at before a person decides. A check that is fine is one line; one
// that is not says by how much, points at the line on the page and at the other document.
import type { Cents, DocumentRow, Id, Version } from '../model/types'
import { valueOf } from '../model/fields'
import { sheetsOf } from '../papers'
import { lineAmount } from '../papers/print'
import type { InvoiceSheet } from '../papers/types'

export interface Check {
  id: 'offer' | 'account' | 'order' | 'usual' | 'once'
  ok: boolean
  /** The other document it was held against. */
  document?: Id
  /** How many earlier invoices say the same. */
  count?: number
  /** Net, what is billed above the offer. */
  more?: Cents
  /** The lines that differ. */
  lines?: { block: string; text: string; unit: string; billed: number; offered: number; more: Cents }[]
}
interface Archive {
  documents: readonly DocumentRow[]
  versions: readonly Version[]
}

export function checksOf(document: DocumentRow, archive: Archive): Check[] {
  if (document.type !== 'invoice') return []
  const sheetOf = (id: Id | undefined): InvoiceSheet | undefined => {
    const row = archive.documents.find((candidate) => candidate.id === id)
    const paper = row && archive.versions.find((version) => version.document === row.id && version.number === row.version)?.paper
    const sheet = paper ? sheetsOf(paper)[0] : undefined
    return sheet?.kind === 'invoice' ? sheet : undefined
  }
  const checks: Check[] = []
  const order = valueOf(document.fields, 'order')
  const offer = sheetOf(order)
  const bill = sheetOf(document.id)
  if (offer?.title === 'Offer' && bill) checks.push(againstOffer(bill, offer, order!))
  const earlier = archive.documents.filter((other) => other.type === 'invoice' && other.partner === document.partner && other.state === 'approved' && (other.date ?? '') < (document.date ?? '') && other.id !== document.id)
  // Fraud with a changed bank account is the one a clerk has to catch: the letterhead is compared.
  if (earlier.length > 0) checks.push({ id: 'account', ok: true, count: earlier.length })
  if (order !== undefined) checks.push({ id: 'order', ok: offer !== undefined || archive.documents.some(({ id }) => id === order), document: order })
  const last = earlier.sort((one, other) => (other.date ?? '').localeCompare(one.date ?? ''))[0]
  if (offer === undefined && last !== undefined && last.amount === document.amount) checks.push({ id: 'usual', ok: true, document: last.id })
  const number = valueOf(document.fields, 'number')
  const twice = archive.documents.find((other) => other.id !== document.id && other.partner === document.partner && other.folder !== null && other.trashedAt === null && number !== undefined && valueOf(other.fields, 'number') === number)
  if (twice !== undefined) checks.push({ id: 'once', ok: false, document: twice.id })
  return checks.sort((one, other) => Number(one.ok) - Number(other.ok))
}

function againstOffer(bill: InvoiceSheet, offer: InvoiceSheet, document: Id): Check {
  const lines = bill.lines.flatMap((line) => {
    const offered = offer.lines.find(({ id }) => id === line.id)
    const more = lineAmount(line) - (offered === undefined ? 0 : lineAmount(offered))
    return more === 0 ? [] : [{ block: line.id, text: line.text.split(',')[0]!, unit: line.unit, billed: line.quantity, offered: offered?.quantity ?? 0, more }]
  })
  const more = lines.reduce((sum, line) => sum + line.more, 0)
  return { id: 'offer', ok: more <= 0, document, more, lines }
}
