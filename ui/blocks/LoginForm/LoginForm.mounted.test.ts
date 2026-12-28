// LoginForm mounted: one submit at a time, the errors where they belong, the second step and back.
import { afterEach, expect, test } from 'bun:test'
import type { Component } from 'vue'
import { mount, settle, type Mounted } from '../../../scripts/test/mount'
import type { LoginAnswer, LoginCredentials } from './login'
import LoginForm from './LoginForm.vue'

let view: Mounted | undefined
afterEach(() => {
  view?.unmount()
  view = undefined
  localStorage.clear()
})
const refused = (code: string): Error => Object.assign(new Error('the reason of the server'), { code, status: 401 })
const field = (name: string): HTMLInputElement => view!.root.querySelector<HTMLInputElement>(`input[name="${name}"]`)!
const fill = (name: string, value: string): void => {
  field(name).value = value
  field(name).dispatchEvent(new Event('input', { bubbles: true }))
}
const send = async (): Promise<void> => {
  view!.root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await settle(5)
}
const button = (text: string): HTMLButtonElement => [...view!.root.querySelectorAll('button')].find((each) => each.textContent?.includes(text))!
/** Vue drops a click in the millisecond in which the button was drawn. */
const press = async (text: string): Promise<void> => {
  await new Promise((resolve) => setTimeout(resolve, 2))
  button(text).click()
  await settle(5)
}
function show(login: (credentials: LoginCredentials) => Promise<LoginAnswer | void>, props: Record<string, unknown> = {}): void {
  view = mount(LoginForm as Component, () => ({ login, ...props }))
}

test('wrong credentials: said at the password, which is selected, and only once', async () => {
  let calls = 0
  show(async () => { calls++; throw refused('invalid_credentials') })
  fill('identifier', ' ada ')
  fill('password', 'wrong')
  void send()
  await send()
  await new Promise((resolve) => setTimeout(resolve, 5))
  expect(calls).toBe(1)
  expect(view!.root.querySelectorAll('[role="alert"]').length).toBe(1)
  expect(field('password').getAttribute('aria-invalid')).toBe('true')
  expect(document.activeElement).toBe(field('password'))
  expect([field('password').selectionStart, field('password').selectionEnd]).toEqual([0, 5])
  expect(view!.root.textContent).not.toContain('the reason of the server')
})

test('what a password manager wrote without an event is sent', async () => {
  let got: LoginCredentials | undefined
  show(async (credentials) => void (got = credentials))
  field('identifier').value = 'ada'
  field('password').value = 'secret'
  await send()
  expect(got).toEqual({ identifier: 'ada', password: 'secret' })
  expect([field('identifier').autocomplete, field('password').autocomplete]).toEqual(['username', 'current-password'])
})

test('the code step: who it is, a pasted code goes on by itself, a wrong one is selected, and the way back', async () => {
  const sent: LoginCredentials[] = []
  show(async (credentials) => {
    sent.push(credentials)
    if (credentials.code === undefined) return { challenge: 'totp' }
    throw refused('invalid_totp_code')
  }, { forgot: '/forgot' })
  fill('identifier', 'bo')
  fill('password', 'secret')
  await send()
  expect(view!.root.textContent).toContain('Enter your code')
  expect(view!.root.querySelector('.ui-login-code__who')?.textContent).toContain('bo')
  expect(document.activeElement).toBe(field('code'))
  expect(view!.root.querySelector('[data-state="done"]')).toBeNull()
  fill('code', '111 111')
  await settle(5)
  expect(sent.at(-1)).toMatchObject({ code: '111111', backupCode: false })
  expect(field('code').getAttribute('aria-invalid')).toBe('true')
  await press('Use a backup code')
  expect([field('code').value, field('code').getAttribute('aria-invalid')]).toEqual(['', null])
  await press('Not you?')
  expect([field('identifier').value, field('password').value]).toEqual(['bo', ''])
  expect(document.activeElement).toBe(field('identifier'))
})

test('a sign-in that took too long starts again and says so', async () => {
  show(async ({ code }) => {
    if (code === undefined) return { challenge: 'totp' }
    throw refused('no_pending_login')
  })
  fill('identifier', 'bo')
  fill('password', 'secret')
  await send()
  fill('code', '123456')
  await settle(5)
  expect(field('identifier')).not.toBeNull()
  expect(view!.root.querySelector('[role="alert"]')?.textContent).toContain('took too long')
})

test('a link shows only when it leads somewhere', async () => {
  show(async () => undefined)
  expect(view!.root.querySelector('a')).toBeNull()
  view!.unmount()
  show(async () => undefined, { forgot: '/forgot' })
  expect(view!.root.querySelector('a')?.getAttribute('href')).toBe('/forgot')
})

test('Caps Lock is said in the password field', async () => {
  show(async () => undefined)
  field('password').dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'A', modifierCapsLock: true } as KeyboardEventInit))
  await settle(1)
  expect(view!.root.querySelector('.ui-field__hint')?.textContent).toBe('Caps Lock is on.')
})

test('sso: the first provider leads, the pressed one is busy, the password comes with the focus', async () => {
  const providers = [{ name: 'company', label: 'Kranich', href: '#a' }, { name: 'github', label: 'GitHub', href: '#b' }]
  show(async () => undefined, { providers, layout: 'sso' })
  const [first, second] = [...view!.root.querySelectorAll<HTMLAnchorElement>('[data-action="loginSso"]')]
  expect([first!.dataset['variant'], second!.dataset['variant']]).toEqual(['primary', 'secondary'])
  await press('Sign in with a password')
  expect(document.activeElement).toBe(field('identifier'))
  second!.click()
  await settle(1)
  expect([first!.getAttribute('aria-disabled'), second!.getAttribute('aria-busy')]).toEqual(['true', 'true'])
  window.dispatchEvent(new Event('pageshow'))
  await settle(1)
  expect(second!.getAttribute('aria-busy')).toBeNull()
  view!.unmount()
  show(async () => undefined, { providers })
  expect(view!.root.querySelector('[data-provider="github"]')?.textContent).toContain('Last used')
})
