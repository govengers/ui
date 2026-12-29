// DevLogin mounted: one sign-in at a time, a refusal under the list, the filter, the last one first.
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
const alert = (): HTMLElement | null => view!.root.querySelector('[role="alert"]')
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

test('one at a time, the pressed row keeps the focus and its words, a refusal stands under the list', async () => {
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
  expect(alert()?.textContent).toBe('Person 1 answered 403')
  expect([rows()[1]!.getAttribute('aria-describedby')!.split(' ').includes(alert()!.id), rows()[1]!.textContent]).toEqual([true, 'P1Person 1Roastery'])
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
  expect(rows()[0]!.textContent).toContain('Last chosen')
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
  expect([input.readOnly, alert()?.textContent]).toEqual([false, 'Person 0 answered 403'])
  input.value = 'person'
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(1)
  expect(alert()).toBeNull()
})

test('who is called that stands before who is only described so, also before the one of the last time', async () => {
  localStorage.setItem('ui.dev-login-last', 'u3')
  await show(async () => [...people(9), { id: 'agent', name: 'Roastery printer' }])
  const input = view!.root.querySelector('input')!
  input.value = 'roastery'
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(1)
  expect(rows().slice(0, 3).map((row) => [row.dataset['user'], row.dataset['next']])).toEqual([['agent', 'true'], ['u3', undefined], ['u0', undefined]])
})

test('Enter shows a match whose row is cut before it takes it', async () => {
  const asked: string[] = []
  await show(async () => people(9), async (id) => void asked.push(id))
  const input = view!.root.querySelector('input')!
  input.value = 'person'
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(1)
  const list = view!.root.querySelector('ul')!
  let top = 80
  list.getBoundingClientRect = () => ({ top: 100 }) as DOMRect
  rows()[0]!.getBoundingClientRect = () => ({ top, height: 56 }) as DOMRect
  list.scrollTo = (() => { top = 100 }) as never
  for (let press = 0; press < 2; press++) {
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    expect(asked).toEqual(press ? ['u0'] : [])
  }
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
  expect(view!.root.querySelector('[role="status"]')?.textContent).toBe('Enter signs in as Alex Meyer, a2.')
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
  const again = view!.root.querySelector<HTMLButtonElement>('.ui-dev-login__failed button')!
  again.focus()
  again.click()
  await settle(3)
  expect([rows().length, document.activeElement]).toEqual([2, rows()[0]!])
})
