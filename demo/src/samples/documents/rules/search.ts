// The full-text search: words in any order, "words in quotation marks" as one phrase, without regard
// to case and accents. A word is found where one begins: a lease is not in "please", and "invoice" is in "invoiced".
// A document is found when all of it is somewhere in it; the passages are the blocks where it stands.
import { toFilterDocument, type FilterDocument } from '../../../../../ui/blocks/FacetFilter/facets'
import { fromQuery as daysNamed } from '../../../../../ui/blocks/RangePicker/range'
import { placesOf, plain } from '../../../../../ui/blocks/PageViewer/find'
import { dayOf } from '../model/time'
import type { Day, SearchClause } from '../model/types'
import { textOf, type Block } from '../papers'

export { plain }

/** A phone writes “curved” quotation marks, and German has its own: they mean the same. */
export const straight = (query: string): string => query.replace(/[“”„«»]/g, '"')
export function wordsOf(asked: string): string[] {
  const query = straight(asked)
  const phrases = [...query.matchAll(/"([^"]+)"?/g)].map((match) => match[1]!)
  return [...phrases, ...query.replace(/"[^"]*"?/g, ' ').split(/\s+/)].map((word) => plain(word.trim())).filter(Boolean)
}
const places = (text: string, word: string): number[] => placesOf(text, word, true)
export const has = (text: string, word: string): boolean => places(text, word).length > 0
export interface Passage {
  page: number
  block: string
  text: string
  /** Where the words stand in `text`. */
  marks: [start: number, end: number][]
  /** How well it fits: a point for each word that is in it, and one when they stand there as they were asked for. */
  fit: number
  /** It stands in this version and not in the current one. */
  version?: number
  /** The version that counts does not say this. */
  draft?: true
}
/** A number, and not a day like 27.12.2026. */
const isFigure = (cell: string): boolean => /^[\u2212-]?\d[\d.,]*$/.test(cell) && !/^\d+\.\d+\.\d+$/.test(cell)
/** As it is read alone: a name and its value with a colon between them, and the figures of a row with what their column is called. */
function sentenceOf({ text, label, cells }: Block, head: readonly string[]): string {
  if (label !== undefined) return `${label}: ${text.slice(label.length + 1)}`
  return cells ? cells.map((cell, column) => (isFigure(cell) && head[column] ? `${head[column]} ${cell}` : cell)).join(', ') : text
}
/** The best ones first, and those that fit as well in the order one reads: sentences before headings. `title`: what the document is called; a heading does not say it again. */
export function passagesOf(paper: string, words: readonly string[], title = ''): Passage[] {
  const phrase = words.join(' ')
  let head: readonly string[] = []
  const all = textOf(paper).flatMap((of): (Passage & { heading: boolean; named: boolean })[] => {
    const { page, id } = of
    if (of.head) head = of.head
    const sentence = sentenceOf(of, head)
    // Words that stand together only across two cells are found where the line says them as the page does.
    const text = words.every((word) => has(plain(sentence), word) || !has(plain(of.text), word)) ? sentence : of.text
    const flat = plain(text)
    const marks = words.flatMap((word) => places(flat, word).map((at): [number, number] => [at, at + word.length])).sort(([one], [other]) => one - other)
    return marks.length === 0 ? [] : [{ page, block: id, heading: of.heading === true, named: of.heading === true && plain(title).includes(plain(of.text)), text, marks, fit: words.filter((word) => has(flat, word)).length + Number(flat.includes(phrase)) }]
  })
  // "4 Notice" says nothing that the sentence under it does not say.
  const said = all.filter(({ block, fit }) => !all.some((under) => under.block.startsWith(`${block}.`) && under.fit >= fit))
  // Whom it is from and what it is stand with every document that is found: the head of the paper says it again, unless it is all there is.
  const best = [['from', 'title'], ['from'], []].map((head) => said.filter(({ block }) => !head.includes(block))).find((some) => some.length > 0) ?? []
  return best.filter(({ named }) => !named).sort((one, other) => other.fit - one.fit || Number(one.heading) - Number(other.heading)).map(({ page, block, text, marks, fit }) => ({ page, block, text, marks, fit }))
}
/** While a newer version waits to be agreed the one that counts is searched, too. What only one of them says is told apart, and what counts comes first. */
export function passagesOfBoth(paper: string, agreed: { number: number; paper: string }, words: readonly string[], title = ''): Passage[] {
  const [now, before] = [passagesOf(paper, words, title), passagesOf(agreed.paper, words, title)]
  const saidIn = (all: readonly Passage[], { block, text }: Passage): boolean => all.some((each) => each.block === block && each.text === text)
  return [
    ...before.filter((passage) => !saidIn(now, passage)).map((passage): Passage => ({ ...passage, version: agreed.number })),
    ...now.map((passage): Passage => (saidIn(before, passage) ? passage : { ...passage, draft: true })),
  ].sort((one, other) => other.fit - one.fit)
}
/** Whether a document has all the words, in its title or on its pages. */
export function hasWords(title: string, paper: string | null, words: readonly string[]): boolean {
  if (words.length === 0) return true
  const all = `${plain(title)}\n${paper === null ? '' : textOf(paper).map(({ text }) => plain(text)).join('\n')}`
  return words.every((word) => has(all, word))
}

/** The fields that hold a list: one of the chosen values is enough. */
export const listFields = [{ key: 'within', label: '', array: true }, { key: 'tags', label: '', array: true }]
/** Documents carry days and the filters ask for moments, midnight where the browser stands: the day of each says the same everywhere. */
export const inDays = (filter: FilterDocument): FilterDocument => JSON.parse(JSON.stringify(filter), (_, value: unknown) => (typeof value === 'string' && /^\d{4}-\d\d-\d\dT/.test(value) ? dayOf(value) : value)) as FilterDocument
/** "This month" of a saved search is the month of `today`, not the one it was saved in. */
export const filterOf = (where: readonly SearchClause[], today: Day): FilterDocument => inDays(toFilterDocument(where.map((clause) => (clause.days?.calendar ? { ...clause, days: daysNamed(clause.days.calendar, today) } : clause)), { facets: listFields }))
