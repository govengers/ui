// A correction somebody has begun: it stays with its entry when they look at another one or leave the page,
// and goes when it is saved, begun again, or the entry is not the one it was made for any more.
import { reactive } from 'vue'
import type { Entry, Posting, Tax } from '../rules/types'
import { atReset } from '../state/books'

/** A part while it is written: the account may be missing, and so may the amount. */
export interface Draft { key: number; no: string | null; tax: Tax; amount: number | null }
export interface Correction {
  rows: Draft[]
  /** The right entry follows the reversal. */
  right: boolean
}

const begun = reactive(new Map<string, Correction & { of: readonly Posting[] }>())
atReset(() => begun.clear())

export const correctionOf = ({ id, postings }: Entry): Correction | undefined => {
  const kept = begun.get(id)
  return kept && JSON.stringify(kept.of) === JSON.stringify(postings) ? kept : undefined
}
export const keepCorrection = ({ id, postings }: Entry, { rows, right }: Correction): void => void begun.set(id, { rows: rows.map((row) => ({ ...row })), right, of: postings })
export const dropCorrection = (id: string): void => void begun.delete(id)
