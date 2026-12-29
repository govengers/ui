// The sample speaks two languages, and what stands in its books does, too: an invoice whose lines were
// seeded as "Flyers A6" says "Handzettel A6" on a German page. What the visitor wrote themselves stays.
// Only a sample needs this; the views show `line.text` as they would in a real application.
import { inGerman } from '../seed.de'
import { atReset, tell } from './books'

const inEnglish = Object.fromEntries(Object.entries(inGerman).map(([en, de]) => [de, en]))
interface Written { text?: string; lines?: readonly { text: string }[] }

/** By record, the texts that stood there in the other language before anybody changed it: somebody wrote them so, and they stay. */
const theirs = new Map<string, Set<string>>()
/** What the books speak now. They begin in English. */
let spoken = 'en'
atReset(() => { theirs.clear(); spoken = 'en' })

export function speak(language: string): void {
  const to = language === 'de' ? 'de' : 'en'
  const [said, back] = to === 'de' ? [inGerman, inEnglish] : [inEnglish, inGerman]
  const turns = spoken !== to
  spoken = to
  tell((row, key = '') => {
    const own = theirs.get(key)
    const turn = <Part extends { text?: string }>(part: Part): Part => {
      if (part.text === undefined || own?.has(part.text)) return part
      return said[part.text] ? { ...part, text: said[part.text]! } : part
    }
    const { lines } = row as Written
    const turned = turn(row as Written)
    return lines?.some((line) => turn(line) !== line) ? { ...turned, lines: lines.map(turn) } : turned
  }, (row, key) => {
    if (!turns) return
    const written = [row as Written, ...((row as Written).lines ?? [])].flatMap(({ text }) => (text !== undefined && back[text] && !said[text] ? [text] : []))
    if (written.length > 0) theirs.set(key, new Set([...(theirs.get(key) ?? []), ...written]))
  })
}
