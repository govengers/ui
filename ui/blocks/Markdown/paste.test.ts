import { expect, test } from 'bun:test'
import { addressOf, rowsOf, rowsOfTabs, tableMarkdown } from './paste'

// The test DOM has one, but does not hand it out by itself.
globalThis.DOMParser ??= (window as unknown as { DOMParser: typeof DOMParser }).DOMParser

test('cells out of a spreadsheet become a markdown table, figures to the right', () => {
  const html = '<table><tr><td>Room</td><td>Boxes</td></tr><tr><td>Map\n cabinet</td><td>9</td></tr><tr><td>A | B</td><td>1,420</td></tr></table>'
  expect(tableMarkdown(rowsOf(html))).toBe([
    '| Room        | Boxes |',
    '| ----------- | ----: |',
    '| Map cabinet |     9 |',
    '| A \\| B      | 1,420 |',
  ].join('\n'))
})

test('cells over several columns keep the others in their place, short rows are filled up', () => {
  // A client over two invoices: the second amount stays under its heading.
  expect(rowsOf('<table><tr><td>Client</td><td>Invoice</td><td>Amount</td></tr><tr><td rowspan="2">Ostwind</td><td>2611-0087</td><td>1,240.00</td></tr><tr><td>2611-0102</td><td>912.40</td></tr></table>'))
    .toEqual([['Client', 'Invoice', 'Amount'], ['Ostwind', '2611-0087', '1,240.00'], ['Ostwind', '2611-0102', '912.40']])
  expect(rowsOf('<table><tr><td colspan="2">Hall</td><td>kg</td></tr><tr><td>a</td><td>b</td></tr></table>')).toEqual([['Hall', '', 'kg'], ['a', 'b', '']])
})

test('one cell, or a text with a tab in it, is no table', () => {
  expect(rowsOf('<table><tr><td>just this</td></tr></table>')).toEqual([])
  expect(rowsOf('<p>text</p>')).toEqual([])
  expect(rowsOfTabs('a\tb')).toEqual([])
  expect(rowsOfTabs('if (x) {\n\treturn\n}')).toEqual([])
  expect(rowsOfTabs('a\tb\r\n1\t2\r\n')).toEqual([['a', 'b'], ['1', '2']])
})

test('an address is one only when nothing stands beside it', () => {
  expect(addressOf(' https://example.org/a(b) ')).toBe('https://example.org/a%28b%29')
  expect(addressOf('see https://example.org')).toBeUndefined()
  expect(addressOf('javascript:alert(1)')).toBeUndefined()
})
