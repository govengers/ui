// ActionBar mounted: it sticks only while there is something to save, says where the form stands, and
// "saved" for a moment after a save that went through; and the keyboard stays in it.
import { afterEach, expect, jest, test } from 'bun:test'
import { defineComponent, h, nextTick, reactive, ref, type Component } from 'vue'
import { key, mount, settle, type Mounted } from '../../scripts/test/mount'
import { TestResizeObserver } from '../../scripts/test/resize'
import ActionBar from './ActionBar.vue'

let view: Mounted | undefined
afterEach(() => { view?.unmount(); view = undefined })

async function show(props: Record<string, unknown> = {}, slots: Record<string, () => unknown> = {}) {
  const given = reactive({ ...props })
  view = mount(defineComponent({ render: () => h(ActionBar as Component, given, { default: () => h('button', 'Save'), ...slots }) }))
  await settle()
  return given
}
const bar = () => view!.root.querySelector<HTMLElement>('.ui-action-bar')!
const words = () => bar().querySelector('.ui-action-bar__lead')?.textContent?.trim()

test('without a state it stays and says nothing', async () => {
  await show()
  expect([bar().hasAttribute('data-sticky'), words()]).toEqual([true, ''])
})

test('it stays while there is something to save', async () => {
  const given = await show({ state: 'clean' })
  expect([bar().hasAttribute('data-sticky'), words()]).toEqual([false, ''])
  for (const [state, says] of [['dirty', 'Unsaved changes'], ['saving', 'Saving'], ['error', 'Not saved']] as const) {
    given['state'] = state
    await settle()
    expect([bar().hasAttribute('data-sticky'), words()], state).toEqual([true, says])
  }
})

test('after a save it says so; undone by hand it does not', async () => {
  const given = await show({ state: 'dirty' })
  given['state'] = 'clean'
  await settle()
  expect([bar().dataset['state'], words()]).toEqual(['clean', ''])
  given['state'] = 'dirty'
  await settle()
  given['state'] = 'saving'
  await settle()
  given['state'] = 'clean'
  await settle()
  expect([bar().dataset['state'], bar().hasAttribute('data-sticky'), words()]).toEqual(['saved', true, 'Saved'])
  given['state'] = 'dirty'
  await settle()
  expect(words()).toBe('Unsaved changes')
})

test('the dangerous one has a place of its own, before the words and the others', async () => {
  await show({ sticky: false }, { danger: () => h('button', 'Reject'), lead: () => '3 of 12 checked' })
  expect(bar().hasAttribute('data-sticky')).toBe(false)
  expect([...bar().querySelector('.ui-action-bar__row')!.children].map(part => part.textContent)).toEqual(['Reject', '3 of 12 checked', 'Save'])
})

test('Discard goes with what it discarded, and the focus stays in the bar; a click does not move the page', async () => {
  const changed = ref(true)
  const given = await show({ state: 'dirty' }, { default: () => [changed.value ? h('button', { class: 'discard' }, 'Discard') : null, h('button', { class: 'save' }, 'Save')] })
  const save = bar().querySelector<HTMLElement>('.save')!
  const asked: (FocusOptions | undefined)[] = []
  const focus = save.focus.bind(save)
  save.focus = options => { asked.push(options); focus(options) }
  const discard = bar().querySelector<HTMLElement>('.discard')!
  discard.focus()
  // jsdom knows no pointer: this one was pressed with it.
  discard.matches = () => false
  changed.value = false
  given['state'] = 'clean'
  await settle()
  expect([document.activeElement === save, asked]).toEqual([true, [{ preventScroll: true }]])
})

test('saved, it stays under the keyboard that is on it, and goes when the person goes on', async () => {
  let see: ((entries: Partial<IntersectionObserverEntry>[]) => void) | undefined
  ;(globalThis as Record<string, unknown>)['IntersectionObserver'] = class {
    constructor(callback: typeof see) { see = callback }
    observe() {}
    disconnect() {}
  }
  jest.useFakeTimers()
  const turn = async (ms = 0) => { jest.advanceTimersByTime(ms); for (let round = 0; round < 4; round++) await nextTick() }
  try {
    const given = reactive<Record<string, unknown>>({ state: 'dirty' })
    view = mount(defineComponent({ render: () => h('div', [h('h1', { tabindex: -1 }, 'Order'), h('input'), h(ActionBar as Component, given, { default: () => h('button', 'Save') })]) }))
    await turn()
    // The end of the form is still below.
    see!([{ isIntersecting: true, intersectionRatio: 0.9, boundingClientRect: { bottom: 800 } as DOMRect, rootBounds: { bottom: 799 } as DOMRect }])
    const button = bar().querySelector('button')!
    key(document.body, 'Tab')
    button.focus()
    for (const state of ['saving', 'clean']) { given['state'] = state; await turn() }
    await turn(2100)
    expect([bar().dataset['state'], bar().hasAttribute('data-sticky')]).toEqual(['clean', true])
    view.root.querySelector('input')!.focus()
    await turn()
    expect(bar().hasAttribute('data-sticky')).toBe(false)
  } finally {
    jest.useRealTimers()
    delete (globalThis as Record<string, unknown>)['IntersectionObserver']
  }
})

test('the box it sticks in knows how high it is, and forgets it when nothing is left to save', async () => {
  const own = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')!
  let height = 64
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => height })
  try {
    const given = await show({ state: 'dirty' })
    const room = () => document.documentElement.style.scrollPaddingBottom
    expect(room()).toContain('64px')
    height = 128
    TestResizeObserver.last!.report()
    expect(room()).toContain('128px')
    given['state'] = 'clean'
    await settle()
    expect(room()).toBe('')
  } finally { Object.defineProperty(HTMLElement.prototype, 'offsetHeight', own) }
})

test('the first change does not bring the bar over the field it is made in: the box scrolls by what it covers', async () => {
  let see: ((entries: Partial<IntersectionObserverEntry>[]) => void) | undefined
  ;(globalThis as Record<string, unknown>)['IntersectionObserver'] = class {
    constructor(callback: typeof see) { see = callback }
    observe() {}
    disconnect() {}
  }
  const { getBoundingClientRect } = Element.prototype
  const by: number[] = []
  Element.prototype.getBoundingClientRect = function (this: Element) { return (this.matches('input') ? { top: 700, bottom: 744 } : { top: 0, bottom: 800 }) as DOMRect }
  const own = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')!
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 80 })
  try {
    const given = reactive<Record<string, unknown>>({ state: 'clean' })
    view = mount(defineComponent({ render: () => h('div', { class: 'box', style: 'overflow: auto' }, [h('h1', { tabindex: -1 }, 'Order'), h('input'), h(ActionBar as Component, given, { default: () => h('button', 'Save') })]) }))
    await settle()
    const box = view.root.querySelector<HTMLElement>('.box')!
    box.scrollBy = ((to: ScrollToOptions) => { by.push(to.top!) }) as typeof box.scrollBy
    see!([{ isIntersecting: false, intersectionRatio: 0, boundingClientRect: { bottom: 1200 } as DOMRect, rootBounds: { bottom: 799 } as DOMRect }])
    // A draft that comes with the page, while the focus is still on its heading: nobody is in a field, nothing moves.
    view.root.querySelector('h1')!.focus()
    given['state'] = 'dirty'
    await settle()
    given['state'] = 'clean'
    await settle()
    expect(by).toEqual([])
    view.root.querySelector('input')!.focus()
    given['state'] = 'dirty'
    await settle()
    expect(by).toEqual([36])
  } finally {
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', own)
    Element.prototype.getBoundingClientRect = getBoundingClientRect
    delete (globalThis as Record<string, unknown>)['IntersectionObserver']
  }
})
