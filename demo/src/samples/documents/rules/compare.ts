// Two versions of a document, clause by clause. Blocks find each other by their id, "2.1" belongs to
// the clause "2"; what differs inside a clause is said in words that went and words that came.
import { monthNames } from '../model/time'
import type { Cents } from '../model/types'
import { textOf, type PlacedBlock } from '../papers'

/** What a change comes to: the rent goes up by 736.00 a month, the lease runs two years longer. */
export type Effect =
  | { kind: 'money'; by: Cents; /** Of what it was. */ share: number; monthly: boolean }
  | { kind: 'later' | 'longer'; /** Below zero: earlier, shorter. */ months: number }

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
  effect: Effect | null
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

const amounts = /\d{1,3}(?:,\d{3})*\.\d\d(?!\d)/g
const days = new RegExp(`(\\d{1,2}) (${monthNames.join('|')}) (\\d{4})`, 'g')
const inWords = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']
const spans = new RegExp(`(\\d+|${inWords.join('|')}) (month|year)s?`, 'g')
/** The one pair that differs, when the same things stand in both texts; two that differ need to be read. */
function onePair(before: string, after: string, wanted: RegExp): [string, string] | undefined {
  const [old, now] = [before.match(wanted) ?? [], after.match(wanted) ?? []]
  const pairs = old.length === now.length ? old.flatMap((text, index): [string, string][] => (text === now[index] ? [] : [[text, now[index]!]])) : []
  return pairs.length === 1 ? pairs[0] : undefined
}
const centsOf = (text: string): Cents => Math.round(Number(text.replaceAll(',', '')) * 100)
const monthOf = (text: string): number => { const [, month, year] = text.split(' '); return Number(year) * 12 + monthNames.findIndex((name) => name === month) }
function lengthOf(text: string): number {
  const [count = '', unit = ''] = text.split(' ')
  return (inWords.includes(count) ? inWords.indexOf(count) : Number(count)) * (unit.startsWith('year') ? 12 : 1)
}
/** Worked out where one amount, one day or one length of time made way for another. */
export function effectOf(before: string, after: string): Effect | null {
  const money = onePair(before, after, amounts)
  if (money) {
    const [old, now] = [centsOf(money[0]), centsOf(money[1])]
    return { kind: 'money', by: now - old, share: old === 0 ? 0 : (now - old) / old, monthly: /\bmonthly\b|\ba month\b/.test(after) }
  }
  const [day, span] = [onePair(before, after, days), onePair(before, after, spans)]
  if (day && monthOf(day[1]) !== monthOf(day[0])) return { kind: 'later', months: monthOf(day[1]) - monthOf(day[0]) }
  return span ? { kind: 'longer', months: lengthOf(span[1]) - lengthOf(span[0]) } : null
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
    return [{ id, heading, kind: before === '' ? 'added' : after === '' ? 'removed' : 'changed', before, after, lead: around.lead, tail: around.tail, block: place.id, page: place.page, effect: pairs.map(({ old, now }) => (old && now ? effectOf(old.text, now.text) : null)).find((effect) => effect !== null) ?? null }]
  })
}
