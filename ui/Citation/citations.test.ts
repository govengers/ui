import { expect, test } from 'bun:test'
import { markCitations, type CitationSource } from './citations'

const sources: CitationSource[] = [{ title: 'Handbook' }, { title: 'Incident' }]
function marked(html: string) {
  const root = document.createElement('div')
  root.innerHTML = html
  const made = markCitations(root, sources, (n, source) => `Source ${n}: ${source.title}`)
  return { root, made, again: () => markCitations(root, sources, () => 'again') }
}

test('a number in brackets becomes a button with the name of its source, together with its word and full stop', () => {
  const { root, made } = marked('<p>The limit is 20 minutes [1]. The rest [2][1]</p>')
  expect(made).toBe(3)
  expect([...root.querySelectorAll('button')].map((mark) => [mark.textContent, mark.getAttribute('aria-label'), mark.type])).toEqual([['1', 'Source 1: Handbook', 'button'], ['2', 'Source 2: Incident', 'button'], ['1', 'Source 1: Handbook', 'button']])
  expect([...root.querySelectorAll('.ui-citation-keep')].map((one) => one.textContent)).toEqual(['minutes1.', 'rest21'])
  expect(root.textContent).toBe('The limit is 20 minutes1. The rest21')
})

test('a number without a source, code, a link and a list without citations stay as they are', () => {
  const html = '<p>See [7] and <code>rows[1]</code> or <a href="#a">note [1]</a></p><div data-citations="off">[1]</div>'
  const { root, made } = marked(html)
  expect(made).toBe(0)
  expect(root.innerHTML).toBe(html)
})

test('a text that is marked already gets nothing new, so the page is not drawn again and again', () => {
  const { root, again } = marked('<p>One [1], none [9]</p>')
  const before = root.innerHTML
  expect(again()).toBe(0)
  expect(root.innerHTML).toBe(before)
})

test('the text around stays in order', () => {
  const { root } = marked('<p><strong>14 minutes</strong> [2], and then [3] nothing</p>')
  expect(root.querySelector('p')!.textContent).toBe('14 minutes 2, and then [3] nothing'.replace('minutes 2', 'minutes2'))
})
