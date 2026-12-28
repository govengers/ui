// Marks on a text that MarkdownView has drawn: the passage an answer quotes, and what a new version says
// that the one before did not. Done in the page, because a table and a paragraph are found the same way there.
import { cellsOf, isRow, plainOf } from '../rules/documents'

const textOf = (element: Element): string => (element.textContent ?? '').replace(/\s+/g, ' ').trim()

/** Marks the quoted passage and answers where it begins; whatever was marked before is plain again. */
export function markPassage(root: Element, quote: string): Element | undefined {
  for (const old of root.querySelectorAll('mark')) old.replaceWith(...old.childNodes)
  for (const old of root.querySelectorAll('[data-quoted]')) old.removeAttribute('data-quoted')
  root.normalize()
  if (isRow(quote)) {
    const wanted = new Set(quote.split('\n').map((line) => cellsOf(line).join('|')))
    const rows = [...root.querySelectorAll('tbody tr')].filter((row) => wanted.has([...row.children].map(textOf).join('|')))
    for (const row of rows) row.setAttribute('data-quoted', '')
    return rows[0]
  }
  const walker = document.createTreeWalker(root, 4 /* NodeFilter.SHOW_TEXT */)
  while (walker.nextNode()) {
    const node = walker.currentNode as Text
    const from = node.data.indexOf(quote)
    if (from < 0) continue
    const passage = node.splitText(from)
    passage.splitText(quote.length)
    const mark = document.createElement('mark')
    passage.replaceWith(mark)
    mark.append(passage)
    return mark
  }
  return undefined
}

/** Tints for a moment what this text has and `before` had not: cells of a table by their row and column, else whole paragraphs. */
export function markNew(root: Element, before: string): void {
  const cells = new Set<string>()
  const texts = new Set<string>()
  for (const part of before.split(/\n{2,}/)) {
    if (!isRow(part)) { texts.add(plainOf(part).replace(/\s+/g, ' ')); continue }
    const [heads = [], , ...rows] = part.split('\n').map(cellsOf)
    for (const row of rows) row.forEach((cell, at) => cells.add([row[0], heads[at], cell].join('|')))
  }
  for (const table of root.querySelectorAll('table')) {
    const heads = [...table.querySelectorAll('thead th')].map(textOf)
    for (const row of table.querySelectorAll('tbody tr')) [...row.children].forEach((cell, at) => {
      if (textOf(cell) !== '' && !cells.has([textOf(row.children[0]!), heads[at], textOf(cell)].join('|'))) cell.classList.add('ui-changed')
    })
  }
  for (const paragraph of root.querySelectorAll('p, li, h3, h4')) if (!texts.has(textOf(paragraph))) paragraph.classList.add('ui-changed')
}
