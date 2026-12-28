// ConnectionBanner mounted: a short drop is not worth a word; then the true cause and what still
// works, once in full, then as a sign, and a word when it is over.
import { afterEach, beforeEach, expect, jest, test } from 'bun:test'
import { nextTick, reactive, type Component } from 'vue'
import type { LiveConnection, LiveStatus } from '@/api/runtime'
import { mount, type Mounted } from '../../../scripts/test/mount'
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
const said = () => view!.root.querySelector('[role="status"], [role="alert"]')!.textContent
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

test('a short drop says nothing, neither while it lasts nor when it is over', async () => {
  await show()
  await become('reconnecting')
  await after(1200)
  expect(notice()).toBeNull()
  await become('open')
  await after(3000)
  expect([said(), notice()]).toEqual(['', null])
})

test('no answer from the server: what one sees, what still works, and that it is tried again', async () => {
  await show()
  await become('connecting')
  await after(1600)
  expect(said()).toBe('The server does not answer. You see what was there at 2:32 PM. You can read on, saving works again once it is back. We keep trying.')
  expect(button()).toBeNull()
})

test('no network is another cause than no answer, and it follows without a new wait', async () => {
  await show()
  await become('reconnecting')
  await after(1600)
  window.dispatchEvent(new Event('offline'))
  await drawn()
  expect(said()).toStartWith('You are offline. You see what was there at 2:32 PM.')
  window.dispatchEvent(new Event('online'))
  await drawn()
  expect(said()).toStartWith('The server does not answer.')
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
  expect(view!.root.querySelector('.ui-connection__text strong')?.textContent).toBe('The server does not answer')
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
  expect([view!.root.querySelector('[role="alert"]')?.textContent, button()?.textContent?.trim()]).toEqual(['Your session has ended. Sign in again to go on.', 'Sign in'])
  await become('open')
  given['outdated'] = true
  await drawn()
  await after(1600)
  expect([view!.root.querySelector('[role="alert"]')?.textContent, button()?.textContent?.trim()]).toEqual(['This page is out of date. The server has moved on. Reload to go on with it.', 'Reload'])
})

test('a try that fails is said, in the words of the application before it', async () => {
  await show({ force: 'offline', still: 'Counting goes on.', reconnect: async () => { throw new Error('no answer') } })
  expect(notice()?.querySelector('p')?.textContent).toBe('Counting goes on.')
  button()!.click()
  await drawn()
  expect(notice()?.querySelector('p')?.textContent).toBe('That did not work yet.')
})
