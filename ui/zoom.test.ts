// zoom: what fits, where the next step is, and that the place under the pointer stays where it is.
import { afterEach, expect, test } from 'bun:test'
import { defineComponent, h, ref } from 'vue'
import { mount, settle, type Mounted } from '../scripts/test/mount'
import { fitted, nextStep, useZoom, type Scale, type Zoom } from './zoom'

let view: Mounted | undefined
afterEach(() => { view?.unmount(); view = undefined })

const rect = (left: number, top: number, width: number, height: number): DOMRect => ({ left, top, width, height, x: left, y: top, right: left + width, bottom: top + height, toJSON: () => null })
const page = { width: 800, height: 1100 }

test('a page fits by its width, whole by both, and by itself never past its own size', () => {
  expect(fitted('width', page, { width: 400, height: 600 })).toBe(0.5)
  expect(fitted('width', page, { width: 1600, height: 600 })).toBe(2)
  expect(fitted('whole', page, { width: 800, height: 550 })).toBe(0.5)
  expect(fitted('auto', page, { width: 1600, height: 600 })).toBe(1)
  expect(fitted('auto', { width: 400, height: 1000 }, { width: 400, height: 500 }, 'whole')).toBe(0.5)
  expect(fitted('auto', page, { width: 0, height: 0 })).toBe(1)
})

test('the next step goes on from any scale, and past one nobody would see', () => {
  expect(nextStep(0.62, 1)).toBe(0.75)
  expect(nextStep(0.62, -1)).toBe(0.5)
  expect(nextStep(0.995, 1)).toBe(1.25)
  expect(nextStep(4, 1)).toBeUndefined()
  expect(nextStep(0.25, -1)).toBeUndefined()
})

/** A box of 400 by 400 with one page in it, whose place follows the scroll and the scale. */
function mountBox(start: Scale, size = page): { zoom: Zoom; box: HTMLElement; chosen: { value: Scale } } {
  let zoom!: Zoom
  const chosen = ref<Scale>(start)
  view = mount(defineComponent(() => {
    const box = ref<HTMLElement | null>(null)
    zoom = useZoom(box, { chosen, size: () => size, pull: () => true })
    // Measured when it is mounted: its size has to be there by then.
    const onVnodeBeforeMount = ({ el }: { el: unknown }): void => void Object.defineProperties(el as HTMLElement, { clientWidth: { value: 420 }, clientHeight: { value: 420 }, scrollWidth: { get: () => 20 + zoom.width.value }, scrollHeight: { get: () => 20 + zoom.height.value }, scrollTop: { value: 0, writable: true, configurable: true }, scrollLeft: { value: 0, writable: true, configurable: true } })
    return () => h('div', { ref: box, onVnodeBeforeMount, style: 'padding: 10px', ...Object.fromEntries(Object.entries(zoom.on).map(([name, run]) => [`on${name[0]!.toUpperCase()}${name.slice(1)}`, run])) }, [h('i', { 'data-zoomed': '', style: { width: `${zoom.width.value}px` } })])
  }))
  const box = view.root.firstElementChild as HTMLElement
  const thing = box.firstElementChild!
  box.getBoundingClientRect = () => rect(0, 0, 420, 420)
  thing.getBoundingClientRect = () => rect(10 - box.scrollLeft, 10 - box.scrollTop, zoom.width.value, zoom.height.value)
  return { zoom, box, chosen }
}

test('the place under the pointer stays under it, by wheel and by step', async () => {
  const { zoom, box, chosen } = mountBox(1)
  // The point 110, 210 is 100, 200 into the page.
  await zoom.to(2, { x: 110, y: 210 })
  expect(chosen.value).toBe(2)
  expect([box.scrollLeft, box.scrollTop]).toEqual([100, 200])
  const wheel = new WheelEvent('wheel', { deltaY: -50, ctrlKey: true, clientX: 110, clientY: 210, bubbles: true, cancelable: true })
  box.dispatchEvent(wheel)
  await settle(1)
  expect(wheel.defaultPrevented).toBe(true)
  expect(zoom.scale.value).toBeGreaterThan(2)
  // Without Ctrl the wheel scrolls.
  const plain = new WheelEvent('wheel', { deltaY: -50, bubbles: true, cancelable: true })
  box.dispatchEvent(plain)
  expect(plain.defaultPrevented).toBe(false)
})

/** A touch event with the fingers that are down after it, `ms` after the last one. */
let now = 0
function touch(box: HTMLElement, type: string, down: readonly [number, number][], up: readonly [number, number][] = [], ms = 60): Event {
  const fingers = (list: readonly [number, number][]) => list.map(([clientX, clientY]) => ({ clientX, clientY }))
  const event = Object.assign(new Event(type, { bubbles: true, cancelable: true }), { touches: fingers(down), changedTouches: fingers(up) })
  Object.defineProperty(event, 'timeStamp', { value: (now += ms) })
  box.dispatchEvent(event)
  return event
}
const tap = (box: HTMLElement, x: number, y: number, wait = 100): Event => (touch(box, 'touchstart', [[x, y]], [], wait), touch(box, 'touchend', [], [[x, y]]))

test('two taps on one place go close and back, two slow or distant ones do nothing', async () => {
  const { box, chosen } = mountBox('auto')
  tap(box, 100, 100)
  tap(box, 100, 100, 600)
  tap(box, 300, 300)
  await settle(1)
  expect(chosen.value).toBe('auto')
  // The browser must not make its own zoom of it.
  expect(tap(box, 304, 298).defaultPrevented).toBe(true)
  await settle(1)
  // A page of 800 is seen at half its size in this box: first to its own.
  expect(chosen.value).toBe(1)
  tap(box, 100, 100, 600)
  tap(box, 100, 100)
  await settle(1)
  expect(chosen.value).toBe('auto')
})

test('a tap the browser took away is none: the next one is the first', async () => {
  const { box, chosen } = mountBox('auto')
  tap(box, 100, 100)
  touch(box, 'touchstart', [[100, 100]])
  touch(box, 'touchcancel', [], [[100, 100]])
  tap(box, 100, 100)
  await settle(1)
  expect(chosen.value).toBe('auto')
})

test('a pinch follows both fingers and stops a little past the last step', async () => {
  const { zoom, box, chosen } = mountBox(1)
  touch(box, 'touchstart', [[100, 200], [200, 200]])
  expect(touch(box, 'touchmove', [[50, 200], [250, 200]]).defaultPrevented).toBe(true)
  await new Promise((resolve) => requestAnimationFrame(resolve))
  await settle(1)
  expect(chosen.value).toBeCloseTo(2)
  await zoom.to(40)
  expect(chosen.value).toBe(6)
})

test('two fingers that only push take the place under them along', async () => {
  const { zoom, box, chosen } = mountBox(2)
  box.scrollBy = ((x: number, y: number) => { box.scrollLeft += x; box.scrollTop += y }) as never
  box.scrollLeft = box.scrollTop = 500
  touch(box, 'touchstart', [[100, 200], [200, 200]])
  touch(box, 'touchmove', [[150, 240], [250, 240]])
  await new Promise((resolve) => requestAnimationFrame(resolve))
  await settle(1)
  expect([chosen.value, box.scrollLeft, box.scrollTop]).toEqual([2, 450, 460])
  // Further, and apart as well: what lay between them at first lies between them now.
  touch(box, 'touchmove', [[130, 200], [330, 200]])
  await new Promise((resolve) => requestAnimationFrame(resolve))
  await settle(1)
  const share = (500 + 150 - 10) / zoom.width.value * 2
  expect([chosen.value, (box.scrollLeft + 230 - 10) / zoom.width.value]).toEqual([4, share])
})

test('from the edge of something that just fits, too: what lay between the fingers lies there when they have parted and moved', async () => {
  const { box, chosen } = mountBox(1, { width: 400, height: 400 })
  // As a browser does it: never past an end.
  let [x, y] = [0, 0]
  Object.defineProperty(box, 'scrollLeft', { configurable: true, get: () => x, set: (to: number) => (x = Math.max(0, Math.min(box.scrollWidth - box.clientWidth, to))) })
  Object.defineProperty(box, 'scrollTop', { configurable: true, get: () => y, set: (to: number) => (y = Math.max(0, Math.min(box.scrollHeight - box.clientHeight, to))) })
  touch(box, 'touchstart', [[160, 210], [260, 210]])
  touch(box, 'touchmove', [[140, 210], [340, 210]])
  await new Promise((resolve) => requestAnimationFrame(resolve))
  await settle(1)
  // The point 200 of the picture was at 210; at twice the size it is 400 into it, and stands at 240.
  expect([chosen.value, x, y]).toEqual([2, 170, 200])
})

test('the second tap on another picture is its first, and a pinch ends with the picture it was on', async () => {
  const { box, chosen } = mountBox('auto')
  const next = (): void => {
    const other = document.createElement('i')
    other.dataset['zoomed'] = ''
    other.getBoundingClientRect = () => rect(10, 10, 400, 400)
    box.replaceChildren(other)
  }
  tap(box, 100, 100)
  next()
  tap(box, 100, 100)
  await settle(1)
  expect(chosen.value).toBe('auto')
  touch(box, 'touchstart', [[100, 200], [200, 200]])
  next()
  touch(box, 'touchmove', [[50, 200], [250, 200]])
  await new Promise((resolve) => requestAnimationFrame(resolve))
  expect(chosen.value).toBe('auto')
  touch(box, 'touchend', [], [[50, 200]])
  tap(box, 100, 100)
  tap(box, 100, 100)
  await settle(1)
  expect(chosen.value).not.toBe('auto')
})

test('something fitted below the smallest step gets no larger when it should get smaller', async () => {
  const { zoom, chosen } = mountBox('whole', { width: 800, height: 11_000 })
  await settle(1)
  expect(zoom.scale.value).toBeCloseTo(400 / 11_000, 5)
  await zoom.to(zoom.scale.value * 0.9)
  expect(chosen.value).toBeCloseTo(400 / 11_000, 5)
})

test('a mouse pulls with the pointer that took hold, and lets go with the box', () => {
  const { box } = mountBox(3)
  const by: [number, number][] = []
  box.scrollBy = ((x: number, y: number) => by.push([x, y])) as never
  const send = (type: string, x: number, pointerId: number, on: EventTarget = window) => on.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerType: 'mouse', pointerId, clientX: x, clientY: 0 }))
  send('pointerdown', 100, 1, box)
  send('pointermove', 90, 1)
  send('pointermove', 20, 2)
  send('pointerup', 20, 2)
  send('pointermove', 80, 1)
  expect(by).toEqual([[10, 0], [10, 0]])
  view!.unmount()
  view = undefined
  send('pointermove', 70, 1)
  expect(by.length).toBe(2)
})

test('letting go after a pull presses nothing; a click does, also one of an unsteady hand', async () => {
  const { box } = mountBox(3)
  box.scrollBy = (() => undefined) as never
  let presses = 0
  box.addEventListener('click', () => presses++)
  const press = (by: number): void => {
    const send = (type: string, x: number, on: EventTarget) => on.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerType: 'mouse', pointerId: 1, clientX: x, clientY: 0 }))
    send('pointerdown', 100, box)
    send('pointermove', 100 + by, window)
    send('pointerup', 100 + by, window)
    box.click()
  }
  press(2)
  expect(presses).toBe(1)
  press(40)
  expect(presses).toBe(1)
  // Let go outside of the window no click comes: the next one is a press again.
  await settle(1)
  box.click()
  expect([presses, box.dataset['pulling']]).toEqual([2, undefined])
})

test('a fit leaves the scroll-padding free, something larger may take it before it is beyond the box', async () => {
  const width = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!, height = Object.getOwnPropertyDescriptor(Element.prototype, 'clientHeight')!
  Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => page.width + 120 })
  Object.defineProperty(Element.prototype, 'clientHeight', { configurable: true, get: () => page.height * 2 })
  const real = globalThis.getComputedStyle
  globalThis.getComputedStyle = (() => ({ getPropertyValue: (name: string) => (/scroll-padding-(left|right)/.test(name) ? '70px' : '0px') })) as never
  try {
    let zoom!: Zoom
    const chosen = ref<Scale>('width')
    view = mount(defineComponent(() => {
      const box = ref<HTMLElement | null>(null)
      zoom = useZoom(box, { chosen, size: () => page })
      return () => h('div', { ref: box })
    }))
    await settle(1)
    expect(zoom.width.value).toBeCloseTo(page.width - 20)
    await zoom.to(1.1)
    expect(zoom.beyond.value).toBe(false)
    await zoom.to((page.width + 130) / page.width)
    expect(zoom.beyond.value).toBe(true)
  } finally {
    globalThis.getComputedStyle = real
    Object.defineProperty(Element.prototype, 'clientWidth', width)
    Object.defineProperty(Element.prototype, 'clientHeight', height)
  }
})
