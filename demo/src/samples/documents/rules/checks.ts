// What the application has looked at before a person decides. A check that is fine is one line; one
// that is not says by how much, points at the line on the page and at the other document.
import type { Cents, DocumentRow, Id, Version } from '../model/types'
import { valueOf } from '../model/fields'
import { partnerOf } from '../model/partners'
import { sheetsOf } from '../papers'
import { lineAmount } from '../papers/print'
import type { InvoiceSheet, Sheet } from '../papers/types'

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
  const sheetOf = (id: Id | undefined): Sheet | undefined => {
    const row = archive.documents.find((candidate) => candidate.id === id)
    const paper = row && archive.versions.find((version) => version.document === row.id && version.number === row.version)?.paper
    return paper ? sheetsOf(paper)[0] : undefined
  }
  const checks: Check[] = []
  const order = valueOf(document.fields, 'order')
  const ordered = sheetOf(order)
  const offer = ordered?.kind === 'invoice' && ordered.title === 'Offer' ? ordered : undefined
  const bill = sheetOf(document.id)
  if (offer && bill?.kind === 'invoice') checks.push(againstOffer(bill, offer, order!))
  const earlier = archive.documents.filter((other) => other.type === 'invoice' && other.partner === document.partner && other.state === 'approved' && (other.date ?? '') < (document.date ?? '') && other.id !== document.id)
    .sort((one, other) => (other.date ?? '').localeCompare(one.date ?? ''))
  const last = earlier[0]
  // The fraud a clerk has to catch: the letterhead they know, with another account at its foot. A file
  // that somebody uploaded has no page that can be read, so nothing is claimed about it.
  const before = sheetOf(last?.id)
  const account = bill && accountOn(bill)
  const known = before && accountOn(before)
  if (last !== undefined && account !== undefined && known !== undefined) checks.push({ id: 'account', ok: account === known, document: last.id, count: earlier.filter(({ id }) => { const sheet = sheetOf(id); return sheet !== undefined && accountOn(sheet) === account }).length })
  if (order !== undefined) checks.push(archive.documents.some(({ id }) => id === order) ? { id: 'order', ok: true, document: order } : { id: 'order', ok: false })
  if (offer === undefined && last !== undefined && last.amount === document.amount) checks.push({ id: 'usual', ok: true, document: last.id })
  const number = valueOf(document.fields, 'number')
  const twice = archive.documents.find((other) => other.id !== document.id && other.partner === document.partner && other.folder !== null && other.trashedAt === null && number !== undefined && valueOf(other.fields, 'number') === number)
  if (twice !== undefined) checks.push({ id: 'once', ok: false, document: twice.id })
  return checks.sort((one, other) => Number(one.ok) - Number(other.ok))
}

/** What the foot of the page says. */
const accountOn = (sheet: Sheet): string | undefined => partnerOf(sheet.from).bank?.iban

function againstOffer(bill: InvoiceSheet, offer: InvoiceSheet, document: Id): Check {
  const lines = bill.lines.flatMap((line) => {
    const offered = offer.lines.find(({ id }) => id === line.id)
    const more = lineAmount(line) - (offered === undefined ? 0 : lineAmount(offered))
    return more === 0 ? [] : [{ block: line.id, text: line.text.split(',')[0]!, unit: line.unit, billed: line.quantity, offered: offered?.quantity ?? 0, more }]
  })
  const more = lines.reduce((sum, line) => sum + line.more, 0)
  return { id: 'offer', ok: more <= 0, document, more, lines }
}
