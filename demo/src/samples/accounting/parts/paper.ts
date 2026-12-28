// How an invoice falls into pages: as many lines on each as have room, never the sums alone on a page. All
// of it in millimetres of the paper, so it is the same at every size on the screen and in print.
import type { Invoice } from '../rules/types'
import { sum } from '../rules/money'

/** Room for lines: under the letterhead of the first page, and under the short head of the others. */
const room = { first: 138, next: 224 } as const
const row = { one: 7.6, more: 4.9, carried: 7.6 } as const
/** About so many letters of a line stand beside each other in the column of the words. */
const letters = 44

const heightOf = ({ text }: Invoice['lines'][number]): number => row.one + row.more * (sum(text.split('\n').map((part) => Math.max(1, Math.ceil(part.length / letters)))) - 1)

export interface PaperPage {
  /** The first line on it and the one after its last. */
  from: number
  to: number
  /** What the lines before it come to, in cents: "Carried forward". 0 on the first page. */
  carried: number
}

/** `tail`: what stands under the lines, in millimetres. */
export function pagesOf(lines: Invoice['lines'], tail: number): PaperPage[] {
  const pages: PaperPage[] = [{ from: 0, to: 0, carried: 0 }]
  const left = (): number => (pages.length === 1 ? room.first : room.next - row.carried)
  let space = left()
  const turn = (index: number): void => {
    pages.push({ from: index, to: index, carried: sum(lines.slice(0, index).map((line) => Math.round(line.qty * line.price))) })
    space = left()
  }
  lines.forEach((line, index) => {
    const height = heightOf(line)
    // A line that goes on to the next page leaves room for the sum that goes with it.
    const needs = index === lines.length - 1 ? tail : row.carried
    if (space < height + needs && index > pages.at(-1)!.from) turn(index)
    space -= height
    pages.at(-1)!.to = index + 1
  })
  return pages
}

/** What stands under the lines: a row per tax, net and total, a paragraph per note. */
export const tailOf = (taxes: number, notes: readonly string[]): number => 14 + 6 * (taxes + 2) + sum(notes.map((note) => 7 + 4.9 * Math.floor(note.length / 95)))
