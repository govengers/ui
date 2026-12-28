// Sources behind an answer: the numbers in the text ([2]) become buttons once it stands on the page.
// Done in the page and not in the markdown: the text may come from any renderer, and it is still being
// written while somebody reads the first line.
import type { IconName } from '../Icon/icons'

export interface CitationSource {
  /** What it is: "Operations manual", "Order SO-10418". */
  title: string
  /** Where in it, and as of when: "Chapter 4.2, valid since 01.10.2026". */
  place?: string | undefined
  /** The passage word for word. An answer that cites shows what it read. */
  quote?: string | undefined
  /** Where it opens; without it the card emits `open` only. */
  href?: string | undefined
  icon?: IconName | undefined
  /** It was there when the answer was written. */
  gone?: boolean | undefined
}

/**
 * Marks as they are written, brackets around the number of a source, from 1, with the end of the word
 * before them and the full stop behind. The number is set after the stop, as in print: before it the
 * stop floats behind the box. A line may break before a button, whatever character stands beside it, so
 * the end of the word, the stop and the first number are kept together by hand: a long word in a narrow
 * column can still break before them. Before every further number it may break.
 */
const pattern = /([^\s[]{0,6}?)[^\S\n]*(\[\d{1,3}\](?:\s*\[\d{1,3}\])*)([.,;:!?)]*)/g
/** Numbers in brackets that are something else: code, the words of a link, a mark that is made already. */
const others = 'code, pre, a, button, [data-citations="off"]'

/**
 * Turns `[2]` into a button wherever the text names one of the sources; answers how many it made. One that is
 * made already gets the name its source has now, and is `[2]` again when nobody has that source any more.
 */
export function markCitations(root: Element, sources: readonly CitationSource[], name: (n: number, source: CitationSource) => string): number {
  for (const mark of root.querySelectorAll<HTMLElement>('.ui-citation-mark[data-source]')) {
    const n = Number(mark.dataset['source'])
    const source = sources[n - 1]
    if (!source) mark.replaceWith(`[${n}]`)
    else if (mark.getAttribute('aria-label') !== name(n, source)) mark.setAttribute('aria-label', name(n, source))
  }
  const walker = document.createTreeWalker(root, 4 /* NodeFilter.SHOW_TEXT */)
  const texts: Text[] = []
  while (walker.nextNode()) {
    const node = walker.currentNode as Text
    if (node.data.includes('[') && !node.parentElement?.closest(others)) texts.push(node)
  }
  let made = 0
  for (const node of texts) {
    // From the end on, and cut instead of replaced: what somebody has selected in the text around them stays selected.
    for (const match of [...node.data.matchAll(pattern)].reverse()) {
      const [whole, word, written, stop] = match as unknown as [string, string, string, string]
      const numbers = [...written.matchAll(/\d+/g)].map(Number)
      if (!numbers.some((n) => sources[n - 1])) continue
      const [first, ...more] = numbers.map((n) => (sources[n - 1] ? button(n, name(n, sources[n - 1]!)) : ` [${n}]`))
      const parts: (Node | string)[] = !stop.startsWith(')') ? [keep(word, stop, first!), ...more]
        : more.length === 0 ? [keep(word, first!, stop)] : [keep(word, first!), ...more.slice(0, -1), keep(more.at(-1)!, stop)]
      made += numbers.filter((n) => sources[n - 1]).length
      const cut = node.splitText(match.index)
      cut.splitText(whole.length)
      cut.replaceWith(...parts)
    }
  }
  return made
}

/** What no line breaks between. */
function keep(...parts: (Node | string)[]): HTMLElement {
  const together = document.createElement('span')
  together.className = 'ui-citation-keep'
  together.append(...parts)
  return together
}

function button(n: number, label: string): HTMLButtonElement {
  const mark = document.createElement('button')
  mark.type = 'button'
  mark.className = 'ui-citation-mark'
  mark.dataset['source'] = String(n)
  mark.dataset['unspoken'] = ''
  mark.setAttribute('aria-haspopup', 'dialog')
  mark.setAttribute('aria-label', label)
  mark.textContent = String(n)
  return mark
}
