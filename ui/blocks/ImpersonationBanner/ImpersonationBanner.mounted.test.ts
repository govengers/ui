// ImpersonationBanner mounted (D69): the time runs from /auth/me's impersonationEndsAt, in minutes and
// at last in seconds; the end replaces the sentence; Stop hands the keyboard to the page.
import { afterEach, expect, jest, test } from 'bun:test'
import { h, nextTick, ref, type Component } from 'vue'
import { mount, settle, type Mounted } from '../../../scripts/test/mount'
import { setClock } from '../../now'
import type { SessionIdentity } from '../../session'
import ImpersonationBanner from './ImpersonationBanner.vue'

let view: Mounted | undefined
afterEach(() => {
  view?.unmount()
  view = undefined
  setClock()
})

const ada: SessionIdentity = { provider: 'password', subject: 'ada', name: 'Ada', active: true, roles: ['admin'] }
const bob = (impersonationEndsAt?: string): SessionIdentity => ({ provider: 'password', subject: 'bob', name: 'Bob', active: true, roles: [], impersonator: ada, ...(impersonationEndsAt === undefined ? {} : { impersonationEndsAt }) })
const stop = async () => undefined
const flush = async () => { for (let turn = 0; turn < 8; turn++) await Promise.resolve() }
const text = (part: string) => view?.root.querySelector(`.ui-impersonation-banner__${part}`)?.textContent?.trim()
const button = () => view!.root.querySelector<HTMLButtonElement>('[data-action="stopImpersonation"]')!

test('who, whose session it is, how long, and that it stays on the screen', async () => {
  let time = Date.parse('2026-12-28T10:00:00Z')
  setClock(() => time)
  view = mount(ImpersonationBanner as Component, () => ({ identity: bob('2026-12-28T11:30:00Z'), stop, readOnly: true }))
  await settle(1)
  expect([text('who'), text('left'), text('actor')]).toEqual(['Acting as Bob', '1 hr 30 min left', 'You are Ada'])
  expect(view.root.textContent).toContain('Read-only')
  expect(view.root.querySelector('.ui-impersonation-banner')!.hasAttribute('data-stays')).toBe(true)
  for (const [at, says] of [['2026-12-28T10:47:30Z', '43 min left'], ['2026-12-28T11:27:30Z', '3 min left'], ['2026-12-28T11:28:15Z', '105 sec left']] as const) {
    time = Date.parse(at)
    setClock(() => time)
    await settle(1)
    expect(text('left'), at).toBe(says)
  }
})

test('the end leads and does not claim that the mode is over: it offers the way back and is told once', async () => {
  let expired = 0
  let time = Date.parse('2026-12-28T10:00:00Z')
  setClock(() => time)
  view = mount(ImpersonationBanner as Component, () => ({ identity: bob('2026-12-28T10:01:00Z'), stop, onExpired: () => expired++ }))
  await settle(1)
  expect(expired).toBe(0)
  time += 61_000
  setClock(() => time)
  await settle(1)
  expect([text('who'), text('left'), button().textContent?.trim(), expired]).toEqual(['Time is up. You may still be Bob.', undefined, 'Back to Ada', 1])
})

test('an end that has passed already is told as well', async () => {
  let expired = 0
  view = mount(ImpersonationBanner as Component, () => ({ identity: bob(new Date(Date.now() - 1000).toISOString()), stop, onExpired: () => expired++ }))
  await settle(1)
  expect(expired).toBe(1)
})

test('a Stop that never answers counts as failed after ten seconds, so there is a way out', async () => {
  jest.useFakeTimers()
  try {
    view = mount(ImpersonationBanner as Component, () => ({ identity: bob(), stop: () => new Promise(() => undefined), signOut: () => undefined }))
    await nextTick()
    button().click()
    await nextTick()
    jest.advanceTimersByTime(9_900)
    await flush()
    expect(view.root.querySelector('[role="alert"]')).toBeNull()
    jest.advanceTimersByTime(200)
    await flush()
    expect([button().textContent?.trim(), !!view.root.querySelector('[data-action="logout"]')]).toEqual(['Retry', true])
  } finally { jest.useRealTimers() }
})

test('two of the same name are told apart by their address, and an empty name is none', async () => {
  view = mount(ImpersonationBanner as Component, () => ({ identity: { ...bob(), name: ' ', username: 'bob.li', email: 'bob@harlow.example' }, stop }))
  await settle(1)
  expect([text('who'), text('account')]).toEqual(['Acting as bob.li bob@harlow.example', 'bob@harlow.example'])
})

test('a Sign out that fails says so, and is no Stop that failed', async () => {
  view = mount(ImpersonationBanner as Component, () => ({ identity: bob(), stop: async () => { throw new Error('no answer') }, signOut: async () => { throw new Error('no answer') } }))
  await settle(1)
  button().click()
  await settle()
  view.root.querySelector<HTMLButtonElement>('[data-action="logout"]')!.click()
  await settle()
  expect(view.root.querySelector('[role="alert"]')?.textContent).toBe('Signing out did not work. You may still be Bob.')
})

test('the last two minutes are said once, not as they count', async () => {
  let time = Date.parse('2026-12-28T10:00:00Z')
  setClock(() => time)
  view = mount(ImpersonationBanner as Component, () => ({ identity: bob('2026-12-28T10:05:00Z'), stop }))
  await settle(1)
  const said = () => [...view!.root.querySelectorAll('[role="status"]')].at(-1)?.textContent
  expect(said()).toBe('')
  for (const seconds of [185, 40]) {
    time += seconds * 1000
    setClock(() => time)
    await settle(1)
    expect(said()).toBe('115 sec left')
  }
  expect(text('left')).toBe('75 sec left')
})

test('no end, or an unreadable one, shows no time', async () => {
  view = mount(ImpersonationBanner as Component, () => ({ identity: bob('not a time'), stop }))
  await settle(1)
  expect([text('left'), text('actor')]).toEqual([undefined, 'You are Ada'])
})

test('nothing without an impersonator', async () => {
  view = mount(ImpersonationBanner as Component, () => ({ identity: ada, stop }))
  await settle(1)
  expect(view.root.querySelector('.ui-impersonation-banner')).toBeNull()
})

test('Stop names whom it stops for assistive technology and hands the keyboard to the page', async () => {
  const identity = ref<SessionIdentity>(bob())
  view = mount(() => h('div', { class: 'ui-app-shell' }, [h(ImpersonationBanner as Component, { identity: identity.value, stop: async () => { identity.value = ada } }), h('main', { tabindex: -1 }, 'Orders')]))
  await settle(1)
  expect([button().textContent?.trim(), button().getAttribute('aria-label')]).toEqual(['Stop', 'Stop acting as Bob'])
  button().focus()
  button().click()
  await settle()
  expect(document.activeElement?.tagName).toBe('MAIN')
})

test('the end keeps the keyboard on the Button, and one from elsewhere hands it to the page', async () => {
  let time = Date.parse('2026-12-28T10:00:00Z')
  setClock(() => time)
  const identity = ref<SessionIdentity>(bob('2026-12-28T10:01:00Z'))
  view = mount(() => h('div', { class: 'ui-app-shell' }, [h(ImpersonationBanner as Component, { identity: identity.value, stop }), h('main', { tabindex: -1 }, 'Orders')]))
  await settle(1)
  button().focus()
  time += 61_000
  setClock(() => time)
  await settle(1)
  expect([button().textContent?.trim(), document.activeElement === button()]).toEqual(['Back to Ada', true])
  identity.value = ada
  await settle()
  expect(document.activeElement?.tagName).toBe('MAIN')
})

test('what went wrong with one account says nothing about the next', async () => {
  const identity = ref<SessionIdentity>(bob())
  view = mount(ImpersonationBanner as Component, () => ({ identity: identity.value, stop: async () => { throw new Error('no answer') } }))
  await settle(1)
  button().click()
  await settle()
  expect(view.root.querySelector('[role="alert"]')?.textContent).toBe('Stop did not work. You may still be Bob.')
  // How long, and who one is, says nothing about it.
  expect(text('actor')).toBeUndefined()
  identity.value = { ...bob(), subject: 'cem', name: 'Cem' }
  await settle()
  expect([text('who'), view.root.querySelector('[role="alert"]')]).toEqual(['Acting as Cem', null])
})

test('a Stop that fails says that one may still be the other, and offers to sign out', async () => {
  let out = 0
  view = mount(ImpersonationBanner as Component, () => ({ identity: bob(), stop: async () => { throw new Error('no answer') }, signOut: () => out++ }))
  await settle(1)
  button().click()
  await settle()
  expect(view.root.querySelector('[role="alert"]')?.textContent).toBe('Stop did not work. You may still be Bob.')
  // In place of "Acting as Bob", not beside it.
  expect(text('who')).toBeUndefined()
  view.root.querySelector<HTMLButtonElement>('[data-action="logout"]')!.click()
  expect(out).toBe(1)
  expect(button().textContent?.trim()).toBe('Retry')
})
