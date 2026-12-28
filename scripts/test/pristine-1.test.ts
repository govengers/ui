// Leaves everything as it should not be left; pristine-2 looks (in a run of one process).
import { expect, test } from 'bun:test'
test('leaves a width behind', () => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 777 })
  Element.prototype.getBoundingClientRect = () => ({ width: 3 }) as DOMRect
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false })
  globalThis.matchMedia = () => ({ matches: true }) as MediaQueryList
  expect(document.body.clientWidth).toBe(777)
})
