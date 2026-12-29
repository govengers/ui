// PageHeader mounted (D69, D107): `loading` puts a Skeleton bar where the title will be, named
// "Loading" for assistive technology, and one where the subtitle will be unless it is known.
// How tall the bars are against the text that replaces them is layout: a browser probe checks it.
import { afterEach, expect, test } from 'bun:test'
import { defineComponent, h, reactive, type Component } from 'vue'
import { mount, settle, type Mounted } from '../../scripts/test/mount'
import { TestResizeObserver } from '../../scripts/test/resize'
import Page from '../Page/Page.vue'
import PageHeader, { type PageAction } from './PageHeader.vue'

let view: Mounted | undefined
const { getBoundingClientRect } = Element.prototype
const clientWidth = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
afterEach(() => {
  view?.unmount()
  view = undefined
  Element.prototype.getBoundingClientRect = getBoundingClientRect
  Object.defineProperty(Element.prototype, 'clientWidth', clientWidth)
  delete (globalThis as Record<string, unknown>)['IntersectionObserver']
})

const parts = (root: HTMLElement) => {
  const header = root.querySelector('.ui-page-header')
  const title = root.querySelector('.ui-page-header__title')
  const subtitle = root.querySelector('.ui-page-header__subtitle')
  return {
    busy: header?.getAttribute('aria-busy') ?? null,
    title: title?.textContent?.replace(/ /g, ' ').trim(),
    titleBar: title?.querySelector('.ui-skeleton') !== null,
    subtitle: subtitle?.textContent?.replace(/ /g, ' ').trim() ?? null,
    subtitleBar: subtitle?.querySelector('.ui-skeleton') !== null && subtitle !== null,
  }
}

test('loaded: the title and subtitle, not busy', async () => {
  view = mount(PageHeader as Component, () => ({ title: 'Lindqvist Boats', subtitle: 'Customer since 2019' }))
  await settle(1)
  expect(parts(view.root)).toEqual({ busy: null, title: 'Lindqvist Boats', titleBar: false, subtitle: 'Customer since 2019', subtitleBar: false })
})

test('loading: bars for the title and the unknown subtitle, the heading named Loading, busy', async () => {
  view = mount(PageHeader as Component, () => ({ title: 'Customer', loading: true }))
  await settle(1)
  expect(parts(view.root)).toEqual({ busy: 'true', title: 'Loading', titleBar: true, subtitle: '', subtitleBar: true })
})

test('loading keeps a known subtitle and does not render the title slot', async () => {
  view = mount(PageHeader as Component, () => ({ title: 'Customer', subtitle: 'Customers', loading: true }), { title: () => h('span', 'Rich title') })
  await settle(1)
  expect(parts(view.root)).toEqual({ busy: 'true', title: 'Loading', titleBar: true, subtitle: 'Customers', subtitleBar: false })
})

test('loading a title that has no subtitle: one bar, so that nothing moves when the title comes', async () => {
  view = mount(PageHeader as Component, () => ({ title: 'Issues', loading: 'title' }))
  await settle(1)
  expect(parts(view.root)).toEqual({ busy: 'true', title: 'Loading', titleBar: true, subtitle: null, subtitleBar: false })
})

test('a page with a name of its own: a bar for the line under it alone, and the line when it is there', async () => {
  view = mount(PageHeader as Component, () => ({ title: 'Sharing', loading: 'subtitle' }))
  await settle()
  expect(view.root.querySelector('h1')!.textContent).toBe('Sharing')
  expect(view.root.querySelectorAll('.ui-page-header .ui-skeleton')).toHaveLength(1)
  expect(view.root.querySelector('.ui-page-header__subtitle .ui-skeleton')).toBeTruthy()
  view.unmount()
  view = mount(PageHeader as Component, () => ({ title: 'Sharing', loading: 'subtitle', subtitle: '7 documents' }))
  await settle()
  expect(view.root.querySelector('.ui-page-header .ui-skeleton')).toBeNull()
})

test('a subtitle of several lines on its way: a sentence as long as it holds the place, unseen and unheard', async () => {
  const expected = 'Nothing is late. The longest has waited for 8 days.'
  view = mount(PageHeader as Component, () => ({ title: 'Approvals', loading: 'subtitle', expected }))
  await settle()
  const place = view.root.querySelector('.ui-page-header__subtitle > [aria-hidden="true"]')!
  expect([place.textContent, place.querySelectorAll('.ui-skeleton').length]).toEqual([expected, 1])
  view.unmount()
  view = mount(PageHeader as Component, () => ({ title: 'Approvals', loading: 'subtitle', expected, subtitle: 'Nothing waits.' }))
  await settle()
  expect(view.root.querySelector('.ui-page-header__subtitle')!.textContent).toBe('Nothing waits.')
  expect(view.root.textContent).not.toContain(expected)
})

test('no subtitle and not loading: no subtitle line', async () => {
  view = mount(PageHeader as Component, () => ({ title: 'Customers' }))
  await settle(1)
  expect(parts(view.root).subtitle).toBeNull()
})

test('a fact holds its place with a bar while it loads, and says so when there is none', async () => {
  let loading = true
  view = mount(PageHeader as Component, () => ({ title: 'Order', loading, facts: [{ label: 'Customer', value: 'Lindqvist Boats', to: '/customers/1' }, { label: 'Delivery' }] }))
  await settle(1)
  const facts = () => [...view!.root.querySelectorAll('.ui-page-header__fact')].map(fact => [fact.querySelector('dt')!.textContent, fact.querySelector('dd')!.textContent?.trim(), fact.querySelector('.ui-skeleton') !== null])
  expect(facts()).toEqual([['Customer', 'Lindqvist Boats', false], ['Delivery', '', true]])
  expect(view.root.querySelector('dd a')?.getAttribute('href')).toBe('/customers/1')
  view.unmount()
  loading = false
  view = mount(PageHeader as Component, () => ({ title: 'Order', loading, facts: [{ label: 'Delivery' }] }))
  await settle(1)
  expect(facts()).toEqual([['Delivery', '–', false]])
})

test('a page with a name of its own keeps it while its facts load', async () => {
  view = mount(PageHeader as Component, () => ({ title: 'Orders', loading: 'facts', facts: [{ label: 'Open' }] }))
  await settle(1)
  expect(view.root.querySelector('h1')?.textContent?.trim()).toBe('Orders')
  expect(view.root.querySelector('dd .ui-skeleton')).not.toBeNull()
  expect(view.root.querySelector('header')?.getAttribute('aria-busy')).toBe('true')
})

test('the way up is a link with the name of that page; a trail shows every level above', async () => {
  const up = () => [...view!.root.querySelectorAll('.ui-page-header__up a')].map(link => [link.textContent?.trim(), link.getAttribute('href')])
  view = mount(PageHeader as Component, () => ({ title: 'Order', back: '/orders' }))
  await settle(1)
  expect(up()).toEqual([['Back', '/orders']])
  view.unmount()
  view = mount(PageHeader as Component, () => ({ title: 'Order', trail: [{ label: 'Customers', to: '/customers' }, { label: 'Lindqvist Boats', to: '/customers/1' }] }))
  await settle(1)
  expect(up()).toEqual([['Customers', '/customers'], ['Lindqvist Boats', '/customers/1']])
})

const pressed: string[] = []
const action = (label: string, more: Partial<PageAction> = {}): PageAction => ({ label, action: label.toLowerCase(), run: () => { pressed.push(label) }, ...more })
const actions = [action('Approve', { primary: true }), action('Edit'), action('Copy'), action('Print', { folded: true }), action('Delete', { danger: true })]
/** Every Button is 100 wide, the menu's too, and so is the title. */
async function wide(room: number, props: Record<string, unknown> = {}): Promise<HTMLElement> {
  Element.prototype.getBoundingClientRect = function () { return { width: 100, height: 40 } as DOMRect }
  Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get() { return room } })
  view = mount(PageHeader as Component, () => ({ title: 'Order', actions, ...props }))
  await settle()
  return view.root
}
const row = (root: HTMLElement, where = '.ui-page-header') => [...root.querySelectorAll(`${where} .ui-page-actions > :not([data-away])`)].map(place => place.querySelector('.ui-button')!.textContent?.trim() || '...')
async function menu(root: HTMLElement): Promise<string[]> {
  root.querySelector<HTMLButtonElement>('.ui-page-header [data-fit="more"] .ui-button')!.click()
  await settle()
  return [...document.querySelectorAll('.ui-page-header [role="menuitem"], .ui-page-header [role="separator"]')].map(item => item.textContent?.trim() || '-')
}

test('as many actions as have room beside the title, the rest in the menu, the dangerous one always', async () => {
  for (const [room, buttons, folded] of [
    [700, ['Edit', 'Copy', '...', 'Approve'], ['Print', '-', 'Delete']],
    [450, ['Edit', '...', 'Approve'], ['Copy', 'Print', '-', 'Delete']],
    [330, ['...', 'Approve'], ['Edit', 'Copy', 'Print', '-', 'Delete']],
  ] as const) {
    const root = await wide(room)
    expect(row(root), String(room)).toEqual([...buttons])
    expect(root.querySelector('.ui-page-header__actions')!.hasAttribute('data-below')).toBe(false)
    expect(await menu(root), String(room)).toEqual([...folded])
    view!.unmount()
  }
})

test('when not even the primary one fits beside the title, they take a row of their own, and that row is measured', async () => {
  const root = await wide(320, { subtitle: 'Waiting', actions: actions.slice(0, 3) })
  expect(root.querySelector('.ui-page-header__actions')!.hasAttribute('data-below')).toBe(false)
  view!.unmount()
  const narrow = await wide(210, { actions: actions.slice(0, 2) })
  expect(narrow.querySelector('.ui-page-header__actions')!.hasAttribute('data-below')).toBe(true)
  expect(row(narrow)).toEqual(['Edit', 'Approve'])
})

test('two answers to one question stay in sight together, in a row of their own where the title leaves room for one', async () => {
  const [approve, edit, ...others] = actions
  const both = [approve!, { ...edit!, label: 'Send back', also: true }, ...others]
  const root = await wide(330, { actions: both })
  expect([root.querySelector('.ui-page-header__actions')!.hasAttribute('data-below'), row(root)]).toEqual([true, ['Send back', '...', 'Approve']])
  view!.unmount()
  const roomy = await wide(450, { actions: both })
  expect(roomy.querySelector('.ui-page-header__actions')!.hasAttribute('data-below')).toBe(false)
})

test('they come back beside the title when there is room again', async () => {
  let room = 150
  const root = await wide(room, { actions: actions.slice(0, 1) })
  const actionsOf = root.querySelector('.ui-page-header__actions')!
  // In a row of its own the primary Button is as wide as the page.
  Element.prototype.getBoundingClientRect = function () { return { width: this.matches('[data-below] [data-fit="primary"]') ? room : 100, height: 40 } as DOMRect }
  Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => room })
  const turn = async (width: number) => { room = width; TestResizeObserver.last!.report(); await settle(); return actionsOf.hasAttribute('data-below') }
  expect(await turn(150)).toBe(true)
  expect(await turn(700)).toBe(false)
  expect(await turn(150)).toBe(true)
})

test('a fraction of a pixel too wide is below, because the row wraps there: the Button takes the whole row', async () => {
  const root = await wide(200, { actions: actions.slice(0, 1) })
  const below = () => root.querySelector('.ui-page-header__actions')!.hasAttribute('data-below')
  expect(below()).toBe(false)
  Element.prototype.getBoundingClientRect = function () { return { width: this.matches('[data-fit="primary"]') ? 100.3 : 100, height: 40 } as DOMRect }
  TestResizeObserver.last!.report()
  await settle()
  expect(below()).toBe(true)
})

test('in the margin the actions have a row under the title: one alone is no menu, whatever the page brings beside it', async () => {
  const slot = { actions: () => h('div', 'November 2026') }
  const only = { title: '1200 Bank', actions: [action('Export')] }
  Element.prototype.getBoundingClientRect = function () { return { width: 100, height: 40 } as DOMRect }
  Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => 240 })
  view = mount(defineComponent({ render: () => h(PageHeader as Component, only, slot) }))
  await settle()
  expect(row(view.root)).toEqual(['...'])
  view.root.querySelector<HTMLElement>('.ui-page-header__row')!.style.setProperty('--_margin-rows', '1')
  TestResizeObserver.last!.report()
  await settle()
  expect(row(view.root)).toEqual(['Export'])
})

test('in the margin an action stands under the title also when it is not the primary one: it does not jump when that changes', async () => {
  const props = reactive({ title: 'Orders', actions: [action('New order', { primary: true })] })
  Element.prototype.getBoundingClientRect = function () { return { width: 100, height: 40 } as DOMRect }
  Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => 280 })
  view = mount(defineComponent({ render: () => h(PageHeader as Component, props) }))
  const root = view.root
  const below = () => root.querySelector('.ui-page-header__actions')!.hasAttribute('data-below')
  root.querySelector<HTMLElement>('.ui-page-header__row')!.style.setProperty('--_margin-rows', '1')
  TestResizeObserver.last!.report()
  await settle()
  expect(below()).toBe(true)
  props.actions = [action('New order')]
  await settle()
  TestResizeObserver.last!.report()
  await settle()
  expect(below()).toBe(true)
})

test('an action runs from its Button and from the menu, and its name is in the page once', async () => {
  pressed.length = 0
  const root = await wide(330)
  expect([...root.querySelectorAll('.ui-page-header [data-action]')].map(each => each.getAttribute('data-action')).filter(name => name === 'approve')).toHaveLength(1)
  root.querySelector<HTMLButtonElement>('.ui-page-header [data-action="approve"]')!.click()
  await menu(root)
  root.querySelector<HTMLButtonElement>('.ui-page-header [role="menuitem"][data-action="edit"]')!.click()
  expect(pressed).toEqual(['Approve', 'Edit'])
})

test('the second half of a double click is not meant for the action that takes the place of the one that is done', async () => {
  pressed.length = 0
  const root = await wide(900, { actions: [action('Fetch'), action('Approve', { primary: true })] })
  const click = (name: string, detail: number): void => void root.querySelector(`.ui-page-header [data-action="${name}"]`)!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail }))
  click('approve', 1)
  click('fetch', 2)
  expect(pressed).toEqual(['Approve'])
  // A press of its own counts, and so does the second one on the same Button.
  click('fetch', 1)
  click('fetch', 2)
  expect(pressed).toEqual(['Approve', 'Fetch', 'Fetch'])
})

test('while the next step is somewhere else the primary one stands where it stood, and does not stand out', async () => {
  const names = (root: HTMLElement): (string | null)[] => [...root.querySelectorAll('.ui-page-header [data-action]')].map((each) => each.getAttribute('data-action'))
  const actions = (quiet: boolean) => [action('Ask for changes'), action('Approve', { primary: true, quiet })]
  const [loud, quiet] = [await wide(900, { actions: actions(false) }), await wide(900, { actions: actions(true) })]
  expect(names(quiet)).toEqual(names(loud))
  expect([loud, quiet].map((root) => root.querySelector('.ui-page-actions__primary button')!.getAttribute('data-variant'))).toEqual(['primary', 'secondary'])
})

test('in the menu an action keeps what it says about itself: why it cannot be done, its key', async () => {
  const root = await wide(330, { actions: [action('Approve', { primary: true }), action('Rename', { folded: true, keys: 'f2' }), action('Delete', { danger: true, disabled: true, hint: 'Kept until 2032' })] })
  expect(await menu(root)).toEqual(['RenameF2', '-', 'DeleteKept until 2032'])
})

test('what is dangerous is in the menu, whatever else it says of itself', async () => {
  const root = await wide(700, { actions: [action('Edit'), action('Delete', { primary: true, danger: true })] })
  expect(row(root)).toEqual(['Edit', '...'])
  expect(await menu(root)).toEqual(['Delete'])
})

test('in the bar the title keeps 12rem: the primary action gives way into the menu, and is there once', async () => {
  const scrollWidth = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollWidth')!
  Object.defineProperty(Element.prototype, 'scrollWidth', { configurable: true, get(this: Element) { return this.matches('.ui-page-bar__title') ? 300 : 0 } })
  try {
    for (const [room, tight] of [[600, false], [360, true]] as const) {
      Element.prototype.getBoundingClientRect = function () { return { width: 100, height: 40 } as DOMRect }
      Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get() { return room } })
      view = mount(defineComponent({ render: () => h(Page, null, { default: () => h(PageHeader as Component, { title: 'Order 2612-0148', back: '/orders', actions }) }) }))
      await settle()
      const bar = view.root.querySelector('.ui-page-bar')!
      expect([room, bar.querySelector('[data-fit="primary"]')!.hasAttribute('data-away')]).toEqual([room, tight])
      bar.querySelector<HTMLButtonElement>('[data-fit="more"] .ui-button')!.click()
      await settle()
      expect([...bar.querySelectorAll('[role="menuitem"]')].map(item => item.textContent?.trim())).toEqual([...tight ? ['Approve'] : [], 'Edit', 'Copy', 'Print', 'Delete'])
      expect(bar.querySelectorAll('[data-action="approve"]')).toHaveLength(1)
      view.unmount()
    }
  } finally { Object.defineProperty(Element.prototype, 'scrollWidth', scrollWidth) }
})

test('in the bar a menu never holds one entry alone: the only other action is a Button while the title keeps its 12rem', async () => {
  const scrollWidth = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollWidth')!
  Object.defineProperty(Element.prototype, 'scrollWidth', { configurable: true, get(this: Element) { return this.matches('.ui-page-bar__title') ? 300 : 0 } })
  const answers = [action('Approve', { primary: true }), action('Send back')]
  try {
    for (const [given, room, stands] of [[answers, 600, ['Send back', 'Approve']], [answers, 420, ['...']], [answers.slice(1), 600, ['Send back']], [answers.slice(1), 300, ['...']]] as const) {
      Element.prototype.getBoundingClientRect = function () { return { width: 100, height: 40 } as DOMRect }
      Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get() { return room } })
      view = mount(defineComponent({ render: () => h(Page, null, { default: () => h(PageHeader as Component, { title: 'Order 2612-0148', back: '/orders', actions: given }) }) }))
      await settle()
      expect([room, row(view.root, '.ui-page-bar')]).toEqual([room, [...stands]])
      view.unmount()
    }
  } finally { Object.defineProperty(Element.prototype, 'scrollWidth', scrollWidth) }
})

/** What the observer of the one element is told: whether it is in sight, and at which height it stands. */
function watchSights(what: string): (entries: Partial<IntersectionObserverEntry>[]) => void {
  type Told = (entries: Partial<IntersectionObserverEntry>[]) => void
  const seen = new Map<Element, Told>()
  ;(globalThis as Record<string, unknown>)['IntersectionObserver'] = class {
    readonly told: Told
    constructor(told: Told) { this.told = told }
    observe(element: Element) { seen.set(element, this.told) }
    disconnect() {}
  }
  return entries => { for (const [element, told] of seen) if (element.isConnected && element.matches(what)) told(entries) }
}

test('the bar with the title: on a page below another one, out of reach until the title has scrolled away', async () => {
  const see = watchSights('.ui-page-header__title')
  const show = async (props: Record<string, unknown>) => {
    view = mount(defineComponent({ render: () => h(Page, null, { default: () => h(PageHeader as Component, { title: 'Order 2612-0148', ...props }) }) }))
    await settle()
    return view.root.querySelector<HTMLElement>('.ui-page-bar')
  }
  expect(await show({})).toBeNull()
  view!.unmount()
  expect(await show({ back: '/orders', sticky: false })).toBeNull()
  view!.unmount()
  const bar = (await show({ back: '/orders', backLabel: 'Orders' }))!
  expect(bar.hasAttribute('inert')).toBe(true)
  // Below the screen is not past it.
  see([{ isIntersecting: false, boundingClientRect: { top: 900 } as DOMRect, rootBounds: { top: 56 } as DOMRect }])
  await settle(1)
  expect(bar.hasAttribute('data-shown')).toBe(false)
  see([{ isIntersecting: false, boundingClientRect: { top: 10 } as DOMRect, rootBounds: { top: 56 } as DOMRect }])
  await settle(1)
  expect([bar.hasAttribute('data-shown'), bar.hasAttribute('inert'), bar.querySelector('.ui-page-bar__title')?.textContent]).toEqual([true, false, 'Order 2612-0148'])
  const up = bar.querySelector<HTMLElement>('a')!
  expect(up.getAttribute('aria-label')).toBe('Orders')
  up.focus()
  see([{ isIntersecting: true, boundingClientRect: { top: 60 } as DOMRect, rootBounds: { top: 56 } as DOMRect }])
  await settle(1)
  expect(document.activeElement).toBe(view!.root.querySelector('.ui-page-header a'))
  // On one of its Buttons they go on at the same one of the header.
  view!.unmount()
  const other = (await show({ back: '/orders', actions }))!
  see([{ isIntersecting: false, boundingClientRect: { top: 10 } as DOMRect, rootBounds: { top: 56 } as DOMRect }])
  await settle(1)
  other.querySelector<HTMLElement>('[data-fit="primary"] .ui-button')!.focus()
  see([{ isIntersecting: true, boundingClientRect: { top: 60 } as DOMRect, rootBounds: { top: 56 } as DOMRect }])
  await settle(1)
  expect(document.activeElement).toBe(view!.root.querySelector('.ui-page-header [data-fit="primary"] .ui-button'))
})

test('the bar has the actions only once those of the header are out of sight: the main one is never there twice', async () => {
  const row = watchSights('.ui-page-header__actions')
  view = mount(defineComponent({ render: () => h(Page, null, { default: () => h(PageHeader as Component, { title: 'Order 2612-0148', back: '/orders', actions }) }) }))
  await settle()
  const off = () => view!.root.querySelector('.ui-page-bar__actions')!.hasAttribute('data-off')
  expect(off()).toBe(true)
  const rootBounds = { top: 56 } as DOMRect
  row([{ isIntersecting: true, intersectionRatio: 0.4, boundingClientRect: { top: 40 } as DOMRect, rootBounds }])
  await settle(1)
  expect(off()).toBe(false)
  // Back in sight: whoever was on the menu of the bar is on the one of the header.
  view.root.querySelector<HTMLElement>('.ui-page-bar [data-fit="more"] .ui-button')!.focus()
  row([{ isIntersecting: true, intersectionRatio: 1, boundingClientRect: { top: 60 } as DOMRect, rootBounds }])
  await settle(1)
  expect(off()).toBe(true)
  expect(document.activeElement === view.root.querySelector('.ui-page-header .ui-page-actions [data-fit="more"] .ui-button')).toBe(true)
})

test('an action that folds hands the keyboard to the menu, and gets it back with its place', async () => {
  const root = await wide(700, { back: '/orders', trail: [{ label: 'Customers', to: '/a' }, { label: 'Orders', to: '/b' }] })
  const copy = root.querySelector<HTMLElement>('.ui-page-actions [data-action="copy"]')!
  copy.focus()
  const turn = async (room: number) => {
    Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get() { return room } })
    TestResizeObserver.reportAll()
    await settle()
  }
  await turn(330)
  expect(document.activeElement === root.querySelector('.ui-page-actions [data-fit="more"] .ui-button')).toBe(true)
  await turn(700)
  expect(document.activeElement === copy).toBe(true)
})

test('a guard on the header guards its bar as well: the same press on the same action', async () => {
  const heard: string[] = []
  const title = watchSights('.ui-page-header__title')
  view = mount(defineComponent({ render: () => h(Page, null, { default: () => h(PageHeader as Component, { title: 'Order', back: '/orders', actions, onClickCapture: (event: Event) => { heard.push('click'); event.stopPropagation() } }) }) }))
  await settle()
  title([{ isIntersecting: false, boundingClientRect: { top: 10 } as DOMRect, rootBounds: { top: 56 } as DOMRect }])
  await settle(1)
  pressed.length = 0
  view.root.querySelector<HTMLElement>('.ui-page-bar [data-fit="primary"] .ui-button')!.click()
  view.root.querySelector<HTMLElement>('.ui-page-header [data-fit="primary"] .ui-button')!.click()
  expect([heard, pressed]).toEqual([['click', 'click'], []])
})

test('more entries behind an action, or a tick: a Button shows neither, so it is in the menu', async () => {
  const root = await wide(900, { actions: [action('Edit'), action('Move to', { items: [action('Hall 3')] }), action('Follow', { checked: true })] })
  expect(row(root)).toEqual(['Edit', '...'])
  expect((await menu(root))[0]).toBe('Move to')
  expect(root.querySelector('.ui-page-actions [role="menuitemcheckbox"]')?.textContent?.trim()).toBe('Follow')
  view!.unmount()
  // Also when it says of itself that the page is for it.
  const other = await wide(900, { actions: [action('Edit'), action('Export', { primary: true, items: [action('As a table')] })] })
  expect(row(other)).toEqual(['Edit', '...'])
})

test('outside a Page there is no bar', async () => {
  view = mount(PageHeader as Component, () => ({ title: 'Order', back: '/orders' }))
  await settle()
  expect(view.root.querySelector('.ui-page-bar')).toBeNull()
})

test('in the margin it knows how high it is, also when something is added, so that its end can come into sight', async () => {
  const made: TestResizeObserver[] = []
  const usual = globalThis.ResizeObserver
  globalThis.ResizeObserver = class extends TestResizeObserver { constructor(callback: () => void) { super(callback); made.push(this) } } as unknown as typeof ResizeObserver
  try {
    const state = reactive<{ facts: { label: string; value: string }[] }>({ facts: [] })
    view = mount(PageHeader as Component, () => ({ title: 'Order 2612-0148', facts: state.facts }))
    await settle()
    const head = view.root.querySelector<HTMLElement>('.ui-page-header')!
    const height = (px: number) => Object.defineProperty(head, 'scrollHeight', { value: px, configurable: true })
    const report = async () => { made.filter(each => each.observes(head.querySelector('.ui-page-header__row')!)).forEach(each => each.report()); await settle() }
    height(180)
    await report()
    expect(head.style.getPropertyValue('--_tall')).toBe('180px')
    state.facts = [{ label: 'Total', value: '1,240.00' }]
    await settle()
    expect(made.some(each => each.observes(head.querySelector('.ui-page-header__facts')!))).toBe(true)
    height(700)
    await report()
    expect(head.style.getPropertyValue('--_tall')).toBe('700px')
  } finally {
    globalThis.ResizeObserver = usual
  }
})
