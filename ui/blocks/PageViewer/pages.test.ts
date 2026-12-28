// The arithmetic of pages, and words in a text that is broken into elements.
import { afterAll, beforeAll, expect, test } from 'bun:test'
import { find, plain } from './find'
import { boxIn, markAt, pageInView, sizeOf } from './pages'

const rect = (left: number, top: number, width: number, height: number): DOMRect => ({ left, top, width, height, x: left, y: top, right: left + width, bottom: top + height, toJSON: () => null })
test('of marks inside each other the smallest is meant', () => {
  const table = { id: 'table', box: { x: 0.1, y: 0.4, width: 0.8, height: 0.3 } }
  const total = { id: 'total', box: { x: 0.7, y: 0.6, width: 0.1, height: 0.02 } }
  expect(markAt([table, total], 0.75, 0.61)).toBe(total)
  expect(markAt([table, total], 0.2, 0.5)).toBe(table)
  expect(markAt([table, total], 0.05, 0.1)).toBeUndefined()
  // A finger meets a figure that is a few pixels high, and of two the nearer one.
  const [net, vat] = [{ box: { x: 0.8, y: 0.6, width: 0.05, height: 0.01 } }, { box: { x: 0.8, y: 0.63, width: 0.05, height: 0.01 } }]
  expect(markAt([net, vat], 0.82, 0.58)).toBeUndefined()
  expect(markAt([net, vat], 0.82, 0.58, undefined, { width: 0.06, height: 0.06 })).toBe(net)
  expect(markAt([net, vat], 0.82, 0.622, undefined, { width: 0.06, height: 0.06 })).toBe(vat)
  expect(markAt([net, vat], 0.5, 0.6, undefined, { width: 0.06, height: 0.06 })).toBeUndefined()
})

test('a place is a share of the page, so it holds at every size', () => {
  expect(boxIn(rect(100, 50, 400, 800), rect(200, 250, 40, 8))).toEqual({ x: 0.25, y: 0.25, width: 0.1, height: 0.01 })
})

test('one is on the page whose head has passed the upper third', () => {
  expect(pageInView([0, 1100, 2200], 200)).toBe(1)
  expect(pageInView([-950, 150, 1250], 200)).toBe(2)
  expect(pageInView([500], 200)).toBe(1)
})

test('a page has the size of A4, of its picture, or the shape of A4 at its own width', () => {
  expect(sizeOf(undefined)).toEqual({ width: 794, height: 1123 })
  expect(sizeOf({ width: 1123, height: 794 })).toEqual({ width: 1123, height: 794 })
  expect(sizeOf({ width: 397 }).height).toBeCloseTo(561.5, 1)
})

// jsdom lays nothing out: a range answers with one box as wide as its text is long.
const { getClientRects } = Range.prototype
beforeAll(() => { Range.prototype.getClientRects = function () { return [rect(0, 0, this.toString().length, 1)] as unknown as DOMRectList } })
afterAll(() => { Range.prototype.getClientRects = getClientRects })

function pageOf(html: string): HTMLElement {
  const element = document.createElement('div')
  element.innerHTML = html
  element.getBoundingClientRect = () => rect(0, 0, 100, 100)
  return element
}

test('words are found across elements and line breaks, whatever their capitals and accents', () => {
  const pages = [pageOf('<p>The <b>monthly</b>\n   rent</p>'), undefined, pageOf('<table><tr><td>Rent</td><td>is due</td></tr></table><p>Loyer: Émile paie</p>')]
  expect(find(pages, 'monthly RENT').map(({ page }) => page)).toEqual([1])
  expect(find(pages, 'rent').map(({ page }) => page)).toEqual([1, 3])
  // Two cells beside each other are two words.
  expect(find(pages, 'rentis')).toEqual([])
  expect(find(pages, 'rent is due')).toHaveLength(1)
  expect(find(pages, 'emile')).toHaveLength(1)
  expect(find(pages, '  ')).toEqual([])
})

test('comparing keeps every letter at its place', () => {
  expect(plain('Émile İST ß')).toHaveLength('Émile İST ß'.length)
})
