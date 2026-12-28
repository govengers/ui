// Two versions of a document, clause by clause. Blocks find each other by their id, "2.1" belongs to
// the clause "2"; what differs inside a clause is said in words that went and words that came.
import { monthNames } from '../model/time'
import { textOf, type PlacedBlock } from '../papers'

export interface Change {
  /** The clause or section. */
  id: string
  heading: string
  kind: 'changed' | 'added' | 'removed'
  /** Only the words that differ, or the whole text when it came or went. */
  before: string
  after: string
  /** What a small difference needs to be understood: "31 March" before 2030 and 2032, "EUR" after an amount. */
  lead: string
  tail: string
  /** Where the first difference stands in the newer version, for the mark; in the older one when it went. */
  block: string
  page: number
}

const months: ReadonlySet<string> = new Set(monthNames)
const units: ReadonlySet<string> = new Set(['EUR', 'months', 'years', 'days', 'weeks', 'pallet', 'per'])

/** The one stretch in the middle that differs, cut at whole words. */
export function differing(before: string, after: string): { before: string; after: string; lead: string; tail: string } {
  const [left, right] = [before.split(' '), after.split(' ')]
  let start = 0
  while (start < left.length && start < right.length && left[start] === right[start]) start++
  let end = 0
  while (end < left.length - start && end < right.length - start && left.at(-1 - end) === right.at(-1 - end)) end++
  const middle = (words: string[]): string => words.slice(start, words.length - end).join(' ').replace(/[.,;:]$/, '')
  return { before: middle(left), after: middle(right), lead: months.has(right[start - 1] ?? '') ? right.slice(Math.max(0, start - 2), start).join(' ') : '', tail: units.has(right.at(-end) ?? '') && end > 0 ? right.at(-end)! : '' }
}

/** A fact without its name, which is said beside it. */
const valueOf = (block: PlacedBlock | undefined): string => (block?.label === undefined ? block?.text : block.text.slice(block.label.length + 1)) ?? ''
const clauseOf = (id: string): string => id.split('.')[0]!

export function changesBetween(older: string, newer: string): Change[] {
  const [left, right] = [textOf(older), textOf(newer)]
  const at = (blocks: PlacedBlock[], id: string): PlacedBlock | undefined => blocks.find((block) => block.id === id)
  const clauses = [...new Set([...left, ...right].map(({ id }) => clauseOf(id)))]
  // In the order of the newer page; a clause that went stands where it was.
  const order = (id: string): number => { const place = right.findIndex((block) => clauseOf(block.id) === id); return place < 0 ? left.findIndex((block) => clauseOf(block.id) === id) : place }
  return clauses.sort((one, other) => order(one) - order(other)).flatMap((id): Change[] => {
    const ids = [...new Set([...left, ...right].filter((block) => clauseOf(block.id) === id && !block.heading).map((block) => block.id))]
    const pairs = ids.map((block) => ({ old: at(left, block), now: at(right, block) })).filter(({ old, now }) => old?.text !== now?.text)
    const [first] = pairs
    if (first === undefined) return []
    const place = first.now ?? at(right, id) ?? first.old!
    const texts = pairs.map(({ old, now }) => (old && now && old.label === undefined ? differing(old.text, now.text) : { before: valueOf(old), after: valueOf(now), lead: '', tail: '' }))
    const around = texts.length === 1 && texts[0]!.before !== '' && texts[0]!.after !== '' ? texts[0]! : { lead: '', tail: '' }
    const [before, after] = [texts.map((text) => text.before).filter(Boolean).join(' '), texts.map((text) => text.after).filter(Boolean).join(' ')]
    const heading = place.label ?? (at(left, id)?.heading ? at(left, id) : at(right, id))?.text.replace(/^\d+ /, '') ?? ''
    return [{ id, heading, kind: before === '' ? 'added' : after === '' ? 'removed' : 'changed', before, after, lead: around.lead, tail: around.tail, block: place.id, page: place.page }]
  })
}
