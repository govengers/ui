// What a picture may do to the page it lies in: nothing.
import { afterEach, expect, test } from 'bun:test'

// jsdom has none; the harness puts one on every HTML element, over the one a browser has on all of them.
const { scrollIntoView } = HTMLElement.prototype
const { scrollTo } = window
afterEach(() => { Reflect.deleteProperty(Element.prototype, 'scrollIntoView'); HTMLElement.prototype.scrollIntoView = scrollIntoView; window.scrollTo = scrollTo; Reflect.deleteProperty(window, 'scrollY'); document.body.innerHTML = '' })

test('a list in a picture that brings its row into view leaves the page where it is', async () => {
  let place = 0
  Object.defineProperty(window, 'scrollY', { configurable: true, get: () => place })
  window.scrollTo = ((to: ScrollToOptions) => { place = to.top! }) as typeof window.scrollTo
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView')
  Element.prototype.scrollIntoView = () => { place = 700 }
  // A copy of its own: another test may have loaded the module over the real one.
  await import(`./quiet.ts?${String(place)}`)
  document.body.innerHTML = '<div inert><p id="picture"></p></div><p id="page"></p>'
  document.getElementById('picture')!.scrollIntoView({ block: 'nearest' })
  expect(place).toBe(0)
  document.getElementById('page')!.scrollIntoView({ block: 'nearest' })
  expect(place).toBe(700)
})
