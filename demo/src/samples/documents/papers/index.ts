// The pages behind a key: `sheetsOf('lease:4')`. A page is made when it is first opened or searched,
// and only once.
import { partnerOf } from '../model/partners'
import { company } from '../model/people'
import type { Version } from '../model/types'
import { blocksOf, type Block } from './blocks'
import { storage, supplierContract } from './agreements'
import { annualAccounts, statement } from './bank'
import { destructionRecord } from './destruction'
import { policy } from './insurance'
import { lease } from './lease'
import { letter } from './letters'
import { evaporatorOffer, overhaulInvoice, overhaulOffer, service } from './refrigeration'
import { ammonia, instructions } from './safety'
import { inspection, temperatureLog } from './sites'
import { substance } from './substances'
import { energy, forkliftLease, inspectionInvoice, lighting, lightingOffer } from './suppliers'
import type { Sheet } from './types'

export type { Sheet, Wear } from './types'
export type { Block } from './blocks'

/** "2026-12" */
const month = (make: (year: number, month: number) => Sheet[]) => (key: string): Sheet[] => make(Number(key.slice(0, 4)), Number(key.slice(5, 7)))
/** The same page, scanned or photographed. */
const worn = (sheets: Sheet[], wear: 'scan' | 'photo'): Sheet[] => sheets.map((sheet) => ({ ...sheet, wear }))

const makers: Record<string, (key: string) => Sheet[]> = {
  overhaul: overhaulInvoice, 'overhaul-offer': overhaulOffer, evaporator: evaporatorOffer, service: month(service),
  forklift: month(forkliftLease), 'forklift-scan': (key) => worn(month(forkliftLease)(key), 'scan'), energy: month(energy),
  lighting, 'lighting-offer': lightingOffer, 'inspection-invoice': inspectionInvoice,
  lease: (key) => lease(Number(key)), storage, supplier: supplierContract, policy,
  ammonia: (key) => ammonia(Number(key)), instruction: (key) => instructions[key]!(), substance,
  log: temperatureLog, inspection, letter, 'letter-photo': (key) => worn(letter(key), 'photo'),
  statement: month(statement), accounts: (key) => annualAccounts(Number(key)),
}
const made = new Map<string, Sheet[]>()

/** A record the application wrote itself carries its data in the key; everything else names a maker. */
export function sheetsOf(key: string): Sheet[] {
  const found = made.get(key)
  if (found !== undefined) return found
  const colon = key.indexOf(':')
  const [name, argument] = colon < 0 ? [key, ''] : [key.slice(0, colon), key.slice(colon + 1)]
  const make = makers[name]
  if (make === undefined && name !== 'record') throw new Error(`no paper for ${key}`)
  const sheets = name === 'record' ? destructionRecord(JSON.parse(argument)) : make!(argument)
  made.set(key, sheets)
  return sheets
}
export type RecordContent = Parameters<typeof destructionRecord>[0]
export const recordKey = (given: RecordContent): string => `record:${JSON.stringify(given)}`
/** What a record of destruction says, for a list of them; undefined for any other paper. */
export const recordOf = (paper: string | null): RecordContent | undefined => (paper?.startsWith('record:') ? JSON.parse(paper.slice('record:'.length)) as RecordContent : undefined)

export interface PlacedBlock extends Block {
  /** From 1. */
  page: number
}
const placed = new Map<string, PlacedBlock[]>()
/** Every block of a document with the page it stands on. */
export function textOf(key: string): PlacedBlock[] {
  const found = placed.get(key)
  if (found !== undefined) return found
  const pages = sheetsOf(key).map(blocksOf)
  // The letterhead: who sent it can be found and marked too. A contract names its two sides itself, accounts whoever signed them.
  const { from } = sheetsOf(key)[0]!
  if (!pages.flat().some(({ id }) => id === 'from')) pages[0]!.unshift({ id: 'from', text: from === company.id ? company.name : partnerOf(from).name })
  const blocks = pages.flatMap((page, index) => page.map((block) => ({ ...block, page: index + 1 })))
  placed.set(key, blocks)
  return blocks
}
/** "4 Notice": the clause or section a block belongs to; empty where the page has none. */
export function headingOf(key: string | null | undefined, block: string): string {
  if (!key) return ''
  const blocks = textOf(key)
  return blocks.slice(0, blocks.findIndex(({ id }) => id === block) + 1).filter(({ heading }) => heading).at(-1)?.text ?? ''
}

/** Whether there is a page to look at and to point at: drawn, or a photo. A PDF is the browser's to show, of anything else there is only the file. */
export const hasPage = ({ paper, file }: { paper: string | null; file?: Version['file'] }): boolean => paper !== null || file?.type.startsWith('image/') === true
