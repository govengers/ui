// What a message says, as far as the application reads it: names, the first sentence, the question.
import type { Id, Person } from '../types'

const name = /(?<![\p{L}\d])@(\p{L}+(?: \p{L}+)?)/gu

/** Who a text names: "@Ines", "@Seun Adeyi". A second word that is no surname belongs to the sentence. */
export function mentioned(text: string, people: readonly Person[]): Id[] {
  const found = [...text.matchAll(name)].flatMap(([, written = '']) => {
    const first = written.split(' ')[0]!.toLowerCase()
    return people.find((person) => person.name.toLowerCase() === written.toLowerCase()) ?? people.find((person) => firstName(person).toLowerCase() === first) ?? []
  })
  return [...new Set(found.map(({ id }) => id))]
}

export const firstName = (person: Pick<Person, 'name'>): string => person.name.split(' ')[0]!

/** Sentences of running text; tables, list signs and marks are left out. "Wed 20.01., 14:00" is not an end. */
export function sentencesOf(text: string): string[] {
  const plain = text.split('\n').filter((line) => !line.trimStart().startsWith('|')).join(' ').replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim()
  return plain.split(/(?<=[.?!])\s+(?=[\p{Lu}@\d])/u).filter(Boolean)
}

/** The first sentence without its full stop: what a thread is called until somebody names it. */
export const firstSentence = (text: string): string => (sentencesOf(text)[0] ?? '').replace(/\.$/, '')

/** The last thing a text asks, without the words that lead up to it: "label centre at 1,050 or 1,150 mm?" */
export function questionIn(text: string): string | undefined {
  const question = sentencesOf(text).filter((sentence) => sentence.endsWith('?')).at(-1)
  if (question === undefined) return undefined
  const asked = question.split(': ').at(-1)!.replace(/^@\p{L}+(?: \p{Lu}\p{L}+)?,? /u, '')
  return asked.charAt(0).toUpperCase() + asked.slice(1)
}

/** Whether a whole word stands in a text: "pane" is not in "panel". */
export function hasWord(text: string, word: string): boolean {
  const escaped = word.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return escaped !== '' && new RegExp(`(?<![\\p{L}\\d])${escaped}(?![\\p{L}\\d])`, 'iu').test(text)
}
