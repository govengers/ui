// ConnectionBanner mounted: a short drop is not worth a word; then the true cause and what still
// works, once in full, then as a sign, and a word when it is over.
import { afterEach, beforeEach, expect, jest, test } from 'bun:test'
import { defineComponent, h, nextTick, reactive, type Component } from 'vue'
import type { LiveConnection, LiveStatus } from '@/api/runtime'
import { key, mount, type Mounted } from '../../../scripts/test/mount'
import { TestResizeObserver } from '../../../scripts/test/resize'
import { setClock } from '../../now'
import ConnectionBanner from './ConnectionBanner.vue'

let view: Mounted | undefined
let listeners: Set<(status: LiveStatus) => void>
let connection: { status: LiveStatus; onStatus: (listener: (status: LiveStatus) => void) => () => void }
beforeEach(() => {
  jest.useFakeTimers()
  listeners = new Set()
  connection = { status: 'open', onStatus(listener) { listeners.add(listener); return () => { listeners.delete(listener) } } }
  setClock(() => new Date(2026, 11, 28, 14, 32).getTime())
})
afterEach(() => {
  view?.unmount()
  window.dispatchEvent(new Event('online'))
  jest.useRealTimers()
  setClock()
})

/** The clock stands still here, so the frames a transition waits for (16 ms in setup.ts) are moved on by hand. */
async function drawn(): Promise<void> {
  for (let round = 0; round < 4; round++) { jest.advanceTimersByTime(16); await nextTick() }
}
/** One thing has gone and the next has come. */
async function swapped(): Promise<void> { for (let round = 0; round < 4; round++) await drawn() }
async function show(props: Record<string, unknown> = {}) {
  const given = reactive<Record<string, unknown>>({ ...props })
  view = mount(ConnectionBanner as Component, () => ({ connection: connection as unknown as LiveConnection, ...given }))
  await drawn()
  return given
}
async function become(status: LiveStatus): Promise<void> {
  connection.status = status
  for (const listener of listeners) listener(status)
  await drawn()
}
async function after(ms: number): Promise<void> { jest.advanceTimersByTime(ms); await drawn() }
// The time is held together by spaces that do not break.
const plain = (text: string | null | undefined): string | undefined => text?.replaceAll('\u00a0', ' ')
const said = () => plain(view!.root.querySelector('[role="status"], [role="alert"]')!.textContent)
const notice = () => view!.root.querySelector<HTMLElement>('.ui-connection__notice')
const button = () => view!.root.querySelector<HTMLButtonElement>('[data-action="reconnect"]')

test('open, idle and connecting for the first time say nothing', async () => {
  connection.status = 'connecting'
  await show()
  await after(5000)
  await become('open')
  await become('idle')
  await after(5000)
  expect([said(), notice()]).toEqual(['', null])
})

test('a first connection that does not come in ten seconds is said, too', async () => {
  connection.status = 'connecting'
  await show()
  await after(9000)
  expect(said()).toBe('')
  await after(3000)
  expect(said()).toBe('The server does not answer. Saving has to wait.')
  await become('open')
  expect(said()).toBe('Connected again')
})

test('reception that comes and goes is one outage: the wait does not begin anew with each cause', async () => {
  await show()
  await become('reconnecting')
  for (const event of ['offline', 'online', 'offline']) {
    await after(400)
    window.dispatchEvent(new Event(event))
    await drawn()
  }
  await after(400)
  expect(said()).toStartWith('Offline since 2:32 PM.')
})

test('a try without an answer has failed after ten seconds', async () => {
  await show({ reconnect: () => new Promise(() => undefined) })
  await become('reconnecting')
  await after(1600)
  button()!.click()
  await drawn()
  expect(button()!.getAttribute('aria-busy')).toBe('true')
  await after(10_100)
  expect([button()!.getAttribute('aria-busy'), plain(notice()?.querySelector('strong')?.textContent)]).toEqual([null, 'Still no answer since 2:32 PM'])
})

test('a short drop says nothing, neither while it lasts nor when it is over', async () => {
  await show()
  await become('reconnecting')
  await after(1200)
  expect(notice()).toBeNull()
  await become('open')
  await after(3000)
  expect([said(), notice()]).toEqual(['', null])
})

test('no answer from the server: since when, and what has to wait', async () => {
  await show()
  await become('connecting')
  await after(1600)
  expect(said()).toBe('No answer since 2:32 PM. Saving has to wait.')
  expect(button()).toBeNull()
})

test('no network is another cause than no answer, and it follows without a new wait', async () => {
  await show()
  await become('reconnecting')
  await after(1600)
  window.dispatchEvent(new Event('offline'))
  await drawn()
  expect(said()).toStartWith('Offline since 2:32 PM.')
  window.dispatchEvent(new Event('online'))
  await drawn()
  expect(said()).toStartWith('No answer since 2:32 PM.')
})

test('after a while a sign is left, and a press brings the sentence back', async () => {
  await show()
  await become('reconnecting')
  await after(1600)
  await after(8100)
  const sign = view!.root.querySelector<HTMLButtonElement>('button.ui-connection__notice')!
  expect([sign.textContent?.trim(), sign.getAttribute('aria-expanded')]).toEqual(['Reconnecting', 'false'])
  sign.click()
  await drawn()
  expect(plain(view!.root.querySelector('.ui-connection__text strong')?.textContent)).toBe('No answer since 2:32 PM')
})

test('when it is over it says so for a moment', async () => {
  await show()
  await become('reconnecting')
  await after(1600)
  await become('open')
  expect(said()).toBe('Connected again')
  await after(2600)
  expect(said()).toBe('')
})

test('an ended session and an old page ask for the person and stay', async () => {
  const given = await show({ reconnect: async () => undefined })
  await become('ended')
  await after(1600)
  await after(20_000)
  expect([view!.root.querySelector('[role="alert"]')?.textContent, button()?.textContent?.trim()]).toEqual(['You are signed out. Sign in to go on.', 'Sign in'])
  await become('open')
  given['outdated'] = true
  await drawn()
  await after(1600)
  expect([view!.root.querySelector('[role="alert"]')?.textContent, button()?.textContent?.trim()]).toEqual(['This page is out of date. Reload to go on.', 'Reload'])
})

test('a network that is back without a connection over it is not "Connected again"', async () => {
  connection.status = 'idle'
  await show()
  window.dispatchEvent(new Event('offline'))
  await drawn()
  await after(1600)
  expect(said()).toStartWith('Offline since 2:32 PM.')
  window.dispatchEvent(new Event('online'))
  await swapped()
  expect([said(), notice()?.textContent?.trim()]).toEqual(['Online again', 'Online again'])
  // Nor is one that was open all the time, and nothing was asked over it.
  await become('open')
  await after(3000)
  window.dispatchEvent(new Event('offline'))
  await drawn()
  await after(1600)
  window.dispatchEvent(new Event('online'))
  await swapped()
  expect(said()).toBe('Online again')
})

test('while somebody is signed in, an ended connection is one that is being replaced', async () => {
  const given = await show({ signedIn: true, reconnect: async () => undefined })
  await become('ended')
  await after(1600)
  expect([said()?.slice(0, 15), view!.root.querySelector('[role="alert"]')]).toEqual(['No answer since', null])
  given['signedIn'] = false
  await drawn()
  expect(said()).toBe('You are signed out. Sign in to go on.')
})

test('it stays as long as it is used, whatever the pointer does', async () => {
  await show({ reconnect: async () => undefined })
  await become('reconnecting')
  await after(1600)
  key(document.body, 'Tab')
  button()!.focus()
  notice()!.dispatchEvent(new Event('pointerenter'))
  notice()!.dispatchEvent(new Event('pointerleave'))
  await after(8100)
  expect(button()).not.toBeNull()
  button()!.blur()
  await after(8100)
  expect(notice()?.textContent?.trim()).toBe('Reconnecting')
})

test('a late answer to one try says nothing about the next cause', async () => {
  let refuse = (): void => undefined
  await show({ reconnect: () => new Promise((_, reject) => { refuse = () => reject(new Error('late')) }) })
  await become('reconnecting')
  await after(1600)
  button()!.click()
  await drawn()
  expect(button()!.getAttribute('aria-busy')).toBe('true')
  await become('ended')
  await swapped()
  expect([button()!.textContent?.trim(), button()!.getAttribute('aria-busy')]).toEqual(['Sign in', null])
  refuse()
  await swapped()
  expect(view!.root.querySelector('.ui-connection__failed')).toBeNull()
})

test('a try that fails is said in place of the title, beside the words of the application', async () => {
  await show({ force: 'offline', still: 'Counting goes on.', reconnect: async () => { throw new Error('no answer') } })
  expect(notice()?.querySelector('.ui-connection__text > span')?.textContent).toBe('Counting goes on.')
  button()!.click()
  await drawn()
  expect([...notice()!.querySelectorAll('.ui-connection__text > span')].map(part => part.textContent)).toEqual(['Counting goes on.'])
  expect(plain(notice()!.querySelector('strong')?.textContent)).toBe('Still offline since 2:32 PM')
  expect([...view!.root.querySelectorAll('[role="status"]')].map(part => plain(part.textContent))).toEqual(['Offline since 2:32 PM. Counting goes on.', 'Still offline since 2:32 PM.'])
})

test('closed while it tries: a try that fails brings the sentence back', async () => {
  let refuse = (): void => undefined
  await show({ reconnect: () => new Promise((_, reject) => { refuse = () => reject(new Error('no answer')) }) })
  await become('reconnecting')
  await after(1600)
  button()!.click()
  view!.root.querySelector<HTMLButtonElement>('.ui-connection__close')!.click()
  await swapped()
  expect(notice()?.textContent?.trim()).toBe('Reconnecting')
  refuse()
  await swapped()
  expect(plain(notice()?.querySelector('strong')?.textContent)).toBe('Still no answer since 2:32 PM')
})

test('each cause has a time of its own', async () => {
  let time = new Date(2026, 11, 28, 14, 32).getTime()
  setClock(() => time)
  await show()
  await become('reconnecting')
  await after(1600)
  time += 8 * 60_000
  setClock(() => time)
  window.dispatchEvent(new Event('offline'))
  await drawn()
  expect(said()).toStartWith('Offline since 2:40 PM.')
  time += 5 * 60_000
  setClock(() => time)
  window.dispatchEvent(new Event('online'))
  await drawn()
  expect(said()).toStartWith('No answer since 2:32 PM.')
})

test('a page that is out of date says so also while its connection is being replaced', async () => {
  await show({ signedIn: true, outdated: true })
  await become('ended')
  await after(1600)
  expect(said()).toBe('This page is out of date. Reload to go on.')
})

test('a loss of yesterday says the day: the time alone would be one of today', async () => {
  await show()
  await become('reconnecting')
  await after(1600)
  expect(said()).toStartWith('No answer since 2:32 PM.')
  setClock(() => new Date(2026, 11, 29, 8, 5).getTime())
  await after(60_000)
  expect(said()).toStartWith('No answer since Mon 2:32 PM.')
})

test('it can be closed whatever the cause: a sign is left, with the keyboard on it, and leads back', async () => {
  await show()
  await become('ended')
  await after(1600)
  const close = () => view!.root.querySelector<HTMLButtonElement>('.ui-connection__close')!
  expect(close().getAttribute('aria-label')).toBe('Close')
  close().focus()
  close().click()
  await swapped()
  const sign = view!.root.querySelector<HTMLButtonElement>('button.ui-connection__notice')!
  expect([sign.textContent?.trim(), document.activeElement === sign]).toEqual(['Signed out', true])
  sign.click()
  await swapped()
  expect(document.activeElement).toBe(notice())
  key(notice()!, 'Escape')
  await drawn()
  expect(view!.root.querySelector('button.ui-connection__notice')?.textContent?.trim()).toBe('Signed out')
  // Said once: closing it does not take the words from a screen reader.
  expect(said()).toBe('You are signed out. Sign in to go on.')
})

test('when it is over the keyboard goes back to where it was before', async () => {
  view = mount(defineComponent(() => () => h('div', { class: 'ui-app-shell' }, [h(ConnectionBanner as Component, { connection, reconnect: () => undefined }), h('main', { tabindex: -1 }, h('input', { id: 'count' }))])))
  await drawn()
  await become('reconnecting')
  await after(1600)
  const field = view.root.querySelector<HTMLElement>('#count')!
  field.focus()
  button()!.focus()
  await become('open')
  await swapped()
  expect(document.activeElement === field).toBe(true)
})

test('when it is over the keyboard that was in it goes on in the page', async () => {
  view = mount(defineComponent(() => () => h('div', { class: 'ui-app-shell' }, [h(ConnectionBanner as Component, { connection, reconnect: () => undefined }), h('main', { tabindex: -1 }, 'Orders')])))
  await drawn()
  await become('ended')
  await after(1600)
  button()!.focus()
  await become('open')
  await swapped()
  expect([said(), document.activeElement?.tagName]).toEqual(['Connected again', 'MAIN'])
})

test('under a banner that stays it hangs under the title and the main action of the page, and its sign on the edge of that banner', async () => {
  const title = h('header', [h('h1', 'Count of hall 3'), h('button', 'Count 3-22-A')])
  view = mount(defineComponent(() => () => h('div', { class: 'ui-app-shell' }, [h(ConnectionBanner as Component, { connection, style: '--ui-shell-banner: 60px' }), h('main', { tabindex: -1 }, [title])])))
  await drawn()
  const main = view.root.querySelector('main')!
  const heading = main.querySelector('h1')!
  heading.getClientRects = () => [{}] as unknown as DOMRectList
  const words = Range.prototype.getBoundingClientRect
  Range.prototype.getBoundingClientRect = () => ({ left: 16, right: 166, top: 24, bottom: 51 }) as DOMRect
  try {
    await become('reconnecting')
    await after(1600)
    const place = view.root.querySelector<HTMLElement>('.ui-connection__place')!
    /** The page says something new, and the notice has another look at it. */
    const look = async (): Promise<void> => {
      Object.defineProperty(notice()!, 'offsetHeight', { configurable: true, value: 62 })
      Object.defineProperty(notice()!, 'offsetWidth', { configurable: true, value: 332 })
      main.append('.')
      await swapped()
    }
    await look()
    expect([place.dataset['under'], place.dataset['spot'], place.style.getPropertyValue('--_down')]).toEqual(['true', 'below', '59px'])
    view.root.querySelector<HTMLButtonElement>('.ui-connection__close')!.click()
    await swapped()
    await look()
    expect([place.dataset['under'], place.dataset['spot']]).toEqual(['true', undefined])
  } finally {
    Range.prototype.getBoundingClientRect = words
  }
})

test('where the bar has no gap to read it in it begins as the sign, and is all there when the person opens it', async () => {
  view = mount(defineComponent(() => () => h('div', { class: 'ui-app-shell' }, [h('header', { class: 'ui-app-shell__top' }, h('a', { href: '#' }, 'Orders')), h(ConnectionBanner as Component, { connection }), h('main')])))
  const banner = view.root.querySelector<HTMLElement>('.ui-connection')!
  banner.style.top = '64px'
  const { getBoundingClientRect } = Element.prototype
  // The areas of the application go from one end to the other.
  Element.prototype.getBoundingClientRect = function (this: Element) { return (this === banner ? { left: 0, right: 800, width: 800 } : { left: 100, right: 790, width: 690 }) as DOMRect }
  try {
    await become('reconnecting')
    await after(1600)
    TestResizeObserver.reportAll()
    await swapped()
    expect([said(), notice()?.textContent?.trim()]).toEqual(['No answer since 2:32 PM. Saving has to wait.', 'Reconnecting'])
    notice()!.click()
    await swapped()
    TestResizeObserver.reportAll()
    await swapped()
    expect(plain(notice()?.querySelector('strong')?.textContent)).toBe('No answer since 2:32 PM')
  } finally {
    Element.prototype.getBoundingClientRect = getBoundingClientRect
  }
})

test('without a bar, and with no room between the title and the buttons, it begins as the sign, and hangs under them when the person opens it', async () => {
  view = mount(defineComponent(() => () => h('div', { class: 'ui-app-shell' }, [h(ConnectionBanner as Component, { connection }), h('main', [h('header', [h('h1', 'Refund clerk'), h('button', 'Pause')])])])))
  const [banner, title, pause] = ['.ui-connection', 'h1', 'button'].map((what) => view!.root.querySelector<HTMLElement>(what)!)
  title!.getClientRects = () => [{}] as unknown as DOMRectList
  const words = Range.prototype.getBoundingClientRect
  const { getBoundingClientRect } = Element.prototype
  const at = (left: number, right: number) => ({ left, right, width: right - left, top: 16, bottom: 48, height: 32 }) as DOMRect
  let begins = 600
  Range.prototype.getBoundingClientRect = () => at(16, 400)
  Element.prototype.getBoundingClientRect = function (this: Element) { return this === banner ? { ...at(0, 800), top: 0 } : this === pause ? at(begins, 780) : at(16, 780) }
  /** The page says something new, and the notice, with the size of its sentence, has another look at it. */
  const look = async (): Promise<void> => {
    for (const [side, value] of [['offsetWidth', 540], ['offsetHeight', 50]] as const) Object.defineProperty(notice()!, side, { configurable: true, value })
    view!.root.querySelector('main')!.append('.')
    await swapped()
  }
  const spot = () => view!.root.querySelector<HTMLElement>('.ui-connection__place')!.dataset['spot']
  try {
    begins = 700
    await become('reconnecting')
    await after(1600)
    await look()
    // 268 px between them are enough for two lines.
    expect([spot(), notice()?.querySelector('strong') === null]).toEqual(['gap', false])
    begins = 600
    await look()
    expect([said(), notice()?.textContent?.trim()]).toEqual(['No answer since 2:32 PM. Saving has to wait.', 'Reconnecting'])
    notice()!.click()
    await swapped()
    await look()
    expect([spot(), plain(notice()?.querySelector('strong')?.textContent)]).toEqual(['below', 'No answer since 2:32 PM'])
  } finally {
    Range.prototype.getBoundingClientRect = words
    Element.prototype.getBoundingClientRect = getBoundingClientRect
  }
})

test('the head of a pane, with its name and the way back, is never covered', async () => {
  const [css, panes] = await Promise.all([Bun.file(new URL('ConnectionBanner.vue', import.meta.url)).text(), Bun.file(new URL('../../Panes/Panes.css', import.meta.url)).text()])
  expect(css).toContain(':global(.ui-app-shell:has(.ui-panes) .ui-connection__place) { --_past: 0px; }')
  // The height of that head is Panes' own; here it is written once more.
  const height = /--ui-pane-head-h: (.+);/.exec(panes)![1]!
  expect(css).toContain(`+ ${height} - var(--ui-sticky-top, 0px))`)
})
