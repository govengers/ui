// `inspect` is sent to the browser as source, so the test runs its source too, in a jsdom window of
// its own that gets its boxes from attributes: data-box and data-text are "left,top,width,height".
import { JSDOM } from 'jsdom'
import { expect, test } from 'bun:test'
import { inspect, type Inspection } from './look-inspect'

function look(body: string, { width = 390, page = 390 } = {}): Inspection {
  const { window } = new JSDOM(`<!doctype html><html><body>${body}</body></html>`, { runScripts: 'outside-only' })
  window.eval(`
    const rect = text => { const [x, y, width, height] = (text ?? '0,0,${width},20').split(',').map(Number); return { left: x, top: y, right: x + width, bottom: y + height, width, height } }
    const box = element => rect(element.closest('[data-box]')?.dataset.box)
    Element.prototype.getBoundingClientRect = function () { return box(this) }
    Element.prototype.checkVisibility = function () { return !this.closest('[hidden]') }
    Range.prototype.getBoundingClientRect = function () { const parent = this.startContainer.parentElement; return parent.dataset.text ? rect(parent.dataset.text) : box(parent) }
    Range.prototype.getClientRects = function () { const all = this.getBoundingClientRect(); return [{ ...all, height: Number(this.startContainer.parentElement.dataset.line ?? all.height) }] }
    const size = (name, root, own) => Object.defineProperty(Element.prototype, name, { get() { return this === document.documentElement ? root : own(this) } })
    size('clientWidth', ${width}, element => box(element).width); size('clientHeight', 844, element => box(element).height)
    size('scrollWidth', ${page}, element => Number(element.dataset.scroll ?? box(element).width)); size('scrollHeight', 2000, element => box(element).height)
    const matches = Element.prototype.matches
    Element.prototype.matches = function (css) { return css.includes(':modal') || css.includes(':popover-open') ? this.hasAttribute('data-top') : matches.call(this, css) }
  `)
  return window.eval(`(${inspect})()`) as Inspection
}

const page = (inner: string, style = ''): string => `<main class="main" data-box="0,0,390,800" style="${style}">${inner}</main>`

test('a page with everything in its place', () => {
  expect(look(page('<h1 data-box="16,16,200,24">Customers</h1>'))).toEqual({ overflow: 0, wide: [], cut: [], ellipsis: [], small: [], squeezed: [], frames: 0 })
})

test('what a clipping parent cuts is named, with how much, once per side', () => {
  const { cut, overflow } = look(page('<h2 data-box="300,0,200,24">Harbour</h2><p data-box="16,40,500,24">The whole intro</p><iframe title="signal" data-box="16,80,1280,400"></iframe>', 'overflow-x: clip'))
  expect(overflow).toBe(0)
  expect(cut).toEqual([{ by: 'main.main', side: 'right', px: 906, count: 3, what: ['"Harbour"', '"The whole intro"', 'iframe "signal"'] }])
})

test('what can be scrolled to is not cut, what lies before the start of a scroller is', () => {
  expect(look(page('<div data-box="0,0,390,80" style="overflow-x: auto"><p data-box="600,0,100,20">Late column</p></div>', 'overflow-x: clip')).cut).toEqual([])
  expect(look(page('<div class="strip" data-box="16,0,300,80" style="overflow-x: auto"><p data-box="-40,0,100,20">First tab</p></div>')).cut).toMatchObject([{ by: 'div.strip', side: 'left', px: 56 }])
})

test('what is above the start of a scroller cannot be read, but for a list that begins at its end', () => {
  const list = (style: string): string => page(`<div class="pane" data-box="0,100,390,300" style="overflow-y: auto; display: flex; ${style}"><p data-box="0,40,300,20">First line</p></div>`)
  expect(look(list('flex-direction: column; justify-content: center')).cut).toMatchObject([{ by: 'div.pane', side: 'top', px: 60, what: ['"First line"'] }])
  expect(look(list('flex-direction: column-reverse')).cut).toEqual([])
})

test('outside the screen: in the flow when the page does not scroll there, and on every side when fixed', () => {
  expect(look(page('<p data-box="350,0,100,20">Total</p>')).cut).toMatchObject([{ by: 'the screen', side: 'right', px: 60 }])
  expect(look(page('<div style="position: fixed" data-box="0,800,390,100"><button data-box="16,860,100,44">Save</button></div>')).cut).toMatchObject([{ by: 'the screen', side: 'bottom', px: 60, what: ['"Save"'] }])
})

test('an anchored panel follows its trigger, a dialog does not', () => {
  const panel = (attributes: string): string => page(`<div ${attributes} data-top data-box="16,1200,200,200"><p data-box="16,1210,180,20">Duplicate</p></div>`)
  expect(look(panel('popover')).cut).toEqual([])
  expect(look(panel('role="dialog"')).cut).toMatchObject([{ by: 'the screen', side: 'bottom' }])
})

test('hidden on purpose: folded panels, visually hidden text, skip links, drawings that say nothing', () => {
  const { cut } = look(page(`
    <div style="overflow: hidden" data-box="16,100,300,0"><p data-box="16,100,300,60">Folded</p></div>
    <span style="overflow: hidden; clip: rect(0px, 0px, 0px, 0px)" data-box="16,0,1,1" data-text="16,0,120,20">Table of values</span>
    <div style="overflow: hidden" data-box="0,0,390,800"><a href="#content" data-box="0,-60,120,40">Skip to content</a></div>
    <div style="overflow: hidden" data-box="0,0,390,200"><svg aria-hidden="true" data-box="0,0,900,900"></svg></div>`))
  expect(cut).toEqual([])
})

test('an absolute box is cut from its containing block up, not by a static parent', () => {
  const inner = (style: string): Inspection => look(page(`<div class="row" style="overflow: hidden; ${style}" data-box="16,0,100,40"><p style="position: absolute" data-box="16,30,100,200">Menu</p></div>`))
  expect(inner('').cut).toEqual([])
  expect(inner('position: relative').cut).toMatchObject([{ by: 'div.row', side: 'bottom' }])
})

test('a page wider than the screen names what sticks out', () => {
  const { overflow, wide, cut } = look(page('<table class="wide" data-box="0,0,600,100"><tbody><tr><td data-box="500,0,100,20">Total</td></tr></tbody></table>'), { page: 600 })
  expect({ overflow, wide, cut }).toEqual({ overflow: 210, wide: ['table.wide'], cut: [] })
})

test('text cut with an ellipsis, unless a title says it whole; text too small to read', () => {
  const name = (attributes: string): string => page(`<p ${attributes} style="overflow: hidden; text-overflow: ellipsis" data-scroll="500" data-box="16,0,100,20" data-text="16,0,500,20">Aleksandra Kowalczyk-Nowak</p>`)
  expect(look(name(''))).toMatchObject({ ellipsis: ['Aleksandra Kowalczyk-Nowak'], cut: [] })
  expect(look(name('title="Aleksandra Kowalczyk-Nowak"')).ellipsis).toEqual([])
  expect(look(name('title="Employees"')).ellipsis).toEqual(['Aleksandra Kowalczyk-Nowak'])
  // A name that gave all of its room away is not there at all.
  expect(look(name('').replace('100,20', '0,20')).ellipsis).toEqual(['Aleksandra Kowalczyk-Nowak'])
  expect(look(page('<small style="font-size: 10px">net</small><p style="font-size: 14px">Net</p>')).small).toEqual(['"net"'])
})

test('a Button whose words were squeezed into three lines; two are what a long one gets', () => {
  const button = (height: number): string => page(`<button data-box="200,16,90,60"><span class="ui-button__label" data-line="17" data-text="220,18,50,${height}">Take in a bike</span></button>`)
  expect([look(button(53)).squeezed, look(button(35)).squeezed]).toEqual([['"Take in a bike"'], []])
})

test('an empty page and one that says "not found" are not the page that was asked for', () => {
  expect(look('<nav>Button Card</nav><main></main>').missing).toBe('nothing to see in main')
  expect(look('<main><article class="demo"><header><h1>Chart</h1></header></article></main>').missing).toBe('nothing to see in main')
  expect(look('<main><p>No demo named Buton in ui.</p></main>').missing).toBe('the page says "No demo named Buton in ui."')
  expect(look(`<main><h1>There is no page at this address</h1><p>Did you mean one of these?</p>${'<p>SearchTable, a live list with search</p>'.repeat(8)}</main>`).missing).toStartWith('the page says "There is no page')
  expect(look(`<main><h1>Empty states</h1><p>${'The list says why it is empty and what to do next. '.repeat(6)}</p><p>Customer not found</p></main>`).missing).toBeUndefined()
})
