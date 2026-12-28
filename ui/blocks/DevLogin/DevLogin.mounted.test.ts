// DevLogin mounted: one sign-in at a time, a refusal in the row it belongs to, the filter, the last one first.
import { afterEach, expect, test } from 'bun:test'
import type { Component } from 'vue'
import { mount, settle, type Mounted } from '../../../scripts/test/mount'
import type { DevUser } from '../../session'
import DevLogin from './DevLogin.vue'

let view: Mounted | undefined
afterEach(() => {
  view?.unmount()
  view = undefined
  localStorage.clear()
})
const people = (n: number): DevUser[] => Array.from({ length: n }, (_, at) => ({ id: `u${at}`, name: `Person ${at}`, description: at === 7 ? 'Accounting' : 'Roastery' }))
const rows = (): HTMLButtonElement[] => [...view!.root.querySelectorAll<HTMLButtonElement>('[data-action="devLogin"]')]
async function show(users: () => Promise<DevUser[]>, login: (id: string) => Promise<void> = async () => undefined): Promise<void> {
  view = mount(DevLogin as Component, () => ({ users, login }))
  await settle(3)
  await new Promise((resolve) => setTimeout(resolve, 2))
}

test('renders nothing without users', async () => {
  await show(async () => [])
  expect(view!.root.textContent).toBe('')
})

test('one at a time, the pressed row keeps the focus, a refusal stands in it', async () => {
  const asked: string[] = []
  let end = (): void => undefined
  await show(async () => people(3), (id) => { asked.push(id); return new Promise((_, reject) => (end = () => reject(new Error('answered 403')))) })
  rows()[1]!.focus()
  rows()[1]!.click()
  rows()[2]!.click()
  await settle(1)
  expect(asked).toEqual(['u1'])
  expect(rows().map((row) => [row.getAttribute('aria-busy'), row.getAttribute('aria-disabled')])).toEqual([[null, 'true'], ['true', 'true'], [null, 'true']])
  end()
  await settle(2)
  expect(document.activeElement).toBe(rows()[1]!)
  expect(rows()[1]!.querySelector('[role="alert"]')?.textContent).toBe('answered 403')
  expect(rows()[1]!.getAttribute('aria-disabled')).toBeNull()
  expect(localStorage.length).toBe(0)
})

test('more than eight: Enter in the filter takes the first match, and next time that one stands first', async () => {
  const asked: string[] = []
  const login = async (id: string): Promise<void> => void asked.push(id)
  await show(async () => people(9), login)
  const input = view!.root.querySelector('input')!
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  expect(asked).toEqual([])
  input.value = 'person acc'
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(1)
  expect(rows().map((row) => row.dataset['user'])).toEqual(['u7'])
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  await settle(2)
  expect(asked).toEqual(['u7'])
  view!.unmount()
  await show(async () => people(9), login)
  expect(rows()[0]!.dataset['user']).toBe('u7')
  expect(rows()[0]!.textContent).toContain('Last used')
})

test('Enter that ends a composition, or is held down, signs nobody in', async () => {
  const asked: string[] = []
  await show(async () => people(9), async (id) => void asked.push(id))
  const input = view!.root.querySelector('input')!
  input.value = 'acc'
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(1)
  expect(view!.root.querySelector('[role="status"]')?.textContent).toBe('Enter signs in as Person 7.')
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, isComposing: true }))
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, repeat: true }))
  await settle(1)
  expect(asked).toEqual([])
})

test('the filter waits while one signs in, so its row stays; a new search forgets the last refusal', async () => {
  let end = (): void => undefined
  await show(async () => people(9), () => new Promise((_, reject) => (end = () => reject(new Error('answered 403')))))
  const input = view!.root.querySelector('input')!
  rows()[0]!.click()
  await settle(1)
  expect(input.readOnly).toBe(true)
  end()
  await settle(2)
  expect([input.readOnly, rows()[0]!.querySelector('[role="alert"]')?.textContent]).toEqual([false, 'answered 403'])
  input.value = 'person'
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(1)
  expect(view!.root.querySelector('[role="alert"]')).toBeNull()
})

test('two of one name say their ids, a name is found without its accents, and by its id', async () => {
  const twins = [{ id: 'a1', name: 'Alex Meyer' }, { id: 'a2', name: 'Alex Meyer', description: 'Read only' }, { id: 'w', name: 'Aleksandra Wi\u015bniewska' }]
  await show(async () => [...twins, ...people(7)])
  expect(rows().slice(0, 3).map((row) => row.querySelector('.ui-dev-login__description')?.textContent)).toEqual(['a1', 'Read only, a2', undefined])
  const input = view!.root.querySelector('input')!
  const found = async (text: string): Promise<(string | undefined)[]> => {
    input.value = text
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(1)
    return rows().map((row) => row.dataset['user'])
  }
  expect([await found('wisniewska'), await found('a2')]).toEqual([['w'], ['a2']])
})

test('a list that fails without a word has its Retry, too', async () => {
  await show(async () => { throw new Error() })
  expect(view!.root.querySelector('.ui-dev-login__failed button')).not.toBeNull()
})

test('a list that does not come says what to look at, and Retry asks again', async () => {
  let up = false
  await show(async () => { if (!up) throw new Error('GET /auth/dev/users answered 502'); return people(2) })
  expect(view!.root.querySelector('[role="alert"]')?.textContent).toContain('Is the server running?')
  expect(view!.root.querySelector('code')?.textContent).toBe('GET /auth/dev/users answered 502')
  up = true
  view!.root.querySelector<HTMLButtonElement>('.ui-dev-login__failed button')!.click()
  await settle(3)
  expect(rows().length).toBe(2)
})
