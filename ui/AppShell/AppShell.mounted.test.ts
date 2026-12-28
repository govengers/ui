// AppShell mounted: where areas, person and the application's list stand in each layout and size,
// the phone's tabs and what "More" holds, what a row of areas folds away, the keyboard's place when
// the size changes, and what the page is told about bars and banners. jsdom lays nothing out: widths
// are given here, how it looks is a browser check.
import { afterEach, expect, test } from 'bun:test'
import { defineComponent, h, reactive, type Component, type WritableComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter, type Router } from 'vue-router'
import { mount, settle, type Mounted } from '../../scripts/test/mount'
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
    expect(root.querySelector('.ui-shell-account')!.getAttribute('aria-label')).toBe('Account, Jana Behrens')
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

test('bare has no navigation at any width and no layout, but the person stays', async () => {
  for (const at of [desktop, phone]) {
    const root = await shell(areas(3), { at, bare: true, layout: 'top', account })
    expect([root.querySelector('nav'), shellOf(root).dataset['layout'] ?? null]).toEqual([null, null])
    expect(root.querySelector('.ui-shell-account')).not.toBeNull()
    view!.unmount()
  }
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
