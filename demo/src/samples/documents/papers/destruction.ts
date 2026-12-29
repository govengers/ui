// The record of destruction: number, day, person, rule, and one line for each document that is gone.
import { printDay } from './print'
import type { DestructionSheet, Sheet } from './types'

export interface Destroyed {
  number: string
  title: string
  date: string
  rule: string
  /** Where its original on paper lies: that one a person has to shred. */
  place?: string
}
const firstPage = 26
const otherPages = 38
/** The page the last of so many lines stands on, from 1. */
export const pageOfLine = (lines: number): number => (lines <= firstPage ? 1 : 1 + Math.ceil((lines - firstPage) / otherPages))

export function destructionRecord(given: { number: string; date: string; by: string; reason: string; documents: readonly Destroyed[]; more?: string; /** Still being written: nobody has signed it. */ open?: boolean }): Sheet[] {
  const { documents } = given
  const papers = documents.filter(({ place }) => place !== undefined)
  const parts = [documents.slice(0, firstPage)]
  for (let start = firstPage; start < documents.length; start += otherPages) parts.push(documents.slice(start, start + otherPages))
  // The closing words and the signature stand on a page of their own only when nothing else fits.
  if (parts.length === 1) parts.push([])
  return parts.map((rows, index): DestructionSheet => ({
    kind: 'destruction', from: 'velbrink', number: given.number, date: given.date, by: given.by, page: index + 1, pages: parts.length,
    facts: index > 0 ? [] : [
      { id: 'day', label: 'Destroyed on', text: printDay(given.date) },
      { id: 'by', label: 'Decided by', text: given.by },
      { id: 'number', label: 'Documents', text: String(documents.length) },
      { id: 'rule', label: 'Reason', text: given.reason },
      { id: 'how', label: 'How', text: 'Files deleted from the archive and its backups.' },
      // Nobody has said that this is done: the record does not say so either.
      ...(papers.length === 0 ? [] : [{ id: 'paper', label: 'On paper', text: `Still to be shredded: ${papers.length > 3 ? `the originals of ${papers.length} documents` : papers.map(({ title, place }) => `${title} in ${place}`).join('; ')}.` }]),
    ],
    rows: rows.map((row, place) => ({ id: `gone-${index === 0 ? place + 1 : firstPage + (index - 1) * otherPages + place + 1}`, ...row })),
    ...(index === parts.length - 1 && !given.open ? { closing: { id: 'closing', text: given.more ?? 'The documents listed here can no longer be restored. This record is kept for ten years.' } } : {}),
  }))
}
