// The full-text search: words in any order, "words in quotation marks" as one phrase, without regard
// to case and accents. A document is found when all of it is somewhere in it; the passages are the
// blocks where it stands.
import { valueOf } from '../model/fields'
import { textOf } from '../papers'
import type { DocumentRow, SearchWhere } from '../model/types'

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

export function matches(document: DocumentRow, where: SearchWhere, inside: (folder: string, of: string) => boolean): boolean {
  const { types, partner, folder, tag, states, amountFrom, from, to, endsBefore, inspectionIn } = where
  return (types === undefined || (document.type !== null && types.includes(document.type)))
    && (partner === undefined || document.partner === partner)
    && (folder === undefined || (document.folder !== null && inside(document.folder, folder)))
    && (tag === undefined || document.tags.includes(tag))
    && (states === undefined || states.includes(document.state))
    && (amountFrom === undefined || (document.amount ?? 0) >= amountFrom)
    && (from === undefined || (document.date ?? '') >= from)
    && (to === undefined || (document.date !== null && document.date <= to))
    && (endsBefore === undefined || (document.endsOn !== null && document.endsOn < endsBefore))
    && (inspectionIn === undefined || valueOf(document.fields, 'nextInspection')?.startsWith(inspectionIn) === true)
}
