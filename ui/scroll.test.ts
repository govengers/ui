import { afterEach, beforeEach, expect, test } from 'bun:test'
import { glideTo, halt, onTheWay } from './scroll'

const root = document.documentElement
/** How far the browser's clock is, from 0 to 1. */
let share = 0
const [ask, call] = [globalThis.requestAnimationFrame, globalThis.cancelAnimationFrame]
let next: FrameRequestCallback | undefined
const frame = (at: number): void => {
  share = at
  const run = next
  next = undefined
  run?.(0)
}
beforeEach(() => {
  root.style.setProperty('--ui-motion', '1')
  root.style.setProperty('--ui-duration', '200ms')
  globalThis.requestAnimationFrame = (callback) => { next = callback; return 1 }
  globalThis.cancelAnimationFrame = () => { next = undefined }
})
afterEach(() => {
  Object.assign(globalThis, { requestAnimationFrame: ask, cancelAnimationFrame: call })
  next = undefined
  root.removeAttribute('style')
  document.body.replaceChildren()
})
function box(): { element: HTMLElement; stood: number[] } {
  const stood: number[] = []
  let top = 0
  const element = document.body.appendChild(document.createElement('div'))
  Object.defineProperty(element, 'scrollTop', { get: () => top })
  Object.assign(element, {
    scrollTo: (to: ScrollToOptions) => { top = to.top!; stood.push(top) },
    animate: () => ({ effect: { getComputedTiming: () => ({ progress: share }) }, cancel: () => undefined }),
  })
  return { element, stood }
}

test('it goes there on the curve of the look, and says so meanwhile', () => {
  const { element, stood } = box()
  const steps: boolean[] = []
  glideTo(element, { top: 400 }, { step: (there) => steps.push(there) })
  expect([onTheWay(element), stood]).toEqual([true, []])
  frame(0.5)
  frame(1)
  expect([onTheWay(element), stood, steps]).toEqual([false, [200, 400], [false, true]])
})

test('a place that is worked out goes along with what gets another height on the way', () => {
  const { element, stood } = box()
  let above = 0
  glideTo(element, () => ({ top: 400 + above }))
  frame(0.5)
  above = 100
  frame(0.75)
  frame(1)
  expect(stood).toEqual([200, 400, 500])
})

test('its own step can end it', () => {
  const { element, stood } = box()
  glideTo(element, { top: 400 }, { step: () => halt(element) })
  frame(0.5)
  frame(1)
  expect([onTheWay(element), stood]).toEqual([false, [200]])
})

test('a hand on it ends the way where it is', () => {
  const { element, stood } = box()
  glideTo(element, { top: 400 })
  frame(0.5)
  element.dispatchEvent(new Event('wheel'))
  frame(1)
  expect([onTheWay(element), stood]).toEqual([false, [200]])
})

test('the next way begins where the last one is, and one that does not glide ends it', () => {
  const { element, stood } = box()
  glideTo(element, { top: 400 })
  frame(0.5)
  glideTo(element, { top: 600 })
  frame(0.5)
  glideTo(element, { top: 0 }, { glides: false })
  expect([onTheWay(element), stood]).toEqual([false, [200, 400, 0]])
  halt(element)
})

test('with reduced motion it stands there at once', () => {
  root.style.setProperty('--ui-motion', '0')
  const { element, stood } = box()
  glideTo(element, { top: 400 })
  expect([onTheWay(element), stood]).toEqual([false, [400]])
})
