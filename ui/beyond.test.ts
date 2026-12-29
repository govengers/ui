// beyond: past an edge only on that side, and the edge is read again when the box changes its size.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { computed, defineComponent, h, ref, type Ref } from 'vue'
import { mount, settle, type Mounted } from '../scripts/test/mount'
import { TestResizeObserver } from '../scripts/test/resize'
import { useBeyond, useSight } from './beyond'

type Entry = Pick<IntersectionObserverEntry, 'isIntersecting' | 'intersectionRatio' | 'boundingClientRect' | 'rootBounds'>
let see: (entries: Entry[]) => void
let options: IntersectionObserverInit[] = []
let view: Mounted | undefined
beforeEach(() => {
  options = []
  ;(globalThis as Record<string, unknown>)['IntersectionObserver'] = class {
    constructor(callback: typeof see, given: IntersectionObserverInit) { see = callback; options.push(given) }
    observe() {}
    disconnect() {}
  }
})
afterEach(() => { view?.unmount(); delete (globalThis as Record<string, unknown>)['IntersectionObserver'] })

const entry = (isIntersecting: boolean, top: number, intersectionRatio = isIntersecting ? 1 : 0): Entry => ({ isIntersecting, intersectionRatio, boundingClientRect: { top, bottom: top + 20 } as DOMRect, rootBounds: { top: 56, bottom: 800 } as DOMRect })
function show(side: 'top' | 'bottom', edge: () => number, part = false): Ref<boolean> {
  let beyond!: Ref<boolean>
  view = mount(defineComponent({ setup() { const element = ref<HTMLElement | null>(null); beyond = useBeyond(element, side, edge, part); return () => h('div', { style: 'overflow: auto', class: 'box' }, h('h1', { ref: element })) } }))
  return beyond
}

test('at the top: gone upwards, not still below', async () => {
  const beyond = show('top', () => 56)
  await settle(1)
  expect(options[0]).toMatchObject({ root: view!.root.querySelector('.box'), rootMargin: '-56px 0px 0px' })
  see([entry(false, 900)])
  expect(beyond.value).toBe(false)
  see([entry(false, 10)])
  expect(beyond.value).toBe(true)
  see([entry(true, 40)])
  expect(beyond.value).toBe(false)
})

test('out and in again before it was told: the last one counts; what is gone lies past no edge', async () => {
  const there = ref(true)
  let beyond!: Ref<boolean>
  view = mount(defineComponent(() => { const element = ref<HTMLElement | null>(null); beyond = useBeyond(element, 'top', () => 56); return () => (there.value ? h('h1', { ref: element }) : h('p')) }))
  await settle(1)
  // Without a box it is the page. In a frame the browser would otherwise measure by the window around it.
  expect(options[0]!.root).toBe(document)
  see([entry(false, 10), entry(true, 60)])
  expect(beyond.value).toBe(false)
  see([entry(false, 10)])
  expect(beyond.value).toBe(true)
  there.value = false
  await settle(1)
  expect(beyond.value).toBe(false)
})

test('at the bottom: still below, not gone upwards', async () => {
  const beyond = show('bottom', () => 54)
  await settle(1)
  see([entry(false, 900)])
  expect(beyond.value).toBe(true)
  see([entry(false, 10)])
  expect(beyond.value).toBe(false)
})

test('a sticky element is past while a part of it is over the edge', async () => {
  const beyond = show('bottom', () => 1, true)
  await settle(1)
  see([entry(true, 781, 0.95)])
  expect(beyond.value).toBe(true)
  see([entry(true, 700)])
  expect(beyond.value).toBe(false)
  see([entry(true, 40, 0.5)])
  expect(beyond.value).toBe(false)
})

test('another edge after the box changed its size is observed anew', async () => {
  let edge = 0
  show('top', () => edge)
  await settle(1)
  edge = 56
  TestResizeObserver.last!.report()
  TestResizeObserver.last!.report()
  expect(options.map(({ rootMargin }) => rootMargin)).toEqual(['0px 0px 0px', '-56px 0px 0px'])
})

test('a box that was not drawn (a closed dialog) is asked again when it opens', async () => {
  const box = Element.prototype as { checkVisibility?: () => boolean }
  box.checkVisibility = () => false
  try {
    show('bottom', () => 0)
    await settle(1)
    TestResizeObserver.last!.report()
    expect(options).toHaveLength(1)
    box.checkVisibility = () => true
    TestResizeObserver.last!.report()
    TestResizeObserver.last!.report()
    expect(options).toHaveLength(2)
  } finally {
    delete box.checkVisibility
  }
})

test('in sight only once it was on the screen', async () => {
  let inSight!: Ref<boolean>
  view = mount(defineComponent({ setup() { const element = ref<HTMLElement | null>(null); inSight = useSight(element); return () => h('p', { ref: element }) } }))
  await settle(1)
  expect(inSight.value).toBe(false)
  see([entry(true, 40)])
  expect(inSight.value).toBe(true)
  see([entry(true, 40), entry(false, 900)])
  expect(inSight.value).toBe(false)
})

test('what came last is in sight only once the browser has looked again: it may have pushed the end off the screen', async () => {
  let inSight!: Readonly<Ref<boolean>>
  const last = ref('a')
  view = mount(defineComponent({ setup() { const element = ref<HTMLElement | null>(null); inSight = useSight(element, () => last.value); return () => h('p', { ref: element }) } }))
  await settle(1)
  const early = see
  see([entry(true, 700)])
  expect(inSight.value).toBe(true)
  last.value = 'b'
  expect(inSight.value).toBe(false)
  await settle(1)
  // An answer about the one before says nothing of this one.
  early([entry(true, 700)])
  expect(inSight.value).toBe(false)
  see([entry(true, 700)])
  expect(inSight.value).toBe(true)
})

test('what lies under a bar is not in sight, and an answer about another element is none about this one', async () => {
  let inSight!: Readonly<Ref<boolean>>
  const atTop = ref(true)
  view = mount(defineComponent({ setup() {
    const [head, foot] = [ref<HTMLElement | null>(null), ref<HTMLElement | null>(null)]
    inSight = useSight(computed(() => (atTop.value ? head.value : foot.value)), () => 'the same', () => [48, 56])
    return () => [h('p', { ref: head }), h('p', { ref: foot })]
  } }))
  await settle(1)
  expect(options.at(-1)!.rootMargin).toBe('-48px 0px -56px')
  const early = see
  see([entry(true, 60)])
  expect(inSight.value).toBe(true)
  atTop.value = false
  expect(inSight.value).toBe(false)
  early([entry(true, 60)])
  expect(inSight.value).toBe(false)
  await settle(1)
  early([entry(true, 60)])
  expect(inSight.value).toBe(false)
  see([entry(true, 700)])
  expect(inSight.value).toBe(true)
})

test('on the page it is measured against the screen of its own document: in a frame that of the window has other coordinates', async () => {
  view = mount(defineComponent({ setup() { const element = ref<HTMLElement | null>(null); useBeyond(element, 'bottom', () => 1, true); useSight(element); return () => h('p', { ref: element }) } }))
  await settle(1)
  expect(options.map(({ root }) => root === document)).toEqual([true, true])
})
