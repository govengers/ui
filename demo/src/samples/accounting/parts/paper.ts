// How an invoice falls into pages: as many lines on each as have room, never the sums alone on a page, and
// a text that is longer than its page goes on over it. All of it in millimetres of the paper, so it is the
// same at every size on the screen and in print.
import type { Invoice } from '../rules/types'
import { lineSum, sum } from '../rules/money'

/** Room for lines: under the letterhead of the first page, and under the short head of the others. */
const room = { first: 138, next: 224 } as const
const row = { one: 7.6, more: 4.9, carried: 7.6 } as const
/** What stands around the sums, a row of them, and the space under a note. */
const sums = { around: 14, one: 6 } as const
const note = { line: 4.9, after: 1.8 } as const
/** About so many letters stand beside each other in the column of the words, and in a note. */
const letters = { item: 44, note: 95 } as const

const linesOf = (text: string, across: number): number => sum(text.split('\n').map((part) => Math.max(1, Math.ceil(part.length / across))))
const heightOf = (text: string): number => row.one + row.more * (linesOf(text, letters.item) - 1)

/** As much of a text as stands in so many lines, cut between two words, and what is left of it. */
function cut(text: string, count: number, across: number): [string, string] {
  if (linesOf(text, across) <= count) return [text, '']
  let used = 0
  let at = 0
  for (const part of text.split('\n')) {
    const height = linesOf(part, across)
    if (used + height > count) {
      const most = (count - used) * across
      if (most > 0) at += Math.max(part.lastIndexOf(' ', most), 0) || most
      break
    }
    used += height
    at += part.length + 1
  }
  return [text.slice(0, at).trimEnd(), text.slice(at).trimStart()]
}

/** `at`: which line of the invoice. `goesOn`: it began on the page before, and its figures stand there. */
export interface PaperRow { at: number; text: string; goesOn: boolean }
export interface PaperPage {
  rows: PaperRow[]
  /** What the lines before it come to, in cents: "Carried forward". 0 on the first page. */
  carried: number
  sums: boolean
  /** `at`: which of the notes under the sums. */
  notes: { at: number; text: string }[]
}

/** `taxes`: how many rows of tax the sums have. */
export function pagesOf(lines: Invoice['lines'], taxes: number, notes: readonly string[]): PaperPage[] {
  const pages: PaperPage[] = [{ rows: [], carried: 0, sums: false, notes: [] }]
  let space: number = room.first
  const page = (): PaperPage => pages.at(-1)!
  const turn = (carried: number): void => {
    pages.push({ rows: [], carried, sums: false, notes: [] })
    space = room.next - (carried === 0 ? 0 : row.carried)
  }
  const under = sums.around + sums.one * (taxes + 2)
  /** The sums and the first line that says when to pay stay with the last line. */
  const least = under + (notes.length > 0 ? note.line + note.after : 0)

  lines.forEach((line, index) => {
    const before = sum(lines.slice(0, index).map(lineSum))
    // A line that goes on to the next page leaves room for the sum that goes with it.
    const needs = index === lines.length - 1 ? least : row.carried
    const all = heightOf(line.text) + needs
    // One that no page can hold begins here, if there is room to begin.
    if (space < all && page().rows.length > 0 && (all <= room.next - row.carried || space < room.first / 4)) turn(before)
    let [here, left] = ['', line.text]
    for (let goesOn = false; ; goesOn = true) {
      ;[here, left] = space >= heightOf(left) + needs ? [left, ''] : cut(left, Math.max(1, Math.floor((space - row.carried - row.one) / row.more) + 1), letters.item)
      page().rows.push({ at: index, text: here, goesOn })
      space -= heightOf(here)
      if (left === '') break
      turn(before + lineSum(line))
    }
    if (index === lines.length - 1 && space < least) turn(before + lineSum(line))
  })
  page().sums = true
  space -= under
  notes.forEach((text, at) => {
    let left = text
    while (left !== '') {
      const fits = Math.floor((space - note.after) / note.line)
      if (fits < 1) {
        turn(0)
        continue
      }
      const [here, more] = cut(left, fits, letters.note)
      page().notes.push({ at, text: here })
      space -= linesOf(here, letters.note) * note.line + note.after
      left = more
    }
  })
  return pages
}
