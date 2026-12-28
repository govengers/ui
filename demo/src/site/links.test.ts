import { afterAll, beforeAll, expect, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import { followLinks } from './links'

const dom = new JSDOM('<a id="in" href="/ui/ui/Table" data-to="/ui/Table"><code>Table</code></a><a id="out" href="https://example.com">Elsewhere</a>')
const { document } = dom.window
const before = globalThis.Element
const pushed: unknown[] = []
beforeAll(() => {
  globalThis.Element = dom.window.Element as never
  followLinks({ push: async (to) => { pushed.push(to) } }, document)
})
afterAll(() => { globalThis.Element = before })

const press = (selector: string, init: MouseEventInit = {}): boolean => document.querySelector(selector)!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true, ...init }))

test('a link made while the site was built goes through the router, whatever in it was pressed', () => {
  expect(press('#in code')).toBe(false)
  expect(pushed).toEqual(['/ui/Table'])
})
test('a new tab, a held key and a link to elsewhere stay with the browser', () => {
  expect(press('#in', { metaKey: true })).toBe(true)
  expect(press('#in', { ctrlKey: true })).toBe(true)
  expect(press('#out')).toBe(true)
  expect(pushed).toEqual(['/ui/Table'])
})
