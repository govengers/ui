// The full-text search: words in any order, "words in quotation marks" as one phrase, without regard
// to case and accents. A word is found where one begins: a lease is not in "please", and "invoice" is in "invoiced".
// A document is found when all of it is somewhere in it; the passages are the blocks where it stands.
import { toFilterDocument, type FilterDocument } from '../../../../../ui/blocks/FacetFilter/facets'
import { placesOf, plain } from '../../../../../ui/blocks/PageViewer/find'
import { dayOf } from '../model/time'
import type { SearchClause } from '../model/types'
import { textOf } from '../papers'

export { plain }

export function wordsOf(query: string): string[] {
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
}
/** The best ones first, and those that fit as well in the order one reads. */
export function passagesOf(paper: string, words: readonly string[]): Passage[] {
  const phrase = words.join(' ')
  const all = textOf(paper).flatMap(({ page, id, text }): Passage[] => {
    const flat = plain(text)
    const marks = words.flatMap((word) => places(flat, word).map((at): [number, number] => [at, at + word.length])).sort(([one], [other]) => one - other)
    return marks.length === 0 ? [] : [{ page, block: id, text, marks, fit: words.filter((word) => has(flat, word)).length + Number(flat.includes(phrase)) }]
  })
  // "4 Notice" says nothing that the sentence under it does not say.
  const said = all.filter(({ block, fit }) => !all.some((under) => under.block.startsWith(`${block}.`) && under.fit >= fit))
  // Whom it is from stands with every document that is found: the letterhead says it again, unless it is all there is.
  const more = said.filter(({ block }) => block !== 'from')
  return (more.length > 0 ? more : said).sort((one, other) => other.fit - one.fit)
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
export const filterOf = (where: readonly SearchClause[]): FilterDocument => inDays(toFilterDocument(where, { facets: listFields }))
