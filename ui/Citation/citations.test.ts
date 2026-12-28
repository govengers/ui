import { expect, test } from 'bun:test'
import { markCitations, type CitationSource } from './citations'

const sources: CitationSource[] = [{ title: 'Handbook' }, { title: 'Incident' }]
function marked(html: string) {
  const root = document.createElement('div')
  root.innerHTML = html
  const made = markCitations(root, sources, (n, source) => `Source ${n}: ${source.title}`)
  return { root, made, again: () => markCitations(root, sources, (n, source) => `Source ${n}: ${source.title}`) }
}

test('a number in brackets becomes a button with the name of its source, behind its word and the full stop', () => {
  const { root, made } = marked('<p>The limit is 20 minutes [1]. The rest [2][1]</p>')
  expect(made).toBe(3)
  expect([...root.querySelectorAll('button')].map((mark) => [mark.textContent, mark.getAttribute('aria-label'), mark.type])).toEqual([['1', 'Source 1: Handbook', 'button'], ['2', 'Source 2: Incident', 'button'], ['1', 'Source 1: Handbook', 'button']])
  expect([...root.querySelectorAll('.ui-citation-keep')].map((one) => one.textContent)).toEqual(['minutes.1', 'rest2'])
  expect(root.textContent).toBe('The limit is 20 minutes.1 The rest21')
  expect(marked('<p>(see the handbook [1]).</p>').root.textContent).toBe('(see the handbook1).')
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
  expect(root.querySelector('p')!.textContent).toBe('14 minutes,2 and then [3] nothing')
})

test('what is selected stays selected when the sources come later', () => {
  const root = document.createElement('div')
  root.innerHTML = '<p><b>8 orders</b> are late [1]. The oldest is due since October [2].</p>'
  const paragraph = root.firstElementChild!
  const all = document.createRange()
  all.selectNodeContents(paragraph)
  const words = document.createRange()
  words.setStart(paragraph.lastChild!, 15)
  words.setEnd(paragraph.lastChild!, 28)
  expect(words.toString()).toBe('The oldest is')
  markCitations(root, sources, (n) => `Source ${n}`)
  expect(all.toString()).toBe(paragraph.textContent!)
  expect(words.toString()).toBe('The oldest is')
})

test('many numbers in a row may break into lines, the first stays with its word and the last with a closing bracket', () => {
  const pieces = (html: string) => [...marked(html).root.querySelector('p')!.children].map((one) => one.textContent)
  expect(pieces('<p>rest [1][2][1].</p>')).toEqual(['rest.1', '2', '1'])
  expect(pieces('<p>(see [1][2][1])</p>')).toEqual(['(see1', '2', '1)'])
})

test('sources that change give the marks their names, and one that nobody has any more is a number in brackets again', () => {
  const { root } = marked('<p>One [1], two [2]</p>')
  markCitations(root, [{ title: 'Handbook 2027' }], (n, source) => `Source ${n}: ${source.title}`)
  expect([...root.querySelectorAll('button')].map((mark) => mark.getAttribute('aria-label'))).toEqual(['Source 1: Handbook 2027'])
  expect(root.textContent).toBe('One,1 two[2]')
})
