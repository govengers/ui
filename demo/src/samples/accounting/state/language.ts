// The sample speaks two languages, and what stands in its books does, too: an invoice whose lines were
// seeded as "Flyers A6" says "Handzettel A6" on a German page. What the visitor wrote themselves stays.
// Only a sample needs this; the views show `line.text` as they would in a real application.
import { inGerman } from '../seed.de'
import { tell } from './books'

const inEnglish = Object.fromEntries(Object.entries(inGerman).map(([en, de]) => [de, en]))
interface Written { text?: string; lines?: readonly { text: string }[] }

export function speak(language: string): void {
  const said = language === 'de' ? inGerman : inEnglish
  const turn = <Part extends { text?: string }>(part: Part): Part => (part.text !== undefined && said[part.text] ? { ...part, text: said[part.text]! } : part)
  tell((row) => {
    const { lines } = row as Written
    const turned = turn(row as Written)
    return lines?.some(({ text }) => said[text]) ? { ...turned, lines: lines.map(turn) } : turned
  })
}
