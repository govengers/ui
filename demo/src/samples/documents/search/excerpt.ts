// A passage as it stands in the list: so much of it that one knows what it says, with the words that were
// looked for in it and marked.
import type { DocumentPlace } from '../document/address'
import { wordsOf, type Passage } from '../rules/search'

export interface Run { text: string; match: boolean }
const most = 180

/** `before`: so many letters may stand before the first of the words. */
export function excerptOf({ text, marks }: Pick<Passage, 'text' | 'marks'>, before = 48): Run[] {
  const first = marks[0]?.[0] ?? 0
  // It begins and ends between two words.
  const start = first <= before ? 0 : text.indexOf(' ', first - before) + 1
  const end = text.length - start <= most ? text.length : Math.max(marks[0]?.[1] ?? 0, text.lastIndexOf(' ', start + most))
  const runs: Run[] = []
  const add = (from: number, to: number, match: boolean): void => { if (to > from) runs.push({ text: text.slice(from, to), match }) }
  let at = start
  for (const [from, to] of marks) {
    if (from < at || to > end) continue
    add(at, from, false)
    add(from, to, true)
    at = to
  }
  add(at, end, false)
  if (start > 0) runs[0] = { ...runs[0]!, text: `… ${runs[0]!.text}` }
  if (end < text.length) runs.push({ text: ' …', match: false })
  return runs
}

/** Where the document opens: at the passage, with the words marked, all of them where they stand together. */
export function placeOf(passage: Passage | undefined, query: string): DocumentPlace {
  if (passage === undefined) return {}
  const words = wordsOf(query)
  return { page: passage.page, block: passage.block, find: passage.fit > words.length ? words.join(' ') : passage.text.slice(...passage.marks[0]!) }
}
