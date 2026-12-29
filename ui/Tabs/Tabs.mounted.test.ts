// Tabs mounted (D69): the active tab of a strip wider than its box is scrolled into it on mount and
// on a new active tab, and again on a change of the items or of the strip's size unless the user has
// scrolled the strip since; a position the browser moved by itself (a clamp) and a tap on a tab are
// no user scroll. The mark under the active tab (D119) slides for a new active tab only.
// jsdom has no layout: the strip (150 px) and its tabs (100 px each) get their boxes from the
// stand-ins below, and the harness's ResizeObserver is a stand-in whose `report()` is the browser's notice.
import { afterAll, beforeAll, expect, test } from 'bun:test'
import { defineComponent, h, nextTick, reactive, type Component } from 'vue'
import { useRouter, type Router } from 'vue-router'
import { key, mount, settle as answer } from '../../scripts/test/mount'
import { usePopovers } from '../../scripts/test/popover'
import { TestResizeObserver } from '../../scripts/test/resize'
import TabPanel from './TabPanel.vue'
import { useTab } from './tabs'
import Tabs from './Tabs.vue'

usePopovers()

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
  expect(strip.scrollLeft).toBe(175) // "c" at 200..300, as much of each neighbour as there is room for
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
  expect(strip.scrollLeft).toBe(175)
  strip.scrollLeft = 100
  state.items = state.items.map(item => ({ ...item, count: 13 }))
  await settle()
  expect(strip.scrollLeft).toBe(175)
  strip.scrollLeft = 0
  TestResizeObserver.last!.report()
  expect(strip.scrollLeft).toBe(175)

  // A tap on a tab and the Tab key scroll nothing (the next size change places the active tab
  // again); a press on the strip itself (its scrollbar) is the user's scroll.
  const active = strip.querySelector<HTMLElement>('[aria-selected="true"]')!
  active.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  key(active, 'Tab')
  strip.scrollLeft = 0
  TestResizeObserver.last!.report()
  expect(strip.scrollLeft).toBe(175)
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
  expect(strip.scrollLeft).toBe(175)
  const link = strip.querySelector<HTMLElement>('[aria-current="page"]')!
  key(link, 'Tab')
  strip.scrollLeft = 0
  TestResizeObserver.last!.report()
  expect(strip.scrollLeft).toBe(175)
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

  // A link in the address brings a new tab and, in the same moment, new items: their addresses.
  state.items = state.items.map(item => ({ ...item }))
  state.value = 'a'
  await settle()
  expect(mark()).toEqual(['0px', '100px', 'true'])
  state.items = state.items.map(item => ({ ...item }))
  state.value = 'c'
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

test('the mark is as wide as the words; what hangs out at the start makes no menu of all tabs', async () => {
  // Two tabs are 200 wide, the row 150: only with 50 more there is room.
  const own = globalThis.getComputedStyle
  let out = '-50px'
  globalThis.getComputedStyle = ((element: Element) => new Proxy(own(element), {
    get: (all, name) => name === 'marginInlineStart' ? out : name === 'paddingInlineStart' ? '12px' : Reflect.get(all, name, all),
  })) as typeof globalThis.getComputedStyle
  try {
    const rows = Object.getOwnPropertyDescriptor(proto, 'clientWidth')!
    Object.defineProperty(proto, 'clientWidth', { configurable: true, get: () => 150 })
    const items = ['a', 'b'].map(value => ({ value, label: value }))
    const view = mount(Tabs as Component, () => ({ items, modelValue: 'b' }))
    await nextTick()
    await nextTick()
    const strip = view.root.querySelector<HTMLElement>('.ui-tabs')!
    expect([strip.style.getPropertyValue('--ui-tabs-x'), strip.style.getPropertyValue('--ui-tabs-w')]).toEqual(['112px', '76px'])
    expect(view.root.querySelector('.ui-tabs__all')).toBeNull()
    out = '-12px'
    TestResizeObserver.last!.report()
    await nextTick()
    expect(view.root.querySelector('.ui-tabs__all')).not.toBeNull()
    view.unmount()
    Object.defineProperty(proto, 'clientWidth', rows)
  } finally {
    globalThis.getComputedStyle = own
  }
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

const letters = ['a', 'b', 'c', 'd'].map(value => ({ value, label: value }))

test('under each other the arrows go up and down, and the list says so', async () => {
  const state = reactive({ value: 'a' })
  const view = mount(Tabs as Component, () => ({ items: letters, modelValue: state.value, label: 'Views', 'onUpdate:modelValue': (value: string) => { state.value = value } }))
  const strip = view.root.querySelector<HTMLElement>('.ui-tabs')!
  await nextTick()
  expect(strip.getAttribute('aria-orientation')).toBeNull()
  strip.style.flexDirection = 'column'
  TestResizeObserver.last!.report()
  await nextTick()
  expect(strip.getAttribute('aria-orientation')).toBe('vertical')
  const press = async (name: string) => {
    key(strip.querySelector('[aria-selected="true"]')!, name)
    await nextTick()
    return state.value
  }
  expect(await press('ArrowDown')).toBe('b')
  expect(await press('ArrowRight')).toBe('b')
  expect(await press('ArrowUp')).toBe('a')
  expect(await press('ArrowUp')).toBe('d')
  view.unmount()
})
test('the arrows go the way the words go, over what is disabled and round at the ends', async () => {
  const state = reactive({ value: 'a' })
  const items = letters.map(item => ({ ...item, disabled: item.value === 'b' }))
  const view = mount(Tabs as Component, () => ({ items, modelValue: state.value, label: 'Views', 'onUpdate:modelValue': (value: string) => { state.value = value } }))
  const strip = view.root.querySelector<HTMLElement>('.ui-tabs')!
  const press = async (name: string) => {
    key(strip.querySelector('[aria-selected="true"]')!, name)
    await nextTick()
    return [state.value, document.activeElement?.textContent]
  }
  expect(await press('ArrowRight')).toEqual(['c', 'c'])
  expect(await press('ArrowLeft')).toEqual(['a', 'a'])
  strip.style.direction = 'rtl'
  expect(await press('ArrowRight')).toEqual(['d', 'd'])
  expect(await press('ArrowRight')).toEqual(['c', 'c'])
  view.unmount()
})

test('a count is a plain number of its language, also in the name of the tab', async () => {
  const view = mount(Tabs as Component, () => ({ items: [{ value: 'a', label: 'Orders', count: 12847 }, { value: 'b', label: 'Files', count: 0 }], modelValue: 'a' }))
  expect([...view.root.querySelectorAll('[role="tab"]')].map(tab => tab.textContent?.trim())).toEqual(['Orders 12,847', 'Files 0'])
  view.unmount()
})

test('a mark says in words what is not settled in a tab that is not open', async () => {
  const view = mount(Tabs as Component, () => ({ items: [{ value: 'a', label: 'Address' }, { value: 'b', label: 'Terms', mark: 'unsaved changes' }], modelValue: 'a' }))
  expect([...view.root.querySelectorAll('[role="tab"]')].map(tab => tab.textContent?.replace(/\s+/g, ' ').trim())).toEqual(['Address', 'Terms unsaved changes'])
  view.unmount()
})

test('a strip that goes on has a menu of all tabs, with the active one ticked', async () => {
  const state = reactive({ value: 'a' })
  const view = mount(Tabs as Component, () => ({ items: letters, modelValue: state.value, label: 'Views', 'onUpdate:modelValue': (value: string) => { state.value = value } }))
  await nextTick()
  await nextTick()
  const all = view.root.querySelector<HTMLButtonElement>('button[aria-label="All tabs"]')!
  all.click()
  await nextTick()
  const rows = [...view.root.querySelectorAll<HTMLElement>('[role="menuitemradio"]')]
  expect(rows.map(row => row.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false', 'false'])
  rows[2]!.click()
  await nextTick()
  expect(state.value).toBe('c')
  view.unmount()
})

test('a finger has the menu where the strip ends between two tabs, and none where a cut word says that it goes on', async () => {
  const state = reactive({ items: letters.slice(0, 2) })
  const view = mount(Tabs as Component, () => ({ items: state.items, modelValue: 'a' }))
  Object.defineProperty(view.root.querySelector('.ui-tabs-row')!, 'clientWidth', { value: 150 })
  const far = async (width: number, count: number): Promise<boolean> => {
    tabWidth = width
    state.items = letters.slice(0, count)
    await nextTick()
    await nextTick()
    return view.root.querySelector('.ui-tabs__all')!.hasAttribute('data-far')
  }
  try {
    // The edge at 150: through the second tab, 2 px behind it, and through the first letter of the third.
    expect([await far(100, 2), await far(74, 3), await far(66, 3)]).toEqual([false, true, true])
  } finally { tabWidth = 100 }
  view.unmount()
})

test('the menu of all tabs says what is not settled, too', async () => {
  const view = mount(Tabs as Component, () => ({ items: letters.map((item, nth) => (nth === 2 ? { ...item, mark: 'unsaved changes' } : item)), modelValue: 'a' }))
  await nextTick()
  await nextTick()
  const row = [...view.root.querySelectorAll('[role="menuitemradio"]')][2]!
  expect(document.getElementById(row.getAttribute('aria-describedby')!)?.textContent).toBe('unsaved changes')
  view.unmount()
})

test('Alt and Left is the way back of the browser, not a tab', async () => {
  const state = reactive({ value: 'b' })
  const view = mount(Tabs as Component, () => ({ items: letters, modelValue: state.value, 'onUpdate:modelValue': (value: string) => { state.value = value } }))
  const tab = view.root.querySelector<HTMLElement>('[aria-selected="true"]')!
  tab.focus()
  for (const held of ['altKey', 'metaKey', 'ctrlKey']) expect(key(tab, 'ArrowLeft', { [held]: true }).defaultPrevented).toBe(false)
  expect(state.value).toBe('b')
  view.unmount()
})

test('a tab that goes or is shut while it has the focus gives it to the active one', async () => {
  const state = reactive({ value: 'd', items: [...letters] })
  const view = mount(Tabs as Component, () => ({ items: state.items, modelValue: state.value, 'onUpdate:modelValue': (value: string) => { state.value = value } }))
  const focused = () => document.activeElement?.textContent?.trim()
  view.root.querySelector<HTMLElement>('[aria-selected="true"]')!.focus()
  expect(focused()).toBe('d')
  state.items = letters.slice(0, 3)
  state.value = 'c'
  await nextTick()
  await nextTick()
  expect(focused()).toBe('c')
  state.items = letters.slice(0, 3).map(item => ({ ...item, disabled: item.value === 'c' }))
  state.value = 'a'
  await nextTick()
  await nextTick()
  expect(focused()).toBe('a')
  view.unmount()
})

test('a TabPanel carries the name of the active tab, and that tab points at it', async () => {
  const state = reactive({ value: 'a' })
  const view = mount(defineComponent({ render: () => [
    h(Tabs, { id: 'customer', items: letters, modelValue: state.value }),
    h(TabPanel, { tabs: 'customer', value: state.value }, { default: () => `about ${state.value}` }),
  ] }))
  const wired = () => {
    const panel = view.root.querySelector('[role="tabpanel"]')!
    return [document.getElementById(panel.getAttribute('aria-labelledby')!)?.textContent, view.root.querySelector(`[aria-controls="${panel.id}"]`)?.textContent, panel.textContent]
  }
  expect(wired()).toEqual(['a', 'a', 'about a'])
  state.value = 'b'
  await nextTick()
  expect(wired()).toEqual(['b', 'b', 'about b'])
  view.unmount()
})

test('useTab: the address names the tab, the first one needs no word, and leaving the page keeps it', async () => {
  let router!: Router
  let tab!: ReturnType<typeof useTab<'orders' | 'files'>>
  const view = mount(defineComponent({ setup() { router = useRouter(); tab = useTab('tab', ['orders', 'files']); return () => tab.value } }))
  const now = (): string => tab.value
  await router.push('/customers/3?page=2')
  tab.value = 'files'
  // At once, before the router is through.
  expect(now()).toBe('files')
  await answer()
  expect(router.currentRoute.value.fullPath).toBe('/customers/3?page=2&tab=files')
  tab.value = 'orders'
  await answer()
  expect(router.currentRoute.value.fullPath).toBe('/customers/3?page=2')
  await router.push('/customers/3?tab=nonsense')
  expect(now()).toBe('orders')
  await router.push('/customers/3?tab=files')
  await nextTick()
  expect(now()).toBe('files')
  router.addRoute({ path: '/elsewhere', component: { render: () => null } })
  await router.push('/elsewhere')
  await nextTick()
  expect(now()).toBe('files')
  view.unmount()
})

test('by key: a tab the page does not take is in sight all the same, one a guard takes back gives the focus to the active one, and the line does not slide', async () => {
  const state = reactive({ value: 'd', takes: false })
  const items = ['a', 'b', 'c', 'd'].map(value => ({ value, label: value }))
  const view = mount(defineComponent({ render: () => h(Tabs, { items, 'modelValue': state.value, 'label': 'Views', 'onUpdate:modelValue': (value: string) => { if (state.takes) state.value = value } }) }))
  const strip = view.root.querySelector<HTMLElement>('.ui-tabs')!
  const settle = async () => { await nextTick(); await nextTick(); await nextTick() }
  await settle()
  const tab = (value: string) => [...strip.children].find(each => each.textContent === value) as HTMLElement
  tab('d').focus()
  key(tab('d'), 'Home')
  await settle()
  expect([document.activeElement?.textContent, strip.scrollLeft, tab('d').getAttribute('aria-selected')]).toEqual(['a', 0, 'true'])
  state.takes = true
  key(tab('a'), 'ArrowRight')
  await settle()
  expect([document.activeElement?.textContent, tab('b').getAttribute('aria-selected'), strip.dataset['slide']]).toEqual(['b', 'true', undefined])
  // The guard says no a moment later.
  state.value = 'd'
  await settle()
  expect([document.activeElement?.textContent, strip.scrollLeft]).toEqual(['d', 250])
  // Whoever has left the strip is not called back.
  tab('d').blur()
  state.value = 'a'
  await settle()
  expect(document.activeElement).toBe(document.body)
  view.unmount()
})

test('counts that arrive leave the link that has the focus in sight', async () => {
  const state = reactive({ count: 1 })
  const view = mount(Tabs as Component, () => ({ items: ['a', 'b', 'c', 'd'].map(value => ({ value, label: value, count: state.count, to: `/${value}` })), modelValue: 'a', label: 'Views' }))
  const strip = view.root.querySelector<HTMLElement>('.ui-tabs')!
  await nextTick()
  const last = strip.lastElementChild as HTMLElement
  last.focus()
  strip.scrollLeft = 250
  state.count = 2
  await nextTick()
  await nextTick()
  expect(strip.scrollLeft).toBe(250)
  last.blur()
  state.count = 3
  await nextTick()
  await nextTick()
  expect(strip.scrollLeft).toBe(0)
  view.unmount()
})
