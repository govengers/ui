// Finds words on pages that are drawn: in the text as it stands on the page, whatever elements it is
// broken into. Capitals and accents make no difference, any space counts as one.
import { boxIn, type Box } from './pages'

export interface Hit { page: number; boxes: Box[]; /** It with the words before and after it, as they are written. */ around: string; /** The text it begins in. */ at: Text }

/** As it is compared: small, without accents, one letter for one letter, so that places stay the same. */
export const plain = (text: string): string => [...text].map((letter) => {
  const bare = letter.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  return bare.length === letter.length ? bare : letter.toLowerCase().length === letter.length ? letter.toLowerCase() : letter
}).join('')

const block = /^(address|article|aside|blockquote|dd|div|dl|dt|figcaption|figure|footer|h[1-6]|header|hr|li|main|nav|ol|p|section|table|tbody|td|tfoot|th|thead|tr|ul)$/i

/** The text under an element as one line, and for each letter where it came from. */
function lineOf(root: Element): { text: string; written: string; from: { node: Text; offset: number }[] } {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
  let text = ''
  const from: { node: Text; offset: number }[] = []
  let last: { node: Text; offset: number } | undefined
  const space = (): void => {
    if (last && !text.endsWith(' ')) { text += ' '; from.push(last) }
  }
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node instanceof Element) {
      // Two cells or paragraphs beside each other are two words.
      if (block.test(node.tagName) || node.tagName === 'BR') space()
      continue
    }
    const written = (node as Text).data
    for (let offset = 0; offset < written.length; offset++) {
      last = { node: node as Text, offset }
      if (/\s/.test(written[offset]!)) space()
      else { text += written[offset]; from.push(last) }
    }
  }
  return { text: plain(text), written: text, from }
}

/** Some words to either side. */
function aroundOf(text: string, start: number, end: number, reach = 30): string {
  const [from, to] = [Math.max(0, start - reach), Math.min(text.length, end + reach)]
  // Whole words: what was cut off at the edges says nothing.
  const before = from === 0 ? text.slice(0, start) : text.slice(from, start).replace(/^\S*\s?/, '')
  const after = to === text.length ? text.slice(end) : text.slice(end, to).replace(/\s?\S*$/, '')
  return (before + text.slice(start, end) + after).trim()
}

/** Where a text has these words, both `plain`. `begins`: only where a word begins, so that "in" is not found in "begins". */
export function placesOf(text: string, words: string, begins = false): number[] {
  const places: number[] = []
  for (let at = text.indexOf(words); words !== '' && at >= 0; at = text.indexOf(words, at + words.length)) if (!begins || at === 0 || !/[\p{L}\p{N}]/u.test(text[at - 1]!)) places.push(at)
  return places
}

/** Every place of `words` on these pages, in reading order; the boxes are shares of each. A page that is a picture has no element. */
export function find(pages: readonly (Element | null | undefined)[], words: string, begins = false): Hit[] {
  const wanted = plain(words.trim().replace(/\s+/g, ' '))
  if (wanted === '') return []
  return pages.flatMap((page, index) => {
    if (!page) return []
    const { text, written, from } = lineOf(page)
    const outer = page.getBoundingClientRect()
    return placesOf(text, wanted, begins).map((at) => {
      const [first, end] = [from[at]!, from[at + wanted.length - 1]!]
      const range = document.createRange()
      range.setStart(first.node, first.offset)
      range.setEnd(end.node, end.offset + 1)
      return { page: index + 1, at: first.node, around: aroundOf(written, at, at + wanted.length), boxes: [...range.getClientRects()].filter(({ width, height }) => width > 0 && height > 0).map((rect) => boxIn(outer, rect)) }
    })
  })
}
