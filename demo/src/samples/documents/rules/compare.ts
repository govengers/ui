// Two versions of a document, clause by clause. Blocks find each other by their id, "2.1" belongs to
// the clause "2"; what differs inside a clause is said in words that went and words that came.
import { diffWords, type Segment } from '../../../../../ui/blocks/Diff/diff'
import { fieldKind } from '../model/fields'
import { monthNames } from '../model/time'
import type { Cents, Field } from '../model/types'
import { textOf, type PlacedBlock } from '../papers'
import { printDay, printMoney, readPrinted } from '../papers/print'

/** What a change comes to: the rent goes up by 736.00 a month, the lease runs two years longer. */
export type Effect =
  | { kind: 'money'; by: Cents; /** Of what it was. */ share: number; monthly: boolean }
  | { kind: 'later' | 'longer'; /** Below zero: earlier, shorter. */ months: number }

/** One stretch that differs. */
export interface Place {
  /** Only the words that differ, or the whole text when it came or went. */
  before: string
  after: string
  /** What a small difference needs to be understood: "31 March" before 2030 and 2032, "EUR" after an amount. */
  lead: string
  tail: string
}
export interface Change {
  /** The clause or section. */
  id: string
  heading: string
  kind: 'changed' | 'added' | 'removed'
  places: Place[]
  /** Where the first difference stands in the newer version, for the mark; in the older one when it went. */
  block: string
  page: number
  effect: Effect | null
}

const months: ReadonlySet<string> = new Set(monthNames)
const units: ReadonlySet<string> = new Set(['EUR', 'months', 'years', 'days', 'weeks', 'pallet', 'per'])

/** So few that each can be said by itself; more of them read better as one stretch that was rewritten. */
const most = 3
/** Words that stayed between two that changed: with so few of them it is one change. */
const between = 3
export function placesOf(before: string, after: string): Place[] {
  const segments = diffWords(before, after)
  const wordsIn = (index: number): string[] => segments[index]?.text.trim().split(' ') ?? []
  // Each stretch as the first and the last segment of it.
  const stretches: [number, number][] = []
  for (const [index, { kind }] of segments.entries()) {
    if (kind === 'same') continue
    const last = stretches.at(-1)
    if (last && (last[1] === index - 1 || (last[1] === index - 2 && wordsIn(index - 1).length <= between))) last[1] = index
    else stretches.push([index, index])
  }
  const place = ([from, to]: [number, number]): Place => {
    const text = (kind: Segment['kind']): string => segments.slice(from, to + 1).filter((each) => each.kind === kind || each.kind === 'same').map((each) => each.text).join('')
    const [lead, [tail = '']] = [wordsIn(from - 1), wordsIn(to + 1)]
    return { before: text('removed'), after: text('added'), lead: months.has(lead.at(-1) ?? '') ? lead.slice(-2).join(' ') : '', tail: units.has(tail) ? tail : '' }
  }
  return stretches.length > most ? [place([stretches[0]![0], stretches.at(-1)![1]])] : stretches.map(place)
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

const saidAt = ({ lead, tail }: Place, words: string): string => [lead, words, tail].filter(Boolean).join(' ')
/**
 * What stood where `now` stands today: a clause can differ in more than one place, the day it begins on
 * and the day it ends on. `now` itself when that place is the same, null when nothing can be said.
 */
export function wordsBefore({ places }: Pick<Change, 'places'>, now: string): string | null {
  const place = places.find((each) => saidAt(each, each.after) === now || saidAt({ ...each, tail: '' }, each.after) === now)
  if (place !== undefined) return place.before === '' ? null : saidAt(place, place.before)
  return places.some(({ after }) => after.includes(now)) ? null : now
}

/**
 * A fact of the newer version as the older one has it: `words` as they stand there, `value` as the table keeps it, empty when the
 * words are no such value. Undefined where both say the same, null where the older one says nothing about it.
 */
export function factBefore({ key, value, anchor }: Pick<Field, 'key' | 'value' | 'anchor'>, changes: readonly Change[]): { words: string; value: string } | null | undefined {
  const change = changes.find(({ id }) => anchor !== null && id === clauseOf(anchor))
  if (change === undefined) return undefined
  const kind = fieldKind(key)
  const now = kind === 'day' ? printDay(value) : kind === 'money' ? printMoney(Number(value)) : value
  const words = wordsBefore(change, now)
  if (words === null) return null
  return words === now ? undefined : { words, value: kind === 'text' ? words : String(readPrinted(words.replace(/ EUR$/, '')) ?? '') }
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
    const places = pairs.flatMap(({ old, now }) => (old && now && old.label === undefined ? placesOf(old.text, now.text) : [{ before: valueOf(old), after: valueOf(now), lead: '', tail: '' }]))
    const kind = places.every((each) => each.before === '') ? 'added' : places.every((each) => each.after === '') ? 'removed' : 'changed'
    const heading = place.label ?? (at(left, id)?.heading ? at(left, id) : at(right, id))?.text.replace(/^\d+ /, '') ?? ''
    return [{ id, heading, kind, places, block: place.id, page: place.page, effect: pairs.map(({ old, now }) => (old && now ? effectOf(old.text, now.text) : null)).find((effect) => effect !== null) ?? null }]
  })
}
