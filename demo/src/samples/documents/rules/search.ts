// The full-text search: words in any order, "words in quotation marks" as one phrase, without regard
// to case and accents. A document is found when all of it is somewhere in it; the passages are the
// blocks where it stands.
import { toFilterDocument, type FilterDocument } from '../../../../../ui/blocks/FacetFilter/facets'
import { dayOf } from '../model/time'
import type { SearchClause } from '../model/types'
import { textOf } from '../papers'

/** Same length as the text, so that a position in one is a position in the other. */
export const plain = (text: string): string => [...text].map((letter) => letter.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().slice(0, letter.length).padEnd(letter.length)).join('')

export function wordsOf(query: string): string[] {
  const phrases = [...query.matchAll(/"([^"]+)"?/g)].map((match) => match[1]!)
  return [...phrases, ...query.replace(/"[^"]*"?/g, ' ').split(/\s+/)].map((word) => plain(word.trim())).filter(Boolean)
}
export interface Passage {
  page: number
  block: string
  text: string
  /** Where the words stand in `text`. */
  marks: [start: number, end: number][]
}
export function passagesOf(paper: string, words: readonly string[]): Passage[] {
  return textOf(paper).flatMap(({ page, id, text }): Passage[] => {
    const flat = plain(text)
    const marks = words.flatMap((word) => {
      const found: [number, number][] = []
      for (let at = flat.indexOf(word); at >= 0; at = flat.indexOf(word, at + word.length)) found.push([at, at + word.length])
      return found
    }).sort(([one], [other]) => one - other)
    return marks.length === 0 ? [] : [{ page, block: id, text, marks }]
  })
}
/** Whether a document has all the words, in its title or on its pages. */
export function hasWords(title: string, paper: string | null, words: readonly string[]): boolean {
  if (words.length === 0) return true
  const all = `${plain(title)}\n${paper === null ? '' : textOf(paper).map(({ text }) => plain(text)).join('\n')}`
  return words.every((word) => all.includes(word))
}

/** The fields that hold a list: one of the chosen values is enough. */
export const listFields = [{ key: 'within', label: '', array: true }, { key: 'tags', label: '', array: true }]
/** Documents carry days and the filters ask for moments, midnight where the browser stands: the day of each says the same everywhere. */
export const inDays = (filter: FilterDocument): FilterDocument => JSON.parse(JSON.stringify(filter), (_, value: unknown) => (typeof value === 'string' && /^\d{4}-\d\d-\d\dT/.test(value) ? dayOf(value) : value)) as FilterDocument
export const filterOf = (where: readonly SearchClause[]): FilterDocument => inDays(toFilterDocument(where, { facets: listFields }))
