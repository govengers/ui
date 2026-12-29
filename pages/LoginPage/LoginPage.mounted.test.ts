// LoginPage mounted (D69): a screen exists only with its call, links only where they lead somewhere, the
// sign-in says why somebody stands there, and a form that is done gives way to what comes next.
import { afterEach, expect, test } from 'bun:test'
import { h, type Component } from 'vue'
import { mount, settle, type Mounted } from '../../scripts/test/mount'
import LoginPageDemo from './LoginPage.demo.vue'
import LoginPage from './LoginPage.vue'

let view: Mounted | undefined
afterEach(() => {
  view?.unmount()
  view = undefined
})

const login = async () => undefined
async function open(props: Record<string, unknown>, slots: Record<string, (scope: never) => unknown> = {}): Promise<HTMLElement> {
  view?.unmount()
  view = mount(LoginPage as Component, () => ({ login, loginRoute: '/login', ...props }), slots)
  await settle(1)
  return view.root
}
const screen = (root: HTMLElement) => root.querySelector('[data-page]')?.getAttribute('data-page')
const text = (root: ParentNode, selector: string) => root.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim()
function fill(root: HTMLElement, name: string, value: string): void {
  const input = root.querySelector<HTMLInputElement>(`input[name="${name}"]`)!
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
}
async function send(root: HTMLElement): Promise<void> {
  root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await settle(4)
}

test('without its call a screen shows the sign-in', async () => {
  for (const state of ['changePassword', 'forgotPassword']) {
    const root = await open({ state })
    expect(screen(root)).toBe('auth.login')
    expect(root.querySelector('input[name="identifier"]')).not.toBeNull()
  }
  expect(screen(await open({ state: 'changePassword', change: login }))).toBe('auth.changePassword')
  expect(screen(await open({ state: 'forgotPassword', reset: login }))).toBe('auth.forgotPassword')
})

test('"Forgot password?", "Imprint" and the version lead only where there is something', async () => {
  const links = (root: HTMLElement) => [...root.querySelectorAll('main a')].map((link) => link.getAttribute('href'))
  const bare = await open({ version: '1.4.0' })
  expect(links(bare)).toEqual([])
  expect(text(bare, 'footer')).toContain('Version 1.4.0')
  expect(links(await open({ forgot: '/forgot', imprint: { path: '/imprint' }, version: '1.4.0', changelog: '/news' }))).toEqual(['/forgot', '/imprint', '/news'])
})

test('says why somebody stands here and where it goes on, one sentence', async () => {
  const notice = async (props: Record<string, unknown>) => text(await open(props), '.ui-login-form__notice')
  expect(await notice({})).toBeUndefined()
  expect(await notice({ next: 'Orders' })).toBe('After that you go on to Orders.')
  expect(await notice({ ended: true })).toBe('You were signed out. Sign in again to go on where you were.')
  expect(await notice({ ended: true, next: 'Orders' })).toBe('You were signed out. Sign in again to go on to Orders.')
  expect(await notice({ next: 'Orders', notice: 'Closed for the night until 6:00.' })).toBe('Closed for the night until 6:00.')
})

test('an account that is given stands in the fields and is sent as it stands', async () => {
  const got: unknown[] = []
  const root = await open({ initial: { identifier: 'ada', password: 'secret' }, login: async (credentials: unknown) => void got.push(credentials) })
  await send(root)
  expect(got).toEqual([{ identifier: 'ada', password: 'secret' }])
})

test('the brand is asked for as a panel and as a band, and carries the name', async () => {
  const root = await open({ name: 'Northwind' }, { aside: ({ shape }: { shape: string }) => h('i', { 'data-brand': shape }) })
  expect([...root.querySelectorAll<HTMLElement>('[data-brand]')].map((each) => each.dataset['brand'])).toEqual(['band', 'panel'])
  expect(root.querySelector('.login-page__name')).toBeNull()
  expect(text(root, 'h1')).toBe('Sign in to Northwind')
  expect(text(await open({ name: 'Northwind' }), '.login-page__name')).toBe('Northwind')
})

test('the other language is one press away', async () => {
  const root = await open({})
  const button = root.querySelector<HTMLButtonElement>('footer button')!
  expect([button.textContent, button.lang]).toEqual(['Deutsch', 'de'])
  button.click()
  await settle(1)
  expect(text(root, 'h2')).toBe('Anmelden')
  expect(text(root, 'footer button')).toBe('English')
  root.querySelector<HTMLButtonElement>('footer button')!.click()
})

test('forgot: the answer names the address and nothing else, and another try starts with it', async () => {
  const got: string[] = []
  const root = await open({ state: 'forgotPassword', reset: async (email: string) => void got.push(email) })
  fill(root, 'email', ' ada@northwind.example ')
  await send(root)
  expect(got).toEqual(['ada@northwind.example'])
  expect(root.querySelector('form')).toBeNull()
  expect(text(root, 'section')).toContain('If ada@northwind.example has an account here, a link is on its way.')
  // What has happened is read out; the next stop is the way back.
  expect(document.activeElement?.textContent?.trim()).toBe('Look into your inbox')
  ;[...root.querySelectorAll('button')].find((button) => button.textContent?.includes('Check the address'))!.click()
  await settle(1)
  expect(root.querySelector<HTMLInputElement>('input[name="email"]')?.value).toContain('ada@northwind.example')
})

test('forgot: begins with the address that was typed at the sign-in, else with the account given, never with a user name', async () => {
  const begins = async (props: Record<string, unknown> = {}) => (await open({ state: 'forgotPassword', reset: login, ...props })).querySelector<HTMLInputElement>('input[name="email"]')!.value
  const ada = { initial: { identifier: 'ada@northwind.example', password: 'x' } }
  expect([await begins(), await begins(ada), await begins({ initial: { identifier: 'ada' } })]).toEqual(['', 'ada@northwind.example', ''])
  history.replaceState({ identifier: 'bo@northwind.example' }, '')
  expect(await begins(ada)).toBe('bo@northwind.example')
  history.replaceState({ identifier: 'bo' }, '')
  // Whoever typed a user name does not reset the password of the account that was suggested.
  expect([await begins(), await begins(ada)]).toEqual(['', ''])
  history.replaceState(null, '')
})

test('change: what a password manager wrote into the fields without telling anybody is what is sent', async () => {
  const got: unknown[] = []
  const root = await open({ state: 'changePassword', change: async (passwords: unknown) => void got.push(passwords) })
  fill(root, 'currentPassword', 'the old one here')
  fill(root, 'newPassword', 'typed at first')
  root.querySelector<HTMLInputElement>('input[name="newPassword"]')!.value = 'the one it has made'
  await send(root)
  expect(got).toEqual([{ currentPassword: 'the old one here', newPassword: 'the one it has made' }])
})

test('change: a refusal stands at its field; done, the form is gone and the title that says so has the focus', async () => {
  const got: unknown[] = []
  const change = async (passwords: { currentPassword: string }): Promise<void> => {
    if (passwords.currentPassword !== 'secret') throw Object.assign(new Error('invalid'), { fields: { currentPassword: 'This is not your current password.' } })
    got.push(passwords)
  }
  const root = await open({ state: 'changePassword', change, home: '/orders' })
  fill(root, 'currentPassword', 'guess')
  fill(root, 'newPassword', 'long enough 12')
  await send(root)
  expect(root.querySelector('input[name="currentPassword"]')?.getAttribute('aria-invalid')).toBe('true')
  fill(root, 'currentPassword', 'secret')
  await send(root)
  expect(got).toEqual([{ currentPassword: 'secret', newPassword: 'long enough 12' }])
  expect(root.querySelector('input')).toBeNull()
  expect(text(root, 'h2')).toBe('Password changed')
  expect([document.activeElement, text(root, 'a[href="/orders"]')]).toEqual([root.querySelector('h2'), 'Continue'])
})

test('forgot: the address cannot change under the mail that is on its way, and the answer names the one it went to', async () => {
  let arrive = (): void => undefined
  const root = await open({ state: 'forgotPassword', reset: () => new Promise<void>((resolve) => { arrive = resolve }) })
  fill(root, 'email', 'ada@northwind.example')
  root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await settle(2)
  expect(root.querySelector<HTMLInputElement>('input[name="email"]')!.readOnly).toBe(true)
  fill(root, 'email', 'bo@northwind.example')
  arrive()
  await settle(4)
  expect(text(root, 'section')).toContain('If ada@northwind.example has')
})

test('the language button keeps the focus: the same press leads back', async () => {
  const root = await open({})
  const button = root.querySelector<HTMLButtonElement>('footer button')!
  button.focus()
  button.click()
  await settle(2)
  expect([button.isConnected, document.activeElement === button, button.lang]).toEqual([true, true, 'en'])
  button.click()
  await settle(2)
})

test('the example says every word in the language that is chosen, and each of its links leads somewhere', async () => {
  view = mount(LoginPageDemo as Component)
  await settle(1)
  const first = view.root.querySelector('section')!
  const german = first.querySelector<HTMLButtonElement>('footer button[lang="de"]')!
  german.click()
  await settle(1)
  expect(first.textContent).toContain('Danach geht es weiter zu: Bestellungen.')
  expect(first.textContent).not.toMatch(/Orders|Trouble|Try/)
  german.click()
  const led: string[] = []
  for (const link of view.root.querySelectorAll<HTMLAnchorElement>('main a')) {
    link.click()
    await settle(1)
    led.push(view.router.currentRoute.value.fullPath)
  }
  expect([...new Set(led)].sort()).toEqual(['/auth/oidc/kranich', '/forgot-password', '/imprint', '/login'])
})

// What holds the card is set apart from the panes, so a question to the nearest parent never finds a look whose blocks touch.
test('the box of the card falls where the blocks of a look touch: the page is asked by its name', async () => {
  const css = await Bun.file(new URL('LoginPage.vue', import.meta.url)).text()
  expect(css).toMatch(/\.login-page \{[^}]*container: login-page \/ inline-size;/)
  expect(css).toMatch(/\.login-page__main \{[^}]*--ui-page-blocks: apart;/)
  expect(css.match(/@container [^{]*style\(--ui-page-blocks: touch\)/g)).toEqual(['@container login-page style(--ui-page-blocks: touch)'])
})
