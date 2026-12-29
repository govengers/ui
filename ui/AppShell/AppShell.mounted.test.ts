// AppShell mounted: where areas, person and the application's list stand in each layout and size,
// the phone's tabs and what "More" holds, what a row of areas folds away, the keyboard's place when
// the size changes, the column that folds, and what the page is told about bars and banners. jsdom lays nothing out: widths
// are given here, how it looks is a browser check.
import { afterEach, expect, test } from 'bun:test'
import { defineComponent, h, onUpdated, reactive, type Component, type WritableComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter, type Router } from 'vue-router'
import { key, mount, settle, type Mounted } from '../../scripts/test/mount'
import { TestResizeObserver } from '../../scripts/test/resize'
import { messages } from '../messages'
import AppShell, { type NavEntry } from './AppShell.vue'

const phone = 390
const tablet = 900
const desktop = 1280
let width = desktop
const own = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth')!
const { getClientRects, getBoundingClientRect } = Element.prototype
const { innerWidth } = window

let view: Mounted | undefined
let router: Router
let locale: WritableComputedRef<string>
let state: { nav: NavEntry[]; props: Record<string, unknown>; slots: string[] }
afterEach(() => {
  view?.unmount()
  view = undefined
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', own)
  Object.assign(Element.prototype, { getClientRects, getBoundingClientRect })
  Object.assign(window, { innerWidth })
  document.documentElement.removeAttribute('style')
  localStorage.clear()
})

const areas = (n: number): NavEntry[] => Array.from({ length: n }, (_, index) => ({ label: `Area ${index + 1}`, icon: 'house', to: `/area-${index + 1}`, ...(index === 5 ? { count: 3 } : {}) }))
const projects: NavEntry = { label: 'Projects', items: [{ label: 'Pilot build', to: '/projects/pilot', count: 2 }, { label: 'Field trial', to: '/projects/trial' }] }
const account = { name: 'Jana Behrens', detail: 'Harlow Freight', menu: [{ label: 'Sign out' }] }

/** Mounts the shell as wide as `at`, on `path`. */
async function shell(nav: NavEntry[], { at = desktop, path = '/area-1', slots = [], ...props }: { at?: number; path?: string; slots?: string[] } & Record<string, unknown> = {}): Promise<HTMLElement> {
  width = at
  Object.assign(window, { innerWidth: at })
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get() { return width } })
  // What is on the page and not in a closed dialog has a box.
  Element.prototype.getClientRects = function (this: Element) { return { length: this.isConnected && !this.closest('dialog:not([open])') ? 1 : 0 } as DOMRectList }
  state = reactive({ nav, props, slots })
  const Host = defineComponent({
    setup() {
      router = useRouter()
      locale = useI18n().locale
      return () => h(AppShell as Component, { title: 'Harlow Freight', nav: state.nav, ...state.props }, Object.fromEntries(state.slots.map(name => [name, () => h('div', { class: `in-${name}` }, name)])))
    },
  })
  view = mount(Host)
  await router.push(path)
  await settle()
  return view.root
}
test('with `wide` the bar reaches the edges whatever the page is: the areas stay where they are', async () => {
  const root = await shell(areas(3), { layout: 'top', wide: true })
  expect(root.querySelector('.ui-app-shell')!.hasAttribute('data-wide-bar')).toBe(true)
  const css = await Bun.file(`${import.meta.dir}/AppShell.css`).text()
  const [, max] = /\[data-layout="top"\]:is\(\[data-wide-bar\][^{]*\{ padding-inline: ([^;]*);/.exec(css)!
  expect(max).not.toContain('--ui-page-max')
})
test('a page has a margin for its head only under a bar with the areas, on a wide screen, with nothing beside it', async () => {
  const root = await shell(areas(3), { layout: 'top' })
  const granted = () => root.querySelector('.ui-app-shell')!.hasAttribute('data-margin')
  expect(granted()).toBe(true)
  await resize(1100)
  expect(granted()).toBe(false)
  await resize(desktop)
  for (const slot of ['dock', 'navList']) {
    state.slots = [slot]
    await settle()
    expect([slot, granted()]).toEqual([slot, false])
  }
  state.slots = []
  state.props['layout'] = 'sidebar'
  await settle()
  expect(granted()).toBe(false)
})

/** Another width: the browser's notice after the layout. */
async function resize(at: number): Promise<void> {
  width = at
  TestResizeObserver.last!.report()
  await settle()
}
const shellOf = (root: HTMLElement) => root.querySelector<HTMLElement>('.ui-app-shell')!
const labels = (root: ParentNode) => [...root.querySelectorAll('.ui-nav-entry__label')].map(label => label.textContent)
const more = (root: HTMLElement) => root.querySelector<HTMLButtonElement>('.ui-shell-tabs button.ui-nav-entry')
const sheet = (root: HTMLElement) => root.querySelector<HTMLDialogElement>('dialog.ui-sheet')!
const current = (root: ParentNode) => [...root.querySelectorAll('[aria-current]')].map(entry => `${entry.querySelector('.ui-nav-entry__label')!.textContent} ${entry.getAttribute('aria-current')}`)

test('its own width decides the form: a list, names under icons, tabs', async () => {
  const root = await shell(areas(4))
  const form = () => [shellOf(root).dataset['size'], root.querySelector<HTMLElement>('.ui-app-shell__nav .ui-nav-entry')?.dataset['shape'], !!root.querySelector('.ui-app-shell__side'), !!root.querySelector('.ui-app-shell__tabs')]
  expect(form()).toEqual(['wide', 'row', true, false])
  await resize(tablet)
  expect(form()).toEqual(['rail', 'stack', true, false])
  await resize(phone)
  expect(form()).toEqual(['phone', 'stack', false, true])
})

test('the names stay on the rail, no tooltip has to say them', async () => {
  const root = await shell(areas(3), { at: tablet })
  expect(labels(root.querySelector('nav')!)).toEqual(['Area 1', 'Area 2', 'Area 3'])
})

test('a record keeps its area in the column, in the bar and in the tabs', async () => {
  for (const [at, layout] of [[desktop, 'sidebar'], [desktop, 'top'], [tablet, 'bar'], [phone, 'bar']] as const) {
    const root = await shell(areas(4), { at, layout, path: '/area-2/cus-069' })
    expect(current(root), `${layout} at ${at}`).toEqual(['Area 2 true'])
    view!.unmount()
  }
})

test('the person stands at the foot of the column, in a bar and on phones in the top bar', async () => {
  const place = (root: HTMLElement) => {
    const button = root.querySelector('.ui-shell-account')!
    return [button.closest('.ui-app-shell__foot') ? 'foot' : button.closest('.ui-app-shell__actions') ? 'bar' : '?', button.hasAttribute('data-compact') ? 'picture' : 'name']
  }
  for (const [at, layout, expected] of [[desktop, 'sidebar', ['foot', 'name']], [desktop, 'bar', ['foot', 'name']], [desktop, 'tiles', ['foot', 'picture']], [tablet, 'sidebar', ['foot', 'picture']], [desktop, 'top', ['bar', 'picture']], [phone, 'sidebar', ['bar', 'picture']]] as const) {
    const root = await shell(areas(3), { at, layout, account })
    expect(place(root), `${layout} at ${at}`).toEqual([...expected])
    expect(root.querySelectorAll('.ui-shell-account').length).toBe(1)
    expect(root.querySelector('.ui-shell-account')!.getAttribute('aria-label')).toBe('Account, Jana Behrens, Harlow Freight')
    view!.unmount()
  }
})

test('five areas are five tabs; a sixth, a group, a list or a footer makes four and More', async () => {
  for (const [nav, slots, expected] of [
    [areas(5), [], ['Area 1', 'Area 2', 'Area 3', 'Area 4', 'Area 5']],
    [areas(6), [], ['Area 1', 'Area 2', 'Area 3', 'Area 4', 'More']],
    [[...areas(3), projects], [], ['Area 1', 'Area 2', 'Area 3', 'More']],
    [areas(3), ['navList'], ['Area 1', 'Area 2', 'Area 3', 'More']],
    [areas(5), ['navFooter'], ['Area 1', 'Area 2', 'Area 3', 'Area 4', 'More']],
  ] as const) {
    const root = await shell([...nav], { at: phone, slots: [...slots] })
    expect(labels(root.querySelector('.ui-shell-tabs')!)).toEqual([...expected])
    view!.unmount()
  }
})

test('one area alone is no choice and has no tabs; with a list beside it there is More', async () => {
  const root = await shell(areas(1), { at: phone })
  expect(root.querySelector('.ui-app-shell__tabs')).toBeNull()
  view!.unmount()
  expect(labels((await shell(areas(1), { at: phone, slots: ['navList'] })).querySelector('.ui-shell-tabs')!)).toEqual(['Area 1', 'More'])
})

test('More holds the rest, the group, the list and the footer, says what waits there, and a link closes it', async () => {
  const root = await shell([...areas(6), projects], { at: phone, slots: ['navList', 'navFooter'] })
  expect(more(root)!.querySelector('.ui-nav-entry__count')?.textContent).toBe('5')
  more(root)!.click()
  await settle()
  expect([sheet(root).hasAttribute('open'), more(root)!.getAttribute('aria-expanded')]).toEqual([true, 'true'])
  expect(labels(sheet(root))).toEqual(['Area 5', 'Area 6', 'Pilot build', 'Field trial'])
  expect([sheet(root).querySelectorAll('.in-navList').length, root.querySelectorAll('.in-navFooter').length]).toEqual([1, 1])
  sheet(root).querySelector<HTMLAnchorElement>('a[href="/projects/pilot"]')!.click()
  await settle()
  expect(router.currentRoute.value.path).toBe('/projects/pilot')
  expect(sheet(root).hasAttribute('open')).toBe(false)
  expect(current(root.querySelector('.ui-shell-tabs')!)).toEqual(['More true'])
})

test('a new tab from More leaves it open: the person stays where they are', async () => {
  const root = await shell(areas(7), { at: phone })
  more(root)!.click()
  await settle()
  const link = sheet(root).querySelector<HTMLAnchorElement>('a[href="/area-6"]')!
  link.addEventListener('click', event => event.preventDefault())
  link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true }))
  await settle()
  expect(sheet(root).hasAttribute('open')).toBe(true)
})

test('what is new or late in an area is said by its tab, and by More for those behind it', async () => {
  const nav = [...areas(4), { label: 'Trucks', icon: 'truck', to: '/trucks', unread: true, mark: { icon: 'triangle-exclamation-point', label: 'One is late', tone: 'warning' } }, { label: 'Reports', icon: 'folder', to: '/reports' }] satisfies NavEntry[]
  const root = await shell(nav, { at: phone })
  expect([...more(root)!.querySelectorAll('.ui-visually-hidden')].map(each => each.textContent)).toEqual(['Unread', 'One is late'])
})

test('More says that something is new in the list of the application, which it holds', async () => {
  const root = await shell(areas(3), { at: phone, slots: ['navList'], listUnread: true })
  expect(more(root)!.dataset['unread']).toBe('true')
})

test('with enlarged letters there are fewer tabs, none of them cut', async () => {
  document.documentElement.style.fontSize = '32px'
  expect(labels((await shell(areas(5), { at: phone })).querySelector('.ui-shell-tabs')!)).toEqual(['Area 1', 'Area 2', 'More'])
})

test('a page that is no area belongs to the list in More; without a list no tab is current', async () => {
  for (const [slots, expected] of [[['navList'], ['More true']], [[], []]] as const) {
    const root = await shell(areas(3), { at: phone, path: '/talks/7', slots: [...slots] })
    expect(current(root.querySelector('.ui-shell-tabs')!)).toEqual([...expected])
    view!.unmount()
  }
})

test('on a phone an open dock is all there is beside the top bar and the banners that stay, for the keyboard too; closed, it gives it back', async () => {
  const root = await shell(areas(3), { at: phone })
  const out = () => ['.ui-app-shell__main', '.ui-app-shell__tabs', '.ui-app-shell__top'].map(part => root.querySelector(part)!.hasAttribute('inert'))
  const opener = root.querySelector<HTMLElement>('.ui-shell-tabs a')!
  opener.focus()
  state.slots = ['dock']
  await settle()
  expect(out()).toEqual([true, true, false])
  expect(root.querySelector('.ui-app-shell__dock')!.contains(document.activeElement)).toBe(true)
  state.props['dockCollapsed'] = true
  await settle()
  expect(out()).toEqual([false, false, false])
  state.props['dockCollapsed'] = false
  state.slots = []
  await settle()
  expect([out(), document.activeElement === opener]).toEqual([[false, false, false], true])
})

test('beside the page a dock leaves the page alone', async () => {
  const root = await shell(areas(3), { slots: ['dock'] })
  expect(root.querySelector('[inert], [data-covered]')).toBeNull()
})

test('what is said of the connection is not out of reach under a dock that covers the page', async () => {
  const root = await shell(areas(3), { at: phone, slots: ['banners', 'dock'] })
  const banner = root.querySelector('.in-banners')!
  expect([banner.closest('[inert]'), banner.closest('[data-covered]') !== null]).toEqual([null, true])
  const css = await Bun.file(`${import.meta.dir}/AppShell.css`).text()
  const rules = [...css.matchAll(/\[data-covered\] \.ui-app-shell__banners > :deep\((.*)\) \{ (.*); \}/g)].map(([, whom, what]) => [whom, what])
  expect(rules).toEqual([['[data-sticks]', 'z-index: calc(var(--ui-z-drawer) + 1)'], [':not([data-stays], [data-sticks])', 'visibility: hidden']])
})

test('a tap on the page one is on closes More too', async () => {
  const root = await shell(areas(6), { at: phone, path: '/area-6' })
  more(root)!.click()
  await settle()
  sheet(root).querySelector<HTMLAnchorElement>('a[href="/area-6"]')!.click()
  await settle()
  expect(sheet(root).hasAttribute('open')).toBe(false)
})

test('tabs={false} takes the tabs away and tells the page', async () => {
  const root = await shell(areas(3), { at: phone })
  expect(root.querySelector('.ui-app-shell__tabs')).not.toBeNull()
  state.props['tabs'] = false
  await settle()
  expect(root.querySelector('.ui-app-shell__tabs:not(.ui-app-shell-tabs-leave-active)')).toBeNull()
})

test('top: areas that have no room stand behind More, which is current for them', async () => {
  Element.prototype.getBoundingClientRect = function (this: Element) { return { width: 100, height: 40, left: 0, top: 0, right: 100, bottom: 40 } as DOMRect }
  const clientWidth = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
  Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get() { return 450 } })
  try {
    const root = await shell(areas(8), { layout: 'top', path: '/area-7' })
    const row = root.querySelector('.ui-shell-areas')!
    expect([...row.children].map(area => area.hasAttribute('data-away'))).toEqual([false, false, false, true, true, true, true, true, false])
    const panel = row.querySelector(':scope > [data-fit="more"]')!
    expect(labels(panel.querySelector('[popover]')!)).toEqual(['Area 4', 'Area 5', 'Area 6', 'Area 7', 'Area 8'])
    expect(current(row).slice(0, 1)).toEqual(['More true'])
  } finally {
    Object.defineProperty(Element.prototype, 'clientWidth', clientWidth)
  }
})

test('top: an area that goes behind More hands the keyboard to More, not to a link in its closed panel, and gets it back', async () => {
  let room = 2000
  Element.prototype.getBoundingClientRect = function (this: Element) { return { width: 100, height: 40, left: 0, top: 0, right: 100, bottom: 40 } as DOMRect }
  const clientWidth = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
  Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get() { return room } })
  try {
    const root = await shell(areas(8), { layout: 'top' })
    const area = root.querySelector<HTMLElement>('.ui-shell-areas > li > a[href="/area-6"]')!
    area.focus()
    room = 450
    TestResizeObserver.reportAll()
    await settle()
    expect(document.activeElement === root.querySelector('.ui-shell-areas > [data-fit="more"] .ui-nav-entry')).toBe(true)
    expect(document.activeElement!.closest('[popover]')).toBeNull()
    room = 2000
    TestResizeObserver.reportAll()
    await settle()
    expect(document.activeElement === area).toBe(true)
  } finally {
    Object.defineProperty(Element.prototype, 'clientWidth', clientWidth)
  }
})

test('on a tablet the dock stands beside the page, which keeps a phone of room; as a strip it lies over it', async () => {
  const over = (root: HTMLElement) => root.querySelector('.ui-app-shell')!.hasAttribute('data-dock-over')
  const root = await shell(areas(3), { at: tablet, slots: ['dock'] })
  expect(over(root)).toBe(false)
  state.props['dockCollapsed'] = true
  await settle()
  expect(over(root)).toBe(true)
  view!.unmount()
  // Folded by hand on a wide screen it stands beside the page all the same: there is no strip.
  localStorage.setItem('ui.nav.column', 'yes')
  const folded = await shell(areas(3), { at: desktop, slots: ['dock'] })
  state.props['dockCollapsed'] = true
  await settle()
  expect([folded.querySelector('.ui-app-shell')!.getAttribute('data-size'), over(folded)]).toEqual(['rail', false])
  localStorage.removeItem('ui.nav.column')
  view!.unmount()
  // A list in a column of its own gives it up meanwhile, and keeps what was folded in it.
  for (const layout of ['bar', 'tiles', 'top']) {
    const wide = await shell(areas(3), { at: tablet, layout, slots: ['navList'] })
    const list = wide.querySelector('.in-navList')!
    expect([layout, list.closest('[hidden]')]).toEqual([layout, null])
    state.slots = ['navList', 'dock']
    await settle()
    expect([over(wide), wide.querySelector('.in-navList') === list, !!list.closest('[hidden]')]).toEqual([false, true, true])
    view!.unmount()
  }
})

test("the application's list stands in the column, and beside a bar in one of its own", async () => {
  let root = await shell(areas(3), { layout: 'sidebar', slots: ['navList'] })
  expect(root.querySelector('.ui-app-shell__side .in-navList')).not.toBeNull()
  expect(root.querySelector('.ui-app-shell__side .ui-app-shell__nav')).not.toBeNull()
  view!.unmount()
  root = await shell(areas(3), { layout: 'top', slots: ['navList'] })
  expect(root.querySelector('.ui-app-shell__side .in-navList')).not.toBeNull()
  expect(root.querySelector('.ui-app-shell__side .ui-app-shell__nav')).toBeNull()
  view!.unmount()
  expect((await shell(areas(3), { layout: 'top' })).querySelector('.ui-app-shell__side')).toBeNull()
})

test('the keyboard keeps its place when the size changes: the same entry, else the one of this page', async () => {
  const root = await shell(areas(6), { path: '/area-2' })
  root.querySelector<HTMLElement>('a[href="/area-3"]')!.focus()
  await resize(tablet)
  expect(document.activeElement).toBe(root.querySelector('a[href="/area-3"]'))
  root.querySelector<HTMLElement>('a[href="/area-6"]')!.focus()
  await resize(phone)
  expect(document.activeElement).toBe(root.querySelector('.ui-shell-tabs a[href="/area-2"]'))
  const outside = document.createElement('button')
  document.body.append(outside)
  outside.focus()
  await resize(desktop)
  expect(document.activeElement).toBe(outside)
})

test('a banner that stays is measured for the page, and only a shell that is the page tells <html>', async () => {
  const banners = () => h('div', { 'data-stays': '' }, 'Acting as Bo Li')
  const height = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')!
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get() { return 40 } })
  try {
    view = mount(AppShell as Component, () => ({ title: 'Harlow Freight' }), { banners })
    await settle()
    expect(document.documentElement.style.getPropertyValue('--ui-shell-banner')).toBe('40px')
    expect(shellOf(view.root).dataset['whole']).toBe('true')
    view.unmount()
    expect(document.documentElement.style.getPropertyValue('--ui-shell-banner')).toBe('')
    const Framed = defineComponent({ render: () => h('div', { style: 'overflow: auto' }, h(AppShell as Component, { title: 'Harlow Freight' }, { banners })) })
    view = mount(Framed)
    await settle()
    expect(shellOf(view.root).dataset['whole']).toBeUndefined()
    expect(document.documentElement.style.getPropertyValue('--ui-shell-banner')).toBe('')
  } finally {
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', height)
  }
})

test('the line at the foot is measured apart from the banner that stays, follows its words, and is told to <html>', async () => {
  const height = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')!
  let line = 0
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get(this: HTMLElement) { return this.hasAttribute('data-foot') ? line : this.hasAttribute('data-stays') ? 40 : 0 } })
  const told = () => ['--ui-shell-banner', '--ui-shell-foot'].map((name) => document.documentElement.style.getPropertyValue(name))
  try {
    view = mount(AppShell as Component, () => ({ title: 'Harlow Freight' }), { banners: () => [h('div', { 'data-foot': '' }), h('div', { 'data-stays': '' }, 'Acting as Bo Li')] })
    await settle()
    expect(told()).toEqual(['40px', '0px'])
    // It has something to say, then more than one line of it.
    for (const height of [32, 47, 0]) {
      line = height
      TestResizeObserver.reportAll()
      await settle()
      expect([told(), shellOf(view.root).style.getPropertyValue('--ui-shell-foot')]).toEqual([['40px', `${height}px`], `${height}px`])
    }
    view.unmount()
    expect(told()).toEqual(['', ''])
  } finally {
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', height)
  }
})

test('the first banner that comes later is measured too', async () => {
  const height = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')!
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get() { return 40 } })
  const now = reactive({ acting: false })
  try {
    view = mount(defineComponent({ render: () => h(AppShell as Component, { title: 'Harlow Freight' }, now.acting ? { banners: () => h('div', { 'data-stays': '' }, 'Acting as Bo Li') } : {}) }))
    await settle()
    expect(document.documentElement.style.getPropertyValue('--ui-shell-banner')).toBe('')
    now.acting = true
    await settle()
    expect(document.documentElement.style.getPropertyValue('--ui-shell-banner')).toBe('40px')
    now.acting = false
    await settle()
    expect(document.documentElement.style.getPropertyValue('--ui-shell-banner')).toBe('0px')
  } finally {
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', height)
  }
})

test('bare has no navigation at any width and no layout, but the person stays', async () => {
  for (const at of [desktop, phone]) {
    const root = await shell(areas(3), { at, bare: true, layout: 'top', account })
    expect([root.querySelector('nav'), shellOf(root).dataset['layout'] ?? null]).toEqual([null, null])
    expect(root.querySelector('.ui-shell-account')).not.toBeNull()
    view!.unmount()
  }
})

test('on paper the page stands alone, without the areas and the bars', async () => {
  const css = await Bun.file(`${import.meta.dir}/AppShell.css`).text()
  const hidden = /@media print \{[^}]*\}\s*([^{]*) \{ display: none/.exec(css)![1]!
  const root = await shell(areas(3), { at: phone, account })
  expect([...shellOf(root).children].filter((part) => !part.matches(hidden)).map(({ className }) => className)).toEqual(['ui-app-shell__body'])
})

test('on a phone the bar with the title of the page lies over the top bar, whose place it takes', async () => {
  // No layout and no layers in jsdom: the two numbers are read where they are written.
  const [shell, header] = await Promise.all(['AppShell.css', '../PageHeader/PageHeader.vue'].map((file) => Bun.file(`${import.meta.dir}/${file}`).text()))
  const layer = (css: string, before: RegExp): number => Number(new RegExp(`${before.source}[^}]*?calc\\(var\\(--ui-z-sticky\\) \\+ (\\d)\\)`).exec(css)![1])
  expect(layer(shell!, /\[data-size="phone"\]:not\(\[data-bare\]\) \{[^}]*--ui-pagebar-z:/)).toBeGreaterThan(layer(shell!, /\n\.ui-app-shell__top \{[^}]*z-index:/))
  expect(header).toContain('z-index: var(--ui-pagebar-z,')
})

const knob = (root: HTMLElement) => root.querySelector<HTMLButtonElement>('.ui-app-shell__fold')
test('the person folds the column by its knob or by Ctrl B; it stays so, and the list of its own makes room', async () => {
  let root = await shell(areas(3), { slots: ['navList', 'dock'], remember: 'orders' })
  expect(knob(root)!.getAttribute('aria-label')).toBe(messages.en.ui.navFold)
  knob(root)!.click()
  await settle()
  const form = () => [shellOf(root).dataset['size'], shellOf(root).hasAttribute('data-dock-over'), !root.querySelector('.in-navList')!.closest('[hidden]')]
  // As narrow as on a tablet, but the dock keeps its place beside the page: there is room for it.
  expect(form()).toEqual(['rail', false, false])
  expect(knob(root)!.getAttribute('aria-label')).toBe(messages.en.ui.navUnfold)
  view!.unmount()
  root = await shell(areas(3), { slots: ['navList', 'dock'], remember: 'orders' })
  expect(form()).toEqual(['rail', false, false])
  key(document.body, 'b', { ctrlKey: true })
  await settle()
  expect(form()).toEqual(['wide', false, true])
  expect(localStorage.getItem('orders.column')).toBe('no')
  view!.unmount()
  // Another application on the same address has a wish of its own.
  localStorage.setItem('orders.column', 'yes')
  root = await shell(areas(3), { remember: 'stock' })
  expect(shellOf(root).dataset['size']).toBe('wide')
})

test('the page goes with its edge, also where a minifier has written the time in seconds, and before a table on it measures its rows', async () => {
  const { style } = document.documentElement
  for (const [name, value] of [['--ui-motion', '1'], ['--ui-duration', '.2s'], ['--ui-ease', 'linear']]) style.setProperty(name!, value!)
  const seen: unknown[] = []
  let drawn = 0
  // As wide as a desktop, then with a page that has something on it.
  await shell(areas(3))
  view!.unmount()
  const Rows = defineComponent({ props: ['drawn'], setup: (props) => (onUpdated(() => seen.push('rows')), () => h('p', String(props.drawn))) })
  view = mount(defineComponent(() => () => h(AppShell as Component, { title: 'Harlow Freight', nav: areas(3) }, { default: () => h('div', { class: 'page' }, h(Rows, { drawn: ++drawn })) })))
  await settle()
  const page = view.root.querySelector<HTMLElement>('.page')!
  page.getBoundingClientRect = () => ({ left: view!.root.querySelector('[data-size="rail"]') ? 80 : 240, top: 0 }) as DOMRect
  page.animate = ((frames: Keyframe[], tempo: unknown) => seen.push(frames[0]!['translate'], tempo)) as never
  knob(view.root)!.click()
  await settle()
  expect(seen).toEqual(['160px 0px', { duration: 200, easing: 'linear' }, 'rows'])
  style.setProperty('--ui-motion', '0')
  knob(view.root)!.click()
  await settle()
  expect(seen.slice(3)).toEqual(['rows'])
})
test('only a column with names can be folded: not a bar, large icons, a tablet or a page without areas', async () => {
  localStorage.setItem('ui.nav.column', 'yes')
  for (const [props, form] of [[{ layout: 'top' }, 'wide'], [{ layout: 'tiles' }, 'wide'], [{ bare: true }, 'wide'], [{ at: tablet }, 'rail'], [{ at: phone }, 'phone']] as const) {
    const root = await shell(areas(3), { ...props })
    expect([knob(root), shellOf(root).dataset['size']], JSON.stringify(props)).toEqual([null, form])
    view!.unmount()
  }
})

test('the skip link goes to the page and leaves the address and the history alone', async () => {
  const root = await shell(areas(3), { path: '/area-2?view=late' })
  const link = root.querySelector<HTMLAnchorElement>('.ui-app-shell__skip')!
  const press = new MouseEvent('click', { bubbles: true, cancelable: true })
  link.dispatchEvent(press)
  expect(press.defaultPrevented).toBe(true)
  expect(document.activeElement?.id).toBe('ui-main')
  expect(router.currentRoute.value.fullPath).toBe('/area-2?view=late')
})

test('the focus in a bar that sticks leaves the page where it is; in the page it may scroll', async () => {
  const Framed = defineComponent({ render: () => h('div', { class: 'box', style: 'overflow: auto' }, h(AppShell as Component, { title: 'Harlow Freight', account }, () => h('button', { class: 'in-page' }, 'Open'))) })
  view = mount(Framed)
  await settle()
  const box = view.root.querySelector<HTMLElement>('.box')!
  let top = 0
  Object.defineProperty(box, 'scrollTop', { configurable: true, get: () => top, set: (to: number) => { top = to } })
  box.scrollTo = ((to: ScrollToOptions) => { top = to.top! }) as typeof box.scrollTo
  top = 240
  box.dispatchEvent(new Event('scroll'))
  // What a browser does before it says that the focus moved.
  top = 0
  view.root.querySelector<HTMLElement>('.ui-shell-account')!.focus()
  expect(top).toBe(240)
  top = 90
  const inPage = view.root.querySelector<HTMLElement>('.in-page')!
  inPage.focus()
  expect(top).toBe(90)
  // Scrolled just now, and the page has not said so yet: a press or a key begins where the page is.
  for (const [begins, at] of [['pointerdown', 828], ['keydown', 500]] as const) {
    top = at
    inPage.dispatchEvent(new Event(begins, { bubbles: true }))
    top = 0
    view.root.querySelector<HTMLElement>('.ui-shell-account')!.focus()
    expect([begins, top]).toEqual([begins, at])
    inPage.focus()
  }
})

test('a tap on the tab of this page goes back to its top; on the tab of a record it opens the area', async () => {
  const went: ScrollToOptions[] = []
  const root = await shell(areas(3), { at: phone, path: '/area-2' })
  const box = (document.scrollingElement ?? document.documentElement) as HTMLElement
  Object.defineProperty(document, 'scrollingElement', { configurable: true, get: () => box })
  box.scrollTo = ((to: ScrollToOptions) => { went.push(to) }) as typeof box.scrollTo
  const tap = async () => { root.querySelector<HTMLAnchorElement>('.ui-shell-tabs a[href="/area-2"]')!.click(); await settle() }
  await tap()
  expect(went.map(to => to.top)).toEqual([0])
  await router.push('/area-2/cus-069')
  await settle()
  await tap()
  expect([went.length, router.currentRoute.value.path]).toEqual([1, '/area-2'])
  Reflect.deleteProperty(document, 'scrollingElement')
})

test('the skip link, the navigation, More and the person are named in the current language', async () => {
  const root = await shell(areas(7), { at: phone, account })
  locale.value = 'de'
  await settle()
  expect(root.querySelector('.ui-app-shell__skip')?.textContent).toBe(messages.de.ui.skipToContent)
  expect(root.querySelector('nav')?.getAttribute('aria-label')).toBe(messages.de.ui.mainNav)
  expect(more(root)!.textContent).toContain(messages.de.ui.more)
  expect(root.querySelector('.ui-shell-account')?.getAttribute('aria-label')).toStartWith(messages.de.ui.account)
})
