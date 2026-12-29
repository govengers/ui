// How an invoice goes onto pages: no line and no word of it is lost, and what is carried forward adds up.
import { expect, test } from 'bun:test'
import type { Invoice } from '../rules/types'
import { pagesOf, type PaperPage } from './paper'

const line = (index: number, text = `Line ${index}`): Invoice['lines'][number] => ({ text, qty: 1, unit: 'pcs', price: 100, tax: 'U19' })
const lines = (count: number): Invoice['lines'] => Array.from({ length: count }, (_, index) => line(index))
const pay = ['Please pay.']
const taxes = 2
/** The words of all pages, one after the other. */
const flat = (text: string): string => text.replace(/\s+/g, ' ').trim()
const itemsOf = (pages: PaperPage[], at: number): string => flat(pages.flatMap(({ rows }) => rows.filter((row) => row.at === at).map(({ text }) => text)).join(' '))
const notesOf = (pages: PaperPage[], at: number): string => flat(pages.flatMap(({ notes }) => notes.filter((note) => note.at === at).map(({ text }) => text)).join(' '))

test('a short invoice and a blank one are one page', () => {
  expect(pagesOf([], taxes, pay)).toHaveLength(1)
  expect(pagesOf(lines(3), taxes, pay)).toHaveLength(1)
})

test.each([12, 20, 33, 60, 200])('%i lines: each stands on one page, in order, with the sum of the pages before', (count) => {
  const pages = pagesOf(lines(count), taxes, pay)
  let next = 0
  for (const { rows, carried } of pages) {
    expect(carried).toBe(next * 100)
    expect(rows.map(({ at }) => at)).toEqual(Array.from({ length: rows.length }, (_, index) => next + index))
    next += rows.length
  }
  expect(next).toBe(count)
  expect(pages.map(({ sums }) => sums)).toEqual(pages.map((_, index) => index === pages.length - 1))
  // The sums are never alone.
  expect(pages.at(-1)!.rows.length).toBeGreaterThan(0)
  if (count >= 60) expect(pages.length).toBeGreaterThan(1)
})

test('long texts take the room they need', () => {
  const long = Array.from({ length: 20 }, (_, index) => line(index, 'Programme with a very long description of everything that is in it. '.repeat(4)))
  expect(pagesOf(long, taxes, pay).length).toBeGreaterThan(pagesOf(lines(20), taxes, pay).length)
})

test('a note of many short lines goes on over the page, and what comes after it is still said', () => {
  const note = Array.from({ length: 70 }, (_, index) => `${index + 1}. sheet`).join('\n')
  const pages = pagesOf(lines(3), taxes, [note, ...pay])
  expect(pages.length).toBeGreaterThan(1)
  expect([notesOf(pages, 0), notesOf(pages, 1)]).toEqual([flat(note), 'Please pay.'])
  expect(pages[0]).toMatchObject({ sums: true })
  // 138 mm are there under the letterhead: three lines of 7.6, the sums with 38, and rows of 4.9.
  expect(pages[0]!.notes[0]!.text.split('\n').length * 4.9 + 3 * 7.6 + 38).toBeLessThan(138)
  expect(pages.slice(1).every(({ carried, rows }) => carried === 0 && rows.length === 0)).toBe(true)
})

test('one item that is longer than a page goes on, its figures stand where it begins, and it is carried forward once', () => {
  const long = Array.from({ length: 700 }, (_, index) => `word${index}`).join(' ')
  const pages = pagesOf([line(0), line(1, long), line(2)], taxes, pay)
  expect(pages.length).toBeGreaterThan(1)
  expect(itemsOf(pages, 1)).toBe(long)
  expect(pages.flatMap(({ rows }) => rows).filter(({ at, goesOn }) => at === 1 && !goesOn)).toHaveLength(1)
  expect(pages.map(({ carried }) => carried)).toEqual([0, 200, 200, 200].slice(0, pages.length))
  expect(pages.at(-1)!.sums).toBe(true)
})
