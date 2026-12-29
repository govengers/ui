// How long a document is kept. The period starts at the end of the calendar year of its date, for
// contracts at the end of the year in which they end. Set by the company, not legal advice.
import { yearOf } from '../model/time'
import type { Day, DocumentRow, DocumentType } from '../model/types'

export interface RetentionClass {
  id: 'vouchers' | 'letters' | 'accounts' | 'contracts' | 'logs' | 'records' | 'inUse'
  /** null: as long as it is in use. */
  years: number | null
  starts: 'yearEnd' | 'contractEnd'
  types: readonly DocumentType[]
}
export const retentionClasses: readonly RetentionClass[] = [
  { id: 'vouchers', years: 8, starts: 'yearEnd', types: ['invoice', 'bankStatement'] },
  { id: 'letters', years: 6, starts: 'yearEnd', types: ['letter', 'offer'] },
  { id: 'accounts', years: 10, starts: 'yearEnd', types: ['annualAccounts'] },
  { id: 'contracts', years: 6, starts: 'contractEnd', types: ['contract', 'lease', 'insurance'] },
  { id: 'logs', years: 3, starts: 'yearEnd', types: ['temperatureLog'] },
  { id: 'records', years: 10, starts: 'yearEnd', types: ['record'] },
  { id: 'inUse', years: null, starts: 'yearEnd', types: ['dataSheet', 'instruction', 'inspection'] },
]
export const classOf = (type: DocumentType | null): RetentionClass | undefined => retentionClasses.find(({ types }) => type !== null && types.includes(type))

type Kept = Pick<DocumentRow, 'type' | 'date' | 'endsOn' | 'keepLonger'>
/** The last day it has to be kept; null while that is open: no type yet, a contract that runs, something in use. */
export function keepUntil(document: Kept, today: Day): Day | null {
  if (document.keepLonger !== null) return document.keepLonger.until
  const rule = classOf(document.type)
  if (rule === undefined || rule.years === null) return null
  const start = rule.starts === 'contractEnd' ? document.endsOn : document.date
  if (start === null || (rule.starts === 'contractEnd' && start >= today)) return null
  return `${yearOf(start) + rule.years}-12-31`
}

type Archived = Kept & Pick<DocumentRow, 'folder' | 'trashedAt' | 'state'>
/** Its time is over: it stands in the retention view until somebody decides. What is being approved is in use, and waits until that is over. */
export const isDue = (document: Archived, today: Day): boolean => document.folder !== null && document.trashedAt === null && document.state !== 'inApproval' && document.state !== 'sentBack' && (keepUntil(document, today) ?? '9999') < today
/** Due, and nobody has a hold on it: this may be destroyed. */
export const mayGo = (document: Archived & Pick<DocumentRow, 'hold'>, today: Day): boolean => document.hold === null && isDue(document, today)

/** What falls due at the end of the next year that brings something. */
export function nextDue(documents: readonly Archived[], today: Day): { day: Day; count: number } | null {
  const days = documents.flatMap((document) => {
    const until = document.folder === null || document.trashedAt !== null ? null : keepUntil(document, today)
    return until !== null && until >= today ? [until] : []
  }).sort()
  const [first] = days
  return first === undefined ? null : { day: first, count: days.filter((day) => day === first).length }
}

export type WhyKept = { reason: 'hold'; text: string } | { reason: 'approval' } | { reason: 'kept'; until: Day } | { reason: 'running' } | null
/** Why a document cannot go to the trash; null when it can: a draft, the post, or something without a period. */
export function whyKept(document: DocumentRow, today: Day): WhyKept {
  if (document.hold !== null) return { reason: 'hold', text: document.hold.reason }
  if (document.state === 'inApproval') return { reason: 'approval' }
  if (document.state === 'incoming' || document.state === 'draft' || document.state === 'reading') return null
  const rule = classOf(document.type)
  if (rule === undefined || rule.years === null) return null
  const until = keepUntil(document, today)
  return until === null ? { reason: 'running' } : { reason: 'kept', until }
}
