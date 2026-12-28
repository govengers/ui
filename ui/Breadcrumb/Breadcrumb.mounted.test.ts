// Breadcrumb mounted: this page is text, what is above it links, and what has no room stands behind
// "...", the middle first. jsdom lays nothing out: every width is given here.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import type { Component } from 'vue'
import { mount, settle, type Mounted } from '../../scripts/test/mount'
import Breadcrumb, { type Crumb } from './Breadcrumb.vue'

const { getBoundingClientRect } = Element.prototype
const clientWidth = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
let room = 1000
let view: Mounted | undefined
beforeEach(() => {
  Element.prototype.getBoundingClientRect = function () { return { width: 100, height: 20 } as DOMRect }
  Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get(this: Element) { return this.tagName === 'OL' ? room : 0 } })
})
afterEach(() => {
  view?.unmount()
  Element.prototype.getBoundingClientRect = getBoundingClientRect
  Object.defineProperty(Element.prototype, 'clientWidth', clientWidth)
})

const path: Crumb[] = [...['Documents', 'Buildings', 'Hall 3', 'Approvals'].map((label, index) => ({ label, to: `/folders/${index}` })), { label: 'Plan' }]
async function show(items: readonly Crumb[], width: number): Promise<HTMLElement> {
  room = width
  view = mount(Breadcrumb as Component, () => ({ items }))
  await settle()
  return view.root
}
const seen = (root: HTMLElement) => [...root.querySelectorAll('li:not([data-away])')].map(crumb => crumb.querySelector('.ui-breadcrumb__text')?.textContent ?? '...')

test('all levels in their order; this page is text and current, the others link', async () => {
  const root = await show(path, 1000)
  expect(seen(root)).toEqual(['Documents', 'Buildings', 'Hall 3', 'Approvals', 'Plan'])
  expect([...root.querySelectorAll('a')].map(link => link.getAttribute('href'))).toEqual(['/folders/0', '/folders/1', '/folders/2', '/folders/3'])
  expect([...root.querySelectorAll('[aria-current]')].map(crumb => [crumb.textContent?.trim(), crumb.getAttribute('aria-current')])).toEqual([['Plan', 'page']])
})

test('the levels after the first go first, then the first, and the page itself never', async () => {
  for (const [width, expected] of [[400, ['Documents', '...', 'Approvals', 'Plan']], [300, ['Documents', '...', 'Plan']], [200, ['...', 'Plan']], [100, ['...', 'Plan']]] as const) {
    expect(seen(await show(path, width)), String(width)).toEqual([...expected])
    view!.unmount()
  }
})

test('"..." opens the levels between, from the top down', async () => {
  const root = await show(path, 400)
  root.querySelector<HTMLButtonElement>('.ui-breadcrumb__more')!.click()
  await settle()
  expect([...document.querySelectorAll('[role="menuitem"]')].map(item => item.textContent?.trim())).toEqual(['Buildings', 'Hall 3'])
})

test('a path of links alone has no current page, and an empty one is nothing', async () => {
  expect((await show(path.slice(0, 2), 1000)).querySelector('[aria-current]')).toBeNull()
  view!.unmount()
  expect((await show([], 1000)).querySelector('nav')).toBeNull()
})
