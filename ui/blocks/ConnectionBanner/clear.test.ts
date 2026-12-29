// Where the notice stands on a page without a bar: beside the title, before the buttons, else under them.
import { afterEach, expect, test } from 'bun:test'
import { clearOf, spotIn } from './clear'

const line = { line: 1000, width: 300, gap: 16, under: 58 }
test('in the middle of the line, or as near to it as the title and the first button let it', () => {
  expect(spotIn({ ...line, title: 200, button: 1000 })).toEqual({ start: 350 })
  expect(spotIn({ ...line, title: 500, button: 1000 })).toEqual({ start: 516 })
  expect(spotIn({ ...line, title: 200, button: 600 })).toEqual({ start: 284 })
})
test('with no room between them it hangs under both, at the end, where a subtitle is less often', () => {
  expect(spotIn({ ...line, title: 600, button: 900 })).toEqual({ start: 684, down: 58 })
  // A sign has room where the sentence had none.
  expect(spotIn({ ...line, width: 90, title: 600, button: 900 })).toEqual({ start: 616 })
})

const box = (left: number, top: number, width: number, height: number): DOMRect => ({ left, top, width, height, x: left, y: top, right: left + width, bottom: top + height, toJSON: () => null })
const boxes = Element.prototype.getBoundingClientRect
const inRange = Range.prototype.getBoundingClientRect
afterEach(() => {
  Element.prototype.getBoundingClientRect = boxes
  Range.prototype.getBoundingClientRect = inRange
  document.body.innerHTML = ''
})
test('measured: the words of the title, not its box, and the buttons on its line, not the tabs under it', () => {
  document.body.innerHTML = '<div id="place"><div id="notice"></div></div><main><header><h1>5 days to spare</h1><button id="new"></button><button id="tab"></button></header></main>'
  const at: Record<string, [number, number, number, number]> = { place: [200, 0, 1000, 20], new: [1100, 20, 80, 30], tab: [220, 80, 80, 30] }
  Element.prototype.getBoundingClientRect = function (this: Element) { return box(...(at[this.id] ?? [200, 20, 1000, 32])) }
  Range.prototype.getBoundingClientRect = () => box(220, 20, 480, 32)
  const [place, notice] = ['place', 'notice'].map((id) => document.getElementById(id)!) as [HTMLElement, HTMLElement]
  const title = document.querySelector('h1')!
  title.getClientRects = () => [box(0, 0, 1, 1)] as unknown as DOMRectList
  Object.defineProperty(notice, 'offsetWidth', { configurable: true, value: 300 })
  Object.defineProperty(notice, 'offsetHeight', { configurable: true, value: 40 })
  expect(clearOf(place, notice, document, 16)).toEqual({ start: 516 })
  Object.defineProperty(notice, 'offsetWidth', { configurable: true, value: 380 })
  expect(clearOf(place, notice, document, 16)).toEqual({ start: 604, down: 60 })
  // The words stand lower than the notice reaches: it stays at the edge, over the margin of the page.
  Object.defineProperty(notice, 'offsetHeight', { configurable: true, value: 16 })
  expect(clearOf(place, notice, document, 16)).toBeUndefined()
  Object.defineProperty(notice, 'offsetHeight', { configurable: true, value: 40 })
  expect(clearOf(place, notice, document, 16)).toBeDefined()
  title.remove()
  expect(clearOf(place, notice, document, 16)).toBeUndefined()
})
