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
function mountBox(start: Scale): { zoom: Zoom; box: HTMLElement; chosen: { value: Scale } } {
  let zoom!: Zoom
  const chosen = ref<Scale>(start)
  view = mount(defineComponent(() => {
    const box = ref<HTMLElement | null>(null)
    zoom = useZoom(box, { chosen, size: () => page })
    return () => h('div', { ref: box, style: 'padding: 10px', ...Object.fromEntries(Object.entries(zoom.on).map(([name, run]) => [`on${name[0]!.toUpperCase()}${name.slice(1)}`, run])) }, [h('i', { 'data-zoomed': '', style: { width: `${zoom.width.value}px` } })])
  }))
  const box = view.root.firstElementChild as HTMLElement
  const thing = box.firstElementChild!
  Object.defineProperties(box, { clientWidth: { value: 420 }, clientHeight: { value: 420 }, scrollTop: { value: 0, writable: true }, scrollLeft: { value: 0, writable: true } })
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

test('two taps go close and back; it stops a little past the last step', async () => {
  const { zoom, chosen } = mountBox('auto')
  zoom.closer({ x: 100, y: 100 })
  await settle(1)
  expect(chosen.value).toBe(2)
  zoom.closer({ x: 100, y: 100 })
  await settle(1)
  expect(chosen.value).toBe('auto')
  await zoom.to(40)
  expect(chosen.value).toBe(6)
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
