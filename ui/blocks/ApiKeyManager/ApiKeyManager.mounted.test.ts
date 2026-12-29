// ApiKeyManager mounted (D69): the buttons name their key, a revoke says when it was used, the focus stays in the list.
import { afterEach, expect, test } from 'bun:test'
import type { Component } from 'vue'
import { calls, live } from '../../../demo/src/fake/api'
import { mount, settle, type Mounted } from '../../../scripts/test/mount'
import ApiKeyManager from './ApiKeyManager.vue'

let view: Mounted | undefined
afterEach(() => {
  view?.unmount()
  view = undefined
})
const scopes = [{ value: 'customers:read', label: 'Read customers' }, { value: 'orders:read', label: 'Read orders' }]
async function show(prepare: (view: Mounted) => void = () => undefined): Promise<void> {
  view = mount(ApiKeyManager as Component, () => ({ target: live.apiKeys, create: calls.createApiKey, revoke: calls.revokeApiKey, scopes }))
  prepare(view)
  await settle(8)
  await new Promise((resolve) => setTimeout(resolve, 2))
}
const names = (): (string | null)[] => [...view!.root.querySelectorAll('li h3')].map((name) => name.textContent)
const acts = (): HTMLButtonElement[] => [...view!.root.querySelectorAll<HTMLButtonElement>('li [data-action="revokeApiKey"]')]
const dialog = (): HTMLElement => view!.root.querySelector<HTMLElement>('dialog[open]')!

test('what ends soon stands first, what ended last, and every button names its key', async () => {
  await show()
  expect(names()).toEqual(['Label printer', 'Monthly report', 'Web shop', 'Address import from the old system'])
  expect(acts().map((act) => act.getAttribute('aria-label'))).toEqual(['Revoke Label printer', 'Revoke Monthly report', 'Revoke Web shop', 'Remove Address import from the old system'])
  // A scope the page does not know shows as its text.
  expect(view!.root.querySelectorAll('li')[2]!.textContent).toContain('Read customers, Read orders, orders:write')
})

test('revoke: the question names the key and its last use; afterwards the same Button of the next key has the focus', async () => {
  await show()
  acts()[2]!.focus()
  acts()[2]!.click()
  await settle(2)
  expect(dialog().querySelector('.ui-dialog__title')?.textContent).toBe('Revoke Web shop?')
  expect(document.getElementById(dialog().getAttribute('aria-describedby')!)?.textContent).toMatch(/^Last used 4 minutes ago \(.+\)\. Programs that use this key stop/)
  expect(dialog().querySelector('code')?.textContent).toMatch(/^demo_.*…$/)
  await new Promise((resolve) => setTimeout(resolve, 2))
  dialog().querySelector<HTMLButtonElement>('[data-action="revokeApiKey"]')!.click()
  await settle(10)
  await new Promise((resolve) => setTimeout(resolve, 400))
  expect(names()).toEqual(['Label printer', 'Monthly report', 'Address import from the old system'])
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove Address import from the old system')
})

test('a key that ends or has ended offers one like it; New API key after that starts empty', async () => {
  await show()
  const press = async (button: HTMLElement | undefined): Promise<void> => {
    button!.click()
    await settle(2)
    await new Promise((resolve) => setTimeout(resolve, 2))
  }
  const ways = [...view!.root.querySelectorAll<HTMLButtonElement>('.ui-api-key-manager__replace')]
  expect(ways.map((way) => way.getAttribute('aria-label'))).toEqual(['Replace Label printer', 'Replace Address import from the old system'])
  const name = (): string => dialog().querySelector<HTMLInputElement>('input[name="name"]')!.value
  await press(ways[1])
  expect([dialog().querySelector('.ui-dialog__title')?.textContent, name()]).toEqual(['Replace Address import from the old system', 'Address import from the old system'])
  expect(dialog().textContent).toContain('The old one has stopped working.')
  await press([...dialog().querySelectorAll('button')].find((each) => each.textContent?.includes('Cancel')))
  await press([...view!.root.querySelectorAll('button')].find((each) => each.textContent?.includes('New API key')))
  expect([dialog().querySelector('.ui-dialog__title')?.textContent, name()]).toEqual(['New API key', ''])
})

test('two keys of one name are told apart by their start', async () => {
  await show(({ engine }) => engine.store.update('apiKeys', (engine.store.tables.apiKeys.find(({ name }) => name === 'Monthly report'))!.id, { name: 'Label printer' }))
  const [first, second] = acts().map((act) => act.getAttribute('aria-label'))
  expect([first, second]).toEqual([expect.stringMatching(/^Revoke Label printer, demo_\w+…$/), expect.stringMatching(/^Revoke Label printer, demo_\w+…$/)])
  expect(first).not.toBe(second)
  // The question says which of them, and says it once.
  acts()[0]!.click()
  await settle(2)
  expect([dialog().querySelector('.ui-dialog__title')?.textContent, dialog().querySelector('code')]).toEqual([`${first}?`, null as never])
})

test('a new key that somebody revokes while its secret stands there: the secret goes, and it is said', async () => {
  await show()
  ;[...view!.root.querySelectorAll('button')].find((each) => each.textContent?.trim() === 'New API key')!.click()
  await settle(2)
  const name = dialog().querySelector<HTMLInputElement>('input[name="name"]')!
  name.value = 'CI'
  name.dispatchEvent(new Event('input', { bubbles: true }))
  dialog().querySelector<HTMLInputElement>('input[value="orders:read"]')!.click()
  dialog().querySelector('form')!.requestSubmit()
  await settle(6)
  expect(dialog().querySelector('output')?.textContent).toStartWith('demo_')
  view!.engine.store.remove('apiKeys', view!.engine.store.tables.apiKeys.find((key) => key.name === 'CI')!.id)
  await settle(6)
  expect([dialog().querySelector('output'), dialog().querySelector('[role="alert"]')?.textContent]).toEqual([null, 'This key is not there any more: somebody has revoked it already.'])
  expect(document.activeElement?.textContent?.trim()).toBe('Close')
})

test('a key that is gone while one asks about it is not revoked a second time', async () => {
  await show()
  acts()[2]!.click()
  await settle(2)
  view!.engine.store.remove('apiKeys', acts()[2]!.dataset['key']!)
  await settle()
  expect(dialog().querySelector('[role="alert"]')?.textContent).toContain('somebody has revoked it already')
  expect(dialog().querySelector('[data-action="revokeApiKey"]')).toBeNull()
})

test('an expired key is removed, not revoked', async () => {
  await show()
  acts()[3]!.click()
  await settle(2)
  expect(dialog().querySelector('.ui-dialog__title')?.textContent).toBe('Remove Address import from the old system?')
  expect(dialog().textContent).toContain('opens nothing any more')
})

test('none yet: one button that makes the first', async () => {
  await show(({ engine }) => engine.show('empty'))
  expect(view!.root.querySelector('ul')).toBeNull()
  expect([...view!.root.querySelectorAll('button')].filter((each) => each.textContent?.includes('New API key')).length).toBe(1)
})

test('a list that cannot be read says so and asks again', async () => {
  await show(({ engine }) => engine.show('error'))
  expect(view!.root.textContent).toContain('Your API keys could not be loaded')
  view!.engine.show('normal')
  ;[...view!.root.querySelectorAll('button')].find((each) => each.textContent?.includes('Retry'))!.click()
  await settle(10)
  expect(names().length).toBe(4)
})
