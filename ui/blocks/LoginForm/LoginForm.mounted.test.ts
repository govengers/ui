// LoginForm mounted: one submit at a time, the errors where they belong, the second step and back.
import { afterEach, expect, test } from 'bun:test'
import { shallowRef, type Component } from 'vue'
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

test('whose name stands there is who is signed in: neither field is changed while the answer is on its way', async () => {
  let answer = (): void => {}
  show(() => new Promise((_, reject) => { answer = () => reject(refused('invalid_credentials')) }))
  fill('identifier', 'ada')
  fill('password', 'wrong')
  await send()
  expect([field('identifier').readOnly, field('password').readOnly]).toEqual([true, true])
  answer()
  await settle(5)
  expect([field('identifier').readOnly, field('password').readOnly]).toEqual([false, false])
})

test('a second try moves nothing: the refusal stands until the next answer, and the same one is read out again', async () => {
  let answer = (): void => {}
  show(() => new Promise((_, reject) => { answer = () => reject(refused('invalid_credentials')) }))
  const line = (): string | undefined => view!.root.querySelector('[role="alert"]')?.textContent?.trim()
  const status = (): string | undefined => view!.root.querySelector('form > [role="status"]')?.textContent?.trim()
  const attempt = async (password: string): Promise<void> => {
    fill('identifier', 'ada')
    fill('password', password)
    await settle(2)
    await send()
  }
  await attempt('wrong')
  answer()
  await settle(5)
  const said = line()
  expect([said?.length ? 'said' : '', status()]).toEqual(['said', ''])
  await attempt('wrong too')
  expect(line()).toBe(said)
  answer()
  await settle(5)
  expect([line(), status()]).toEqual([said, said])
})

test('what is found before sending replaces the last refusal, and a way back drops it', async () => {
  show(async ({ identifier, code }) => {
    if (identifier === 'mirela') throw refused('account_locked')
    if (code === undefined) return { challenge: 'totp' }
    throw refused('invalid_totp_code')
  })
  fill('identifier', 'mirela')
  fill('password', 'x')
  await send()
  expect(view!.root.querySelector('.ui-banner')).not.toBeNull()
  fill('identifier', '')
  await send()
  expect(view!.root.querySelector('.ui-banner')).toBeNull()
  expect(field('identifier').getAttribute('aria-invalid')).toBe('true')
  fill('identifier', 'bo')
  await send()
  fill('code', '111111')
  await settle(5)
  expect(view!.root.querySelectorAll('[role="alert"]').length).toBe(1)
  await press('Not you?')
  expect(view!.root.querySelectorAll('[role="alert"]').length).toBe(0)
})

test('locked is said of the one it is about, and not of the next name', async () => {
  show(async () => { throw refused('account_locked') })
  fill('identifier', 'mirela')
  fill('password', 'x')
  await send()
  expect(view!.root.querySelector('.ui-banner')).not.toBeNull()
  fill('identifier', 'ada')
  await settle(1)
  expect(view!.root.querySelector('.ui-banner')).toBeNull()
})

test('nor when the next name is typed before the answer is there; a server that is away is said all the same', async () => {
  let answer = (_: Error): void => {}
  show(() => new Promise((_, reject) => { answer = reject }))
  const said = (): number => view!.root.querySelectorAll('[role="alert"]').length
  for (const [failure, times] of [[refused('account_locked'), 0], [refused('invalid_credentials'), 0], [Object.assign(new Error('x'), { status: 503 }), 1]] as const) {
    fill('identifier', 'mirela')
    fill('password', 'secret')
    await send()
    fill('identifier', 'ada')
    answer(failure)
    await settle(5)
    expect([said(), button('Sign in').getAttribute('aria-busy')]).toEqual([times, null])
  }
})

test('one way in at a time: the providers wait for the password, the password for the provider', async () => {
  let answer = (): void => {}
  let calls = 0
  show(() => { calls++; return new Promise((_, reject) => { answer = () => reject(refused('invalid_credentials')) }) }, { providers: [{ name: 'github', label: 'GitHub', href: '#github' }] })
  fill('identifier', 'ada')
  fill('password', 'x')
  await send()
  const github = view!.root.querySelector<HTMLAnchorElement>('[data-provider="github"]')!
  expect(github.getAttribute('aria-disabled')).toBe('true')
  answer()
  await settle(5)
  expect(github.getAttribute('aria-disabled')).toBeNull()
  await new Promise((resolve) => setTimeout(resolve, 2))
  github.click()
  await settle(1)
  expect(button('Sign in').disabled).toBe(true)
  expect(calls).toBe(1)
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
  // One digit is another, and it is pasted: a paste goes on by itself, a key does not.
  field('code').dispatchEvent(new Event('paste', { bubbles: true }))
  fill('code', '111112')
  await settle(5)
  expect(sent.at(-1)).toMatchObject({ code: '111112' })
  fill('code', '111113')
  await settle(5)
  expect(sent.at(-1)).toMatchObject({ code: '111112' })
  await press('Use a backup code')
  expect([field('code').value, field('code').getAttribute('aria-invalid')]).toEqual(['', null])
  fill('code', 'abcd-1234')
  await send()
  expect(view!.root.querySelector('[role="alert"]')?.textContent).toContain('used already')
  await press('Not you?')
  expect([field('identifier').value, field('password').value]).toEqual(['bo', ''])
  expect(document.activeElement).toBe(field('identifier'))
})

test('the code is asked for whoever was sent, and while one is looked at nobody goes elsewhere', async () => {
  let answer = (_: LoginAnswer): void => {}
  show(() => new Promise((resolve) => { answer = resolve }))
  fill('identifier', 'bo')
  fill('password', 'secret')
  await send()
  fill('identifier', 'mirela')
  answer({ challenge: 'totp' })
  await settle(5)
  expect(view!.root.querySelector('.ui-login-code__who strong')?.textContent).toBe('bo')
  fill('code', '123456')
  await settle(5)
  expect([button('Not you?').disabled, button('Use a backup code').disabled]).toEqual([true, true])
  // A second code would go nowhere, and the answer about the first would stand under it.
  fill('code', '654321')
  expect(field('code').value).toBe('123456')
})

test('the code has a place for every digit: six, eight for a server that wants eight, none for a backup code', async () => {
  let digits: 6 | 8 | undefined
  show(async () => ({ challenge: 'totp', digits }))
  fill('identifier', 'bo')
  fill('password', 'secret')
  await send()
  const places = (): string[] => ['--ui-code-digits', '--ui-code-typed'].map((name) => view!.root.querySelector<HTMLElement>('.ui-login-code__input')!.style.getPropertyValue(name))
  expect(places()).toEqual(['6', '0'])
  fill('code', '123')
  await settle(1)
  expect(places()).toEqual(['6', '3'])
  for (const typed of ['1234', '12345', '123456', '1234567']) {
    fill('code', typed)
    await settle(1)
  }
  // A seventh key adds nothing.
  expect([places(), field('code').value]).toEqual([['6', '6'], '123456'])
  await press('Not you?')
  digits = 8
  fill('password', 'secret')
  await send()
  expect([places(), field('code').pattern, view!.root.querySelector('.ui-field__hint')?.textContent]).toEqual([['8', '0'], '[0-9]{8}', 'The 8-digit code from your authenticator app.'])
  await press('Use a backup code')
  expect(view!.root.querySelector('.ui-login-code__input--dashes')).toBeNull()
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

test('"Forgot password?" takes along what was typed, and not in the address', async () => {
  show(async () => undefined, { forgot: { path: '/forgot', query: { redirect: '/orders' } } })
  const went: unknown[] = []
  view!.router.push = async (to) => void went.push(to)
  fill('identifier', ' bo@kranich.example ')
  await settle(1)
  const link = view!.root.querySelector<HTMLAnchorElement>('a')!
  expect(link.getAttribute('href')).toBe('/forgot?redirect=/orders')
  await new Promise((resolve) => setTimeout(resolve, 2))
  link.click()
  expect(went).toEqual([{ path: '/forgot', query: { redirect: '/orders' }, state: { identifier: 'bo@kranich.example' } }])
})

test('after a refusal the way out stands beside it, and the hint of the code gives way to what was wrong', async () => {
  show(async ({ code }) => {
    if (code === undefined) return { challenge: 'totp' }
    throw refused('invalid_totp_code')
  }, { forgot: '/forgot' })
  expect(view!.root.querySelector('.ui-login-form__password a')).not.toBeNull()
  fill('identifier', 'bo')
  fill('password', 'secret')
  await send()
  const lines = (): number => view!.root.querySelectorAll('.ui-login-code__field :is(.ui-field__hint, .ui-field__error)').length
  expect(lines()).toBe(1)
  fill('code', '111 111')
  await settle(5)
  expect(view!.root.querySelector('.ui-login-code__field [role="alert"]')).not.toBeNull()
  expect(lines()).toBe(1)
})

test('Caps Lock is said in the password field', async () => {
  show(async () => undefined)
  field('password').dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'A', modifierCapsLock: true } as KeyboardEventInit))
  await settle(1)
  expect(view!.root.querySelector('.ui-field__note')?.textContent).toBe('Caps Lock is on.')
})

test('sso: a list of providers that is empty leaves the password, one that comes late takes it from nobody who types', async () => {
  const providers = shallowRef([{ name: 'company', label: 'Company', href: '#c' }])
  view = mount(LoginForm as Component, () => ({ login: async () => {}, layout: 'sso', providers: providers.value }))
  expect(field('password')).toBeNull()
  providers.value = []
  await settle(1)
  expect(field('password')).not.toBeNull()
  field('identifier').focus()
  providers.value = [{ name: 'company', label: 'Company', href: '#c' }]
  await settle(1)
  expect(document.activeElement).toBe(field('identifier'))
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
  expect(view!.root.querySelector('[data-provider="github"]')?.textContent).toContain('Last chosen')
})
