// What can be known of a file a visitor drops in. Its text cannot be read here, so only the name of
// the file is: a type, a sender and a day that stand in it. Everything else stays empty.
import { partners } from '../model/partners'
import type { Day, DocumentType } from '../model/types'

const words: [RegExp, DocumentType][] = [
  [/invoice|rechnung|bill/i, 'invoice'], [/offer|angebot|quote/i, 'offer'], [/lease|miet/i, 'lease'], [/contract|vertrag|agreement/i, 'contract'], [/letter|brief|schreiben/i, 'letter'],
  [/statement|kontoauszug/i, 'bankStatement'], [/inspection|pr[uü]f/i, 'inspection'], [/insurance|versicherung|police|policy/i, 'insurance'], [/data ?sheet|datenblatt/i, 'dataSheet'],
]
export interface Recognised {
  title: string
  type: DocumentType | null
  partner: string | null
  date: Day | null
}
export function recognise(fileName: string): Recognised {
  const name = fileName.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_]+|(?<=\D)-|-(?=\D)/g, ' ').replace(/\s+/g, ' ').trim()
  const iso = /(20\d\d)-?(0[1-9]|1[0-2])-?(0[1-9]|[12]\d|3[01])/.exec(name)
  const german = /(0?[1-9]|[12]\d|3[01])\.(0?[1-9]|1[0-2])\.(20\d\d)/.exec(name)
  const date = iso ? `${iso[1]}-${iso[2]}-${iso[3]}` : german ? `${german[3]}-${german[2]!.padStart(2, '0')}-${german[1]!.padStart(2, '0')}` : null
  return {
    title: name === '' ? fileName : name.charAt(0).toUpperCase() + name.slice(1),
    type: words.find(([word]) => word.test(name))?.[1] ?? null,
    partner: partners.find(({ short }) => name.toLowerCase().includes(short.toLowerCase()))?.id ?? null,
    date,
  }
}
/** Where a document of a type is filed when nobody says otherwise. */
export function usualFolder(type: DocumentType | null, partner: string | null, date: Day | null, customers: readonly string[]): string | null {
  const year = date?.slice(0, 4)
  switch (type) {
    case 'invoice': return year ? `invoices-${year}` : 'invoices'
    case 'letter': return year ? `letters-${year}` : 'letters'
    case 'bankStatement': return 'bank'
    case 'annualAccounts': return 'accounts'
    case 'offer': return 'offers'
    case 'lease': return 'leases'
    case 'contract': return partner !== null && customers.includes(partner) ? 'contracts-customers' : 'contracts-suppliers'
    case 'dataSheet': return 'data-sheets'
    case 'instruction': return 'instructions'
    case 'insurance': return 'insurance'
    case 'record': return 'destruction'
    default: return null
  }
}
