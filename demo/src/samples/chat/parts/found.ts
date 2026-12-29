// The words that were looked for, marked in what is drawn already: in running text with links and lists no
// element can be put around them, so the browser lays a highlight over the letters (CSS Custom Highlight API).
import { highlight } from '../../../../../ui/listbox'

export const foundName = 'chat-found'

/** Marks the words in every element that is given, and nothing else any more. A browser that cannot do it shows the text as it is. */
export function markFound(elements: Iterable<Element>, query: string): void {
  if (typeof CSS === 'undefined' || !('highlights' in CSS)) return
  const ranges: Range[] = []
  for (const element of elements) {
    const nodes = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    for (let node = nodes.nextNode(); node !== null; node = nodes.nextNode()) {
      let at = 0
      for (const { text, match } of highlight(node.textContent ?? '', query)) {
        if (match) {
          const range = new Range()
          range.setStart(node, at)
          range.setEnd(node, at + text.length)
          ranges.push(range)
        }
        at += text.length
      }
    }
  }
  if (ranges.length === 0) CSS.highlights.delete(foundName)
  else CSS.highlights.set(foundName, new Highlight(...ranges))
}
