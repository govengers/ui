// Breadcrumb mounted: this page is text, what is above it links, and what has no room stands behind
// "...", the middle first. jsdom lays nothing out: every width is given here.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import type { Component } from 'vue'
import { mount, settle, type Mounted } from '../../scripts/test/mount'
import { TestResizeObserver } from '../../scripts/test/resize'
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

test('a level above is not "current" where only the query differs, though the router says so', async () => {
  const root = await show([{ label: 'Hall 3', to: '/?folder=2' }, { label: 'Plan' }], 1000)
  expect([...root.querySelectorAll('[aria-current]')].map(crumb => crumb.textContent?.trim())).toEqual(['Plan'])
})

test('this page and the one above it always stand there, then the top; what has no room is behind "..."', async () => {
  for (const [width, expected] of [[400, ['Documents', '...', 'Approvals', 'Plan']], [300, ['...', 'Approvals', 'Plan']], [200, ['...', 'Approvals', 'Plan']], [100, ['...', 'Approvals', 'Plan']]] as const) {
    expect(seen(await show(path, width)), String(width)).toEqual([...expected])
    view!.unmount()
  }
  // Where the title of the page follows, the last level is the one above.
  expect(seen(await show(path.slice(0, 4), 150))).toEqual(['...', 'Approvals'])
})

test('one level alone is a way back, with an arrow', async () => {
  const root = await show(path.slice(0, 1), 300)
  expect([seen(root), !!root.querySelector('a .ui-breadcrumb__back'), root.querySelector('.ui-breadcrumb__more')]).toEqual([['Documents'], true, null])
})

test('a level that goes behind "..." while the keyboard is on it hands it to that button', async () => {
  const root = await show(path, 1000)
  root.querySelector<HTMLElement>('a[href="/folders/1"]')!.focus()
  room = 400
  TestResizeObserver.last!.report()
  await settle()
  expect(document.activeElement).toBe(root.querySelector('.ui-breadcrumb__more'))
})

test('when the "..." is drawn anew behind the top, whoever was on it is on the new one', async () => {
  const root = await show(path, 300)
  const dots = root.querySelector<HTMLElement>('.ui-breadcrumb__more')!
  dots.focus()
  room = 400
  TestResizeObserver.last!.report()
  await settle()
  expect(seen(root)).toEqual(['Documents', '...', 'Approvals', 'Plan'])
  expect(document.activeElement === root.querySelector('.ui-breadcrumb__more')).toBe(true)
})

test('"..." opens the levels between, from the top down', async () => {
  const root = await show(path, 400)
  root.querySelector<HTMLButtonElement>('.ui-breadcrumb__more')!.click()
  await settle()
  expect([...document.querySelectorAll('[role="menuitem"]')].map(item => item.textContent?.trim())).toEqual(['Buildings', 'Hall 3'])
})

test('a folder that is called "-" is a folder in the menu too, no line', async () => {
  const root = await show([path[0]!, { label: '-', to: '/folders/dash' }, ...path.slice(2)], 400)
  root.querySelector<HTMLButtonElement>('.ui-breadcrumb__more')!.click()
  await settle()
  expect([...document.querySelectorAll('[role="menuitem"]')].map(item => item.textContent?.trim())).toEqual(['-', 'Hall 3'])
})

test('under a finger, where no tooltip comes, a level whose name is cut stands in the menu with all of it', async () => {
  const { matchMedia } = globalThis
  const scrollWidth = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollWidth')!
  globalThis.matchMedia = ((query: string) => ({ ...matchMedia(query), matches: query.includes('coarse') })) as typeof matchMedia
  Object.defineProperty(Element.prototype, 'scrollWidth', { configurable: true, get(this: Element) { return this.textContent === 'Approvals' ? 300 : 0 } })
  try {
    const root = await show(path, 200)
    root.querySelector<HTMLButtonElement>('.ui-breadcrumb__more')!.click()
    await settle()
    expect([...document.querySelectorAll('[role="menuitem"]')].map(item => item.textContent?.trim())).toEqual(['Documents', 'Buildings', 'Hall 3', 'Approvals'])
  } finally {
    globalThis.matchMedia = matchMedia
    Object.defineProperty(Element.prototype, 'scrollWidth', scrollWidth)
  }
})

test('a path of links alone has no current page, and an empty one is nothing', async () => {
  expect((await show(path.slice(0, 2), 1000)).querySelector('[aria-current]')).toBeNull()
  view!.unmount()
  expect((await show([], 1000)).querySelector('nav')).toBeNull()
})
