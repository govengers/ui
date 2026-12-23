// Tabs mounted (D69): the active tab of a strip wider than its box is scrolled into it on mount and
// on a new active tab, and again on a change of the items or of the strip's size unless the user has
// scrolled the strip since; a position the browser moved by itself (a clamp) and a tap on a tab are
// no user scroll. The mark under the active tab (D119) slides for a new active tab only.
// jsdom has no layout: the strip (150 px) and its tabs (100 px each) get their boxes from the
// stand-ins below, and the harness's ResizeObserver is a stand-in whose `report()` is the browser's notice.
import { afterAll, beforeAll, expect, test } from 'bun:test'
import { nextTick, reactive, type Component } from 'vue'
import { key, mount } from '../../scripts/test/mount'
import { TestResizeObserver } from '../../scripts/test/resize'
import Tabs from './Tabs.vue'

const strips = new WeakMap<Element, number>()
const isStrip = (element: Element): boolean => element.classList.contains('ui-tabs')
const width = (element: Element): number => element.children.length * 100
const proto = HTMLElement.prototype
const shadowed = ['scrollLeft', 'scrollWidth', 'clientWidth', 'getBoundingClientRect', 'offsetLeft', 'offsetWidth'] as const
/** The width of one tab, 0 while the strip is in a panel that is not shown. */
let tabWidth = 100
// jsdom has some of these on this very prototype: put its own back, or later files find none.
const own = shadowed.map(name => [name, Object.getOwnPropertyDescriptor(proto, name)] as const)
beforeAll(() => {
  Object.defineProperty(proto, 'offsetLeft', { configurable: true, get(this: HTMLElement) { return [...(this.parentElement?.children ?? [])].indexOf(this) * tabWidth } })
  Object.defineProperty(proto, 'offsetWidth', { configurable: true, get(this: HTMLElement) { return tabWidth } })
  Object.defineProperty(proto, 'scrollLeft', {
    configurable: true,
    get(this: HTMLElement) { return strips.get(this) ?? 0 },
    // The browser's clamp: never before the start, never past the end.
    set(this: HTMLElement, value: number) { if (isStrip(this)) strips.set(this, Math.max(0, Math.min(value, width(this) - 150))) },
  })
  Object.defineProperty(proto, 'scrollWidth', { configurable: true, get(this: HTMLElement) { return isStrip(this) ? width(this) : 0 } })
  Object.defineProperty(proto, 'clientWidth', { configurable: true, get(this: HTMLElement) { return isStrip(this) ? 150 : 0 } })
  Object.defineProperty(proto, 'getBoundingClientRect', {
    configurable: true,
    value(this: HTMLElement) {
      if (isStrip(this)) return { left: 0, right: 150, top: 0, bottom: 44, width: 150, height: 44 }
      const parent = this.parentElement!
      const left = [...parent.children].indexOf(this) * 100 - (strips.get(parent) ?? 0)
      return { left, right: left + 100, top: 0, bottom: 44, width: 100, height: 44 }
    },
  })
})
afterAll(() => {
  for (const [name, descriptor] of own) {
    if (descriptor) Object.defineProperty(proto, name, descriptor)
    else delete (proto as unknown as Record<string, unknown>)[name]
  }
})

test('the active tab is placed on mount and on every new active tab; items and size place it again unless the user scrolled', async () => {
  const state = reactive({ value: 'd', items: ['a', 'b', 'c', 'd'].map(value => ({ value, label: value })) })
  const view = mount(Tabs as Component, () => ({ items: state.items, modelValue: state.value, label: 'Views' }))
  const strip = view.root.querySelector<HTMLElement>('.ui-tabs')!
  const settle = async () => { await nextTick(); await nextTick() }
  await settle()
  expect(strip.scrollLeft).toBe(250) // "d" at 300..400 in a 150 px strip
  state.value = 'a'
  await settle()
  expect(strip.scrollLeft).toBe(0)

  // The user scrolls the strip: new counts and a new size leave it where the user put it.
  state.value = 'c'
  await settle()
  expect(strip.scrollLeft).toBe(150)
  strip.dispatchEvent(new Event('wheel'))
  strip.scrollLeft = 0
  state.items = state.items.map(item => ({ ...item, count: 12 }))
  await settle()
  TestResizeObserver.last!.report()
  expect(strip.scrollLeft).toBe(0)

  // A new active tab ends the user's scroll; a position the browser moved by itself (a clamp after
  // counts shrank, or a rotation in which nothing overflowed) is placed again by the items and the size.
  state.value = 'a'
  await settle()
  state.value = 'c'
  await settle()
  expect(strip.scrollLeft).toBe(150)
  strip.scrollLeft = 100
  state.items = state.items.map(item => ({ ...item, count: 13 }))
  await settle()
  expect(strip.scrollLeft).toBe(150)
  strip.scrollLeft = 0
  TestResizeObserver.last!.report()
  expect(strip.scrollLeft).toBe(150)

  // A tap on a tab and the Tab key scroll nothing (the next size change places the active tab
  // again); a press on the strip itself (its scrollbar) is the user's scroll.
  const active = strip.querySelector<HTMLElement>('[aria-selected="true"]')!
  active.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  key(active, 'Tab')
  strip.scrollLeft = 0
  TestResizeObserver.last!.report()
  expect(strip.scrollLeft).toBe(150)
  strip.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  strip.scrollLeft = 0
  TestResizeObserver.last!.report()
  expect(strip.scrollLeft).toBe(0)
  view.unmount()
})

test('in a nav of links the arrow, Home and End keys are the user\'s scroll, the Tab key is not', async () => {
  const items = ['a', 'b', 'c', 'd'].map(value => ({ value, label: value, to: `/views/${value}` }))
  const view = mount(Tabs as Component, () => ({ items, modelValue: 'c', label: 'Views' }))
  await nextTick()
  await nextTick()
  const strip = view.root.querySelector<HTMLElement>('nav.ui-tabs')!
  expect(strip.scrollLeft).toBe(150)
  const link = strip.querySelector<HTMLElement>('[aria-current="page"]')!
  key(link, 'Tab')
  strip.scrollLeft = 0
  TestResizeObserver.last!.report()
  expect(strip.scrollLeft).toBe(150)
  key(link, 'ArrowRight')
  strip.scrollLeft = 0
  TestResizeObserver.last!.report()
  expect(strip.scrollLeft).toBe(0)
  view.unmount()
})

test('the mark stands under the active tab at once and slides only for a new one', async () => {
  const state = reactive<{ value: string | undefined; items: { value: string; label: string; count?: number }[] }>({ value: 'b', items: ['a', 'b', 'c'].map(value => ({ value, label: value })) })
  const view = mount(Tabs as Component, () => ({ items: state.items, modelValue: state.value, label: 'Views' }))
  const strip = view.root.querySelector<HTMLElement>('.ui-tabs')!
  const settle = async () => { await nextTick(); await nextTick() }
  const mark = () => [strip.style.getPropertyValue('--ui-tabs-x'), strip.style.getPropertyValue('--ui-tabs-w'), strip.dataset.slide]
  await settle()
  expect(mark()).toEqual(['100px', '100px', undefined])

  state.value = 'c'
  await settle()
  expect(mark()).toEqual(['200px', '100px', 'true'])
  // The active tab is watched, not the one before it: a new font size widens the tabs, not the strip.
  expect([...strip.children].map(tab => TestResizeObserver.last!.observes(tab))).toEqual([false, false, true])
  // The observer's first notice after it was put on the new tab leaves the running slide alone.
  TestResizeObserver.last!.report()
  await settle()
  expect(mark()).toEqual(['200px', '100px', 'true'])

  // Counts that arrive, and a new size, place it without a slide.
  tabWidth = 120
  try {
    state.items = state.items.map(item => ({ ...item, count: 12 }))
    await settle()
    expect(mark()).toEqual(['240px', '120px', undefined])
    tabWidth = 110
    TestResizeObserver.last!.report()
    await settle()
    expect(mark()).toEqual(['220px', '110px', undefined])
  } finally { tabWidth = 100 }

  // No active tab, no mark; the next one does not slide in from where the last one stood.
  state.value = undefined
  await settle()
  expect(mark()).toEqual(['', '', undefined])
  state.value = 'a'
  await settle()
  expect(mark()).toEqual(['0px', '100px', undefined])
  view.unmount()
})

test('a strip in a panel that is not shown has no mark until its size is reported', async () => {
  tabWidth = 0
  try {
    const items = ['a', 'b'].map(value => ({ value, label: value, to: `/views/${value}` }))
    const view = mount(Tabs as Component, () => ({ items, modelValue: 'b', label: 'Views' }))
    await nextTick()
    await nextTick()
    const strip = view.root.querySelector<HTMLElement>('nav.ui-tabs')!
    expect(strip.style.getPropertyValue('--ui-tabs-w')).toBe('')
    tabWidth = 100
    TestResizeObserver.last!.report()
    await nextTick()
    expect([strip.style.getPropertyValue('--ui-tabs-x'), strip.dataset.slide]).toEqual(['100px', undefined])
    view.unmount()
  } finally { tabWidth = 100 }
})
