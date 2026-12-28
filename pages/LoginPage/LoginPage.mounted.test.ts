// LoginPage mounted (D69): the change-password screen exists only with `change`, links only where they lead somewhere.
import { afterEach, expect, test } from 'bun:test'
import type { Component } from 'vue'
import { mount, settle, type Mounted } from '../../scripts/test/mount'
import LoginPage from './LoginPage.vue'

let view: Mounted | undefined
afterEach(() => {
  view?.unmount()
  view = undefined
})

const login = async () => undefined

test('without change the changePassword state shows the sign-in', async () => {
  view = mount(LoginPage as Component, () => ({ state: 'changePassword', login }))
  await settle(1)
  expect(view.root.querySelector('[data-page]')?.getAttribute('data-page')).toBe('auth.login')
  expect(view.root.querySelector('[data-action="changePassword"]')).toBeNull()
  expect(view.root.querySelector('input[name="identifier"]')).not.toBeNull()
})

test('with change it shows the three password fields', async () => {
  view = mount(LoginPage as Component, () => ({ state: 'changePassword', login, change: async () => undefined }))
  await settle(1)
  expect(view.root.querySelector('[data-page]')?.getAttribute('data-page')).toBe('auth.changePassword')
  expect(view.root.querySelectorAll('input[type="password"]').length).toBe(3)
})

test('"Forgot password?" and "Imprint" show only when they lead somewhere', async () => {
  view = mount(LoginPage as Component, () => ({ login }))
  await settle(1)
  expect(view.root.querySelector('[data-page] a')).toBeNull()
  view.unmount()
  view = mount(LoginPage as Component, () => ({ login, forgot: '/forgot', imprint: { path: '/imprint' } }))
  await settle(1)
  expect([...view.root.querySelectorAll('[data-page] a')].map((link) => link.getAttribute('href'))).toEqual(['/forgot', '/imprint'])
})

test('change: a repeat that differs stands at its field and asks nobody; a change empties the fields', async () => {
  const got: unknown[] = []
  view = mount(LoginPage as Component, () => ({ state: 'changePassword', login, change: async (passwords: unknown) => void got.push(passwords) }))
  await settle(1)
  const root = view.root
  const fill = (name: string, value: string): void => {
    const input = root.querySelector<HTMLInputElement>(`input[name="${name}"]`)!
    input.value = value
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }
  const send = async (): Promise<void> => {
    root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await settle(4)
  }
  fill('currentPassword', 'secret')
  fill('newPassword', 'long enough 12')
  fill('confirmPassword', 'long enough 13')
  await send()
  expect(got).toEqual([])
  expect(root.querySelector('input[name="confirmPassword"]')?.getAttribute('aria-invalid')).toBe('true')
  fill('confirmPassword', 'long enough 12')
  await send()
  expect(got).toEqual([{ currentPassword: 'secret', newPassword: 'long enough 12' }])
  expect([...root.querySelectorAll('input')].map((input) => input.value)).toEqual(['', '', ''])
  expect(root.textContent).toContain('Password changed.')
})
