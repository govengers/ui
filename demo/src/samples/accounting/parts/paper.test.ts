// How the lines of an invoice go onto pages: none is lost, none is cut, and what is carried forward adds up.
import { expect, test } from 'bun:test'
import type { Invoice } from '../rules/types'
import { pagesOf, tailOf } from './paper'

const line = (index: number, text = `Line ${index}`): Invoice['lines'][number] => ({ text, qty: 1, unit: 'pcs', price: 100, tax: 'U19' })
const lines = (count: number): Invoice['lines'] => Array.from({ length: count }, (_, index) => line(index))
const tail = tailOf(2, ['Please pay.'])

test('a short invoice and a blank one are one page', () => {
  expect(pagesOf([], tail)).toHaveLength(1)
  expect(pagesOf(lines(3), tail)).toHaveLength(1)
})

test.each([12, 20, 33, 60, 200])('%i lines: each stands on one page, in order, with the sum of the pages before', (count) => {
  const pages = pagesOf(lines(count), tail)
  let next = 0
  for (const page of pages) {
    expect(page.carried).toBe(next * 100)
    expect(page.from).toBe(next)
    expect(page.to).toBeGreaterThanOrEqual(page.from)
    next = page.to
  }
  expect(next).toBe(count)
  if (count >= 60) expect(pages.length).toBeGreaterThan(1)
})

test('long texts take the room they need', () => {
  const long = Array.from({ length: 20 }, (_, index) => line(index, 'Programme with a very long description of everything that is in it. '.repeat(4)))
  expect(pagesOf(long, tail).length).toBeGreaterThan(pagesOf(lines(20), tail).length)
})
