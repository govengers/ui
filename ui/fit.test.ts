import { afterEach, expect, test } from 'bun:test'
import { defineComponent, h, nextTick, ref, type Component } from 'vue'
import { mount, settle, type Mounted } from '../scripts/test/mount'
import { TestResizeObserver } from '../scripts/test/resize'
import { howManyFit, useCut, useFit, widthOf } from './fit'

test('all of them when they fit exactly, and then without room for a "More"', () => {
  expect(howManyFit({ widths: [100, 100, 100], room: 320, gap: 10, more: 50 })).toBe(3)
  expect(howManyFit({ widths: [100, 100, 100], room: 319, gap: 10, more: 50 })).toBe(2)
})

test('the "More" and its gap take their part, down to none', () => {
  expect(howManyFit({ widths: [100, 100, 100], room: 260, gap: 10, more: 50 })).toBe(1)
  expect(howManyFit({ widths: [100, 100, 100], room: 60, gap: 10, more: 50 })).toBe(0)
  expect(howManyFit({ widths: [], room: 0 })).toBe(0)
  // Where there is none, nothing is kept free for it.
  expect(howManyFit({ widths: [100, 100, 100], room: 210, gap: 10 })).toBe(2)
})

test('half a pixel is rounding: names of 100.2 px fit where the browser gave them their room', () => {
  expect(howManyFit({ widths: [100.2, 100.2], room: 200, gap: 0, more: 40 })).toBe(2)
})

test('a row in a picture drawn at two thirds counts in the same pixels as its room', () => {
  const box = (drawn: number, laidOut: number, height = 36, tall = 24): Element => Object.defineProperties(document.createElement('span'), { getBoundingClientRect: { value: () => ({ width: drawn, height: tall }) }, offsetWidth: { value: laidOut }, offsetHeight: { value: height } })
  expect(widthOf(box(66, 100))).toBe(100)
  expect(widthOf(box(100.4, 100, 36, 36))).toBe(100.4)
  expect(widthOf(box(66, 0, 0))).toBe(66)
})

let view: Mounted | undefined
afterEach(() => { view?.unmount(); view = undefined })

test('measured at once, again on a notice of the browser, and no more after the end', async () => {
  let room = 320
  let count = ref(0)
  const Row = defineComponent({
    setup() {
      const box = ref<HTMLElement | null>(null)
      count = useFit(box, () => ({ widths: [100, 100, 100], room, gap: 10, more: 50 }))
      return () => h('div', { ref: box }, [1, 2, 3].map(n => h('span', { 'data-fit': '', 'data-away': n > count.value ? '' : undefined })))
    },
  })
  view = mount(Row as Component)
  expect(count.value).toBe(3)
  room = 200
  const observer = TestResizeObserver.last!
  expect(observer.observes(view.root.querySelector('[data-fit]')!)).toBe(true)
  observer.report()
  await nextTick()
  expect(count.value).toBe(1)
  expect(view.root.querySelectorAll('[data-away]').length).toBe(2)
  await settle(1)
  view.unmount()
  view = undefined
  expect(TestResizeObserver.last!.disconnected).toBe(true)
})

test('a text is measured again when it becomes another one in a box as wide as before', async () => {
  const words = ref('Elbe')
  let cut = ref(false)
  view = mount(defineComponent(() => {
    const box = ref<HTMLElement | null>(null)
    cut = useCut(box)
    return () => h('p', { ref: box }, words.value)
  }))
  const box = view.root.querySelector('p')!
  Object.defineProperty(box, 'clientWidth', { get: () => 100 })
  Object.defineProperty(box, 'scrollWidth', { get: () => 10 * box.textContent!.length })
  words.value = 'Nordlicht Logistik'
  await settle(1)
  expect(cut.value).toBe(true)
  words.value = 'Elbe'
  await settle(1)
  expect(cut.value).toBe(false)
})

test('a text of several lines is cut when one of them is hidden, not when a letter reaches out of the last one', () => {
  const cutAt = (scrollHeight: number): boolean => {
    let cut = ref(false)
    const Text = defineComponent(() => {
      const box = ref<HTMLElement | null>(null)
      cut = useCut(box, true)
      const onVnodeBeforeMount = ({ el }: { el: unknown }): void => void Object.defineProperties(el as HTMLElement, { clientHeight: { value: 80 }, scrollHeight: { value: scrollHeight } })
      return () => h('p', { ref: box, onVnodeBeforeMount, style: 'line-height: 20px' }, 'Nordlicht Logistik')
    })
    mount(Text).unmount()
    return cut.value
  }
  expect([80, 85, 100, 160].map(cutAt)).toEqual([false, false, true, true])
})
