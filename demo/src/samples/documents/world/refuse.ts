// How the archive says no: with the reason and what it is about. The sentences are in
// messages/refused.ts, one for each reason and language; useCommand.ts puts the two together.
import { Refusal } from '../../../fake/query'
import type { Day, DocumentRow, Moment } from '../model/types'
import { personOf } from '../model/people'
import type { WhyKept } from '../rules/retention'

export interface Reasons {
  /** Somebody else decided or withdrew it first. */
  decided: { document: string }
  withdrawn: { document: string; person: string; at: Moment }
  /** The answer was to an older one. */
  newerVersion: { document: string; version: string }
  /** It waits, but for others. */
  notYours: { document: string; person: string }
  /** Asked for approval already. */
  running: { document: string }
  /** A document under approval stays as it is. */
  underApproval: { document: string }
  alreadyFiled: { document: string; folder: string }
  inTrash: { document: string }
  held: { document: string; hold: string }
  kept: { document: string; until: Day }
  contractRuns: { document: string }
  locked: { folder: string }
  folderTaken: { name: string }
  folderNotEmpty: { name: string }
  /** An invoice has its people and their order. */
  invoiceSteps: { people: string }
  /** Reminded today already. */
  reminded: { person: string; at: Moment }
  notDue: { document: string }
  /** The proof of a destruction is written by the archive alone. */
  proof: { document: string }
  /** One run at a time. */
  destroying: Record<never, string>
  shareEnded: { title: string }
  endsPast: Record<never, string>
  noEnd: Record<never, string>
  /** More time is never less. */
  endsSooner: { day: Day }
  /** To read only, and there is no page to read. */
  onlyFile: { document: string }
}
export function refuse<Reason extends keyof Reasons>(reason: Reason, about: Reasons[Reason]): never {
  throw new Refusal('conflict', { reason, ...about })
}
/** Refuses what a document's period, a hold or a running approval does not allow. */
export function refuseKept({ title }: DocumentRow, why: WhyKept): void {
  if (why === null) return
  if (why.reason === 'hold') refuse('held', { document: title, hold: why.text })
  if (why.reason === 'approval') refuse('underApproval', { document: title })
  if (why.reason === 'running') refuse('contractRuns', { document: title })
  if (why.reason === 'kept') refuse('kept', { document: title, until: why.until })
}
export const nameOf = (id: string): string => personOf(id).name
