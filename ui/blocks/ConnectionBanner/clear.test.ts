// Where the notice stands: in a bar in the widest gap between its controls, on a page without one beside the title, before the
// buttons, else under them.
import { afterEach, expect, test } from 'bun:test'
import { clearOf, gapIn, gapOf, roomIn, spotIn } from './clear'

const line = { line: 1000, width: 300, gap: 16, under: 58 }
test('in the middle of the line, or as near to it as the title and the first button let it', () => {
  expect(spotIn({ ...line, title: 200, button: 1000 })).toEqual({ start: 350 })
  expect(spotIn({ ...line, title: 500, button: 1000 })).toEqual({ start: 516 })
  expect(spotIn({ ...line, title: 200, button: 600 })).toEqual({ start: 284 })
})
test('with no room between them it hangs under both, at the end, where a subtitle is less often', () => {
  expect(spotIn({ ...line, title: 600, button: 900 })).toEqual({ start: 684, down: 58 })
  // As narrow as it may be it stands between them all the same.
  expect(spotIn({ ...line, title: 200, button: 480, least: 208 })).toEqual({ start: 216, room: 248 })
  expect(spotIn({ ...line, title: 600, button: 830, least: 208 })).toEqual({ start: 684, down: 58 })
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
test('scrolled away, the title stands in the bar of the page: clear of that one', () => {
  document.body.innerHTML = '<div id="place"><div id="notice"></div></div><main><div class="ui-page-bar"><div class="ui-page-bar__line"><span class="ui-page-bar__title">Version 3 to 4</span><button id="approve"></button></div></div><header><h1>Compare</h1></header></main>'
  const at: Record<string, [number, number, number, number]> = { place: [200, 0, 1000, 0], approve: [1050, 8, 130, 32] }
  Element.prototype.getBoundingClientRect = function (this: Element) { return box(...(at[this.id] ?? [240, 8, 600, 32])) }
  Range.prototype.getBoundingClientRect = function (this: Range) { return (this.startContainer as Element).matches('h1') ? box(240, -80, 100, 32) : box(240, 8, 380, 32) }
  const [place, notice] = ['place', 'notice'].map((id) => document.getElementById(id)!) as [HTMLElement, HTMLElement]
  document.querySelector('h1')!.getClientRects = () => [box(0, 0, 1, 1)] as unknown as DOMRectList
  Object.defineProperty(notice, 'offsetWidth', { configurable: true, value: 300 })
  Object.defineProperty(notice, 'offsetHeight', { configurable: true, value: 40 })
  // In the middle of the line, over the words of the bar, as long as the page is not scrolled.
  expect(clearOf(place, notice, document, 16)).toEqual({ start: 350 })
  document.querySelector<HTMLElement>('.ui-page-bar')!.dataset['shown'] = 'true'
  expect(clearOf(place, notice, document, 16)).toEqual({ start: 436 })
})
test('where a field heads the page, with a title one does not see, it is clear of the field and of what stands beside it', () => {
  document.body.innerHTML = '<div id="place"><div id="notice"></div></div><main><div><h1 class="ui-visually-hidden">Search</h1><input id="words"><button id="date"></button></div></main>'
  const at: Record<string, [number, number, number, number]> = { place: [200, 0, 1000, 0], words: [224, 24, 560, 40], date: [792, 24, 200, 40] }
  Element.prototype.getBoundingClientRect = function (this: Element) { return box(...(at[this.id] ?? [224, 0, 1, 1])) }
  const [place, notice] = ['place', 'notice'].map((id) => document.getElementById(id)!) as [HTMLElement, HTMLElement]
  document.querySelector('h1')!.getClientRects = () => [box(0, 0, 1, 1)] as unknown as DOMRectList
  const size = (width: number, height: number): void => { for (const [key, value] of [['offsetWidth', width], ['offsetHeight', height]] as const) Object.defineProperty(notice, key, { configurable: true, value }) }
  size(360, 50)
  // 208 px behind the last one are not enough: under them, which is where it begins as the sign.
  expect(clearOf(place, notice, document, 16, { least: 240 })).toEqual({ start: 624, down: 72 })
  // The sign has room there; without it, it lies over them, no higher than the margin, and stays so once it is that low.
  notice.dataset['small'] = ''
  size(130, 28)
  expect(clearOf(place, notice, document, 16)).toEqual({ start: 808 })
  at['date'] = [792, 24, 384, 40]
  for (const height of [28, 20]) {
    size(130, height)
    expect(clearOf(place, notice, document, 16)).toEqual({ start: 435, high: 20 })
  }
  // The margin is higher than the sign.
  at['words'] = [240, 40, 560, 40]
  at['date'] = [808, 40, 368, 40]
  expect(clearOf(place, notice, document, 16)).toBeUndefined()
})
test('of several rooms on a line the one nearest to the middle that is wide enough', () => {
  const taken = [[0, 60], [390, 540], [820, 1000]] as const
  // Between 540 and 820 it stands as near to the middle as the name before it lets it.
  expect(roomIn({ line: 1000, width: 90, taken, gap: 16 })).toBe(556)
  expect(roomIn({ line: 1000, width: 260, taken, gap: 16 })).toBe(114)
  expect(roomIn({ line: 1000, width: 500, taken, gap: 16 })).toBeUndefined()
  expect(roomIn({ line: 1000, width: 100, taken: [], gap: 16 })).toBe(450)
})
test('over panes it keeps clear of the name in every head, not only of the one that heads the page', () => {
  document.body.innerHTML = `<div id="place"><div id="notice"></div></div><main><div class="ui-panes">
    <section><header class="ui-pane-head" id="list"><h1 class="ui-pane-head__title" id="desk">Desk</h1></header><button id="row"></button></section>
    <section><header class="ui-pane-head" id="main"><h2 class="ui-pane-head__title" id="name">Refund clerk</h2><button id="open"></button></header></section>
    <section inert><header class="ui-pane-head" id="away"><h2 class="ui-pane-head__title" id="gone">Paper</h2></header></section></div></main>`
  const at: Record<string, [number, number, number, number]> = {
    place: [200, 0, 1000, 0], list: [200, 0, 360, 56], main: [560, 0, 640, 56], away: [200, 0, 1000, 56], open: [1100, 10, 80, 36], row: [220, 70, 300, 60],
    desk: [220, 16, 300, 24], name: [600, 8, 480, 24], gone: [660, 8, 300, 24],
  }
  const words: Record<string, number> = { desk: 40, name: 110, gone: 300 }
  Element.prototype.getBoundingClientRect = function (this: Element) { return box(...(at[this.id] ?? [0, 0, 0, 0])) }
  Range.prototype.getBoundingClientRect = function (this: Range) { const { id } = this.startContainer as Element; const [left, top, , height] = at[id]!; return box(left, top, words[id]!, height) }
  const [place, notice] = ['place', 'notice'].map((id) => document.getElementById(id)!) as [HTMLElement, HTMLElement]
  document.querySelector('h1')!.getClientRects = () => [box(0, 0, 1, 1)] as unknown as DOMRectList
  const size = (width: number, height: number): void => { for (const [key, value] of [['offsetWidth', width], ['offsetHeight', height]] as const) Object.defineProperty(notice, key, { configurable: true, value }) }
  size(90, 28)
  // Behind the name: 710 is 510 from the beginning of the line.
  expect(clearOf(place, notice, document, 16)).toEqual({ start: 526 })
  // The sentence has no room on the line: under the heads, over the pane where nothing to press lies under it.
  size(540, 50)
  expect(clearOf(place, notice, document, 16)).toEqual({ start: 376, down: 60 })
  // Allowed to be narrower it takes the widest room there is, and stays there once it is as narrow as that; with less it hangs under them.
  expect(clearOf(place, notice, document, 16, { least: 208 })).toEqual({ start: 526, room: 358 })
  size(358, 65)
  expect(clearOf(place, notice, document, 16, { least: 208 })).toEqual({ start: 526, room: 358 })
  size(540, 50)
  expect(clearOf(place, notice, document, 16, { least: 400 })).toEqual({ start: 376, down: 60 })
  // The sign across the edge of a bar does not reach down to a name that stands lower.
  size(90, 28)
  expect(clearOf(place, notice, document, 16, { reach: 8 })).toBeUndefined()
})
test('in a bar it stands in the widest gap, as near to the middle as that lets it, and takes no more room than there is', () => {
  const bar = { line: 1000, width: 300, gap: 8, least: 208 }
  // Areas from the beginning, the search and the account at the end.
  expect(gapIn({ ...bar, taken: [[900, 940], [100, 400], [410, 500], [950, 990]] })).toEqual({ start: 508, room: 384 })
  // Nothing in the middle: there it stays.
  expect(gapIn({ ...bar, taken: [[900, 940]] })).toEqual({ start: 350, room: 884 })
  // A phone: over the name of the application, in two lines.
  expect(gapIn({ ...bar, line: 390, taken: [[250, 290], [300, 340]] })).toEqual({ start: 8, room: 234 })
  expect(gapIn({ ...bar, taken: [[100, 600], [700, 990]] })).toBeNull()
})
test('measured in the bar: its name is not in the way, what is not drawn neither; with nothing to press there it may stand anywhere', () => {
  document.body.innerHTML = '<div id="place"><div id="notice"></div></div><header><div class="ui-app-shell__brand"><a id="home"></a></div><a id="desk"></a><button id="hidden"></button></header>'
  const at: Record<string, [number, number, number, number]> = { place: [0, 60, 390, 0], home: [16, 0, 200, 40], desk: [250, 0, 40, 40], hidden: [0, 0, 0, 0] }
  Element.prototype.getBoundingClientRect = function (this: Element) { return box(...(at[this.id] ?? [0, 0, 0, 0])) }
  const [place, notice] = ['place', 'notice'].map((id) => document.getElementById(id)!) as [HTMLElement, HTMLElement]
  Object.defineProperty(notice, 'offsetWidth', { configurable: true, value: 360 })
  expect(gapOf(place, notice, document.querySelector('header')!, 8, 208)).toEqual({ start: 8, room: 234 })
  document.getElementById('desk')!.remove()
  expect(gapOf(place, notice, document.querySelector('header')!, 8, 208)).toBeUndefined()
})
