// ApiKeyCreate mounted (D69): what is missing is said at once, the secret shows once, the way out knows
// whether it was copied, and nothing of it stays after closing or under another identity.
import { afterAll, afterEach, beforeAll, expect, test } from 'bun:test'
import { nextTick, ref, type Component } from 'vue'
import { calls } from '../../../demo/src/fake/api'
import { mount, settle, type Mounted } from '../../../scripts/test/mount'
import ApiKeyCreate from './ApiKeyCreate.vue'
import { formatDate } from '../../format'
import { expiresAtFor, type ApiKeyRow } from './apiKeys'

// jsdom has no clipboard. Shimmed for this file only, so no other test file sees it (the harness
// provides the modal dialog).
/** The clipboard's writes, settled by the test. */
const writes: { text: string; resolve(): void; reject(error: Error): void }[] = []
beforeAll(() => {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: (text: string) => new Promise<void>((resolve, reject) => writes.push({ text, resolve, reject })) },
  })
})
afterAll(() => {
  delete (navigator as unknown as Record<string, unknown>)['clipboard']
})

let view: Mounted | undefined
const open = ref(true)
const made: unknown[] = []
const all = [{ value: 'customers:read', label: 'Read customers' }, { value: 'orders:read', label: 'Read orders' }]
const offered = ref(all)
/** The key that is replaced, where the dialog opens for one. */
let like: ApiKeyRow | undefined
let revoked = false
afterEach(() => {
  view?.unmount()
  view = undefined
  writes.length = 0
  made.length = 0
  like = undefined
  revoked = false
  open.value = true
  offered.value = all
})

const flush = async (): Promise<void> => { for (let round = 0; round < 5; round++) await nextTick() }
const root = (): HTMLElement => view!.root
const input = (selector: string): HTMLInputElement => root().querySelector<HTMLInputElement>(selector)!
const secret = (): string | undefined => root().querySelector('output')?.textContent ?? undefined
const button = (label: string): HTMLButtonElement | undefined => [...root().querySelectorAll('button')].find((each) => each.textContent?.includes(label))
const alerts = (): (string | null)[] => [...root().querySelectorAll('[role="alert"]')].map((each) => each.textContent)

async function show(): Promise<void> {
  view = mount(ApiKeyCreate as Component, () => ({
    modelValue: open.value,
    'onUpdate:modelValue': (value: boolean) => (open.value = value),
    onCreated: (id: unknown) => made.push(id),
    create: calls.createApiKey,
    scopes: offered.value,
    expiryDays: [90, 30, 0],
    like,
    old: revoked ? undefined : like,
  }))
  await settle()
}
async function send(): Promise<void> {
  root().querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await settle()
}
async function createKey(): Promise<void> {
  await settle()
  input('input[name="name"]').value = 'CI'
  input('input[name="name"]').dispatchEvent(new Event('input', { bubbles: true }))
  input('input[value="orders:read"]').click()
  await send()
  expect(secret()).toStartWith('demo_')
  // Vue drops a click stamped in the millisecond its button's listener was attached: let the clock move.
  await new Promise((resolve) => setTimeout(resolve, 2))
}

test('a key without a name and without anything to do: both said at once, nothing sent', async () => {
  await show()
  await send()
  expect(alerts()).toEqual(['Fill this in.', 'Choose at least one thing this key may do.'])
  expect(document.activeElement).toBe(input('input[name="name"]'))
  expect(view!.engine.store.tables.apiKeys.some((key) => key.name === '')).toBe(false)
  await createKey()
  expect(alerts()).toEqual([])
  expect(view!.engine.store.tables.apiKeys.find((key) => key.name === 'CI')).toMatchObject({ scopes: ['orders:read'] })
  expect(made).toEqual([view!.engine.store.tables.apiKeys.find((key) => key.name === 'CI')!.id])
})

test('the focus is on Copy, and the way out says that nothing was copied until something was', async () => {
  await show()
  // A browser gives no focus to what is inert, as the body is while the call runs.
  const turnedOff: boolean[] = []
  root().addEventListener('focusin', ({ target }) => turnedOff.push((target as Element).closest('[inert]') !== null))
  await createKey()
  expect(turnedOff).not.toContain(true)
  expect(document.activeElement).toBe(button('Copy key')!)
  expect(root().querySelector('.ui-dialog__close')).toBeNull()
  expect(button('Close without copying')).toBeDefined()
  expect(button('Copy key')?.dataset['variant']).toBe('primary')
  button('Copy key')!.click()
  expect(writes.map((write) => write.text)).toEqual([secret()!])
  writes[0]!.resolve()
  await flush()
  expect(button('Close without copying')).toBeUndefined()
  expect([button('Done')?.dataset['variant'], button('Copy key')?.dataset['variant']]).toEqual(['primary', 'secondary'])
})

test('the day it ends is said once, and that it never does is said in words', async () => {
  await show()
  const says = (): string => root().querySelector('.ui-api-key-create__form')!.textContent!
  expect(says().split(formatDate(expiresAtFor(90, Date.now())!, 'en'))).toHaveLength(2)
  const select = root().querySelector('select')!
  select.selectedIndex = [...select.options].findIndex((option) => option.textContent!.includes('Never'))
  select.dispatchEvent(new Event('change', { bubbles: true }))
  await flush()
  expect(says()).toContain('It works until somebody revokes it.')
})

test('a right that is not offered any more is not asked for: nobody could untick it', async () => {
  await show()
  input('input[value="orders:read"]').click()
  input('input[value="customers:read"]').click()
  offered.value = offered.value.slice(0, 1)
  await flush()
  input('input[name="name"]').value = 'CI'
  input('input[name="name"]').dispatchEvent(new Event('input', { bubbles: true }))
  await send()
  expect(view!.engine.store.tables.apiKeys.find((key) => key.name === 'CI')!.scopes).toEqual(['customers:read'])
})

test('a name that is too long is refused and not cut', async () => {
  await show()
  input('input[name="name"]').value = 'x'.repeat(101)
  input('input[name="name"]').dispatchEvent(new Event('input', { bubbles: true }))
  input('input[value="orders:read"]').click()
  await send()
  expect([input('input[name="name"]').value.length, alerts().length, secret()]).toEqual([101, 1, undefined])
})

test('a key that may do nothing says so beside its secret', async () => {
  await show()
  const connection = view!.pair.value.connection
  const call = connection.call.bind(connection)
  connection.call = (async (...args: Parameters<typeof call>) => ({ ...await call(...args) as object, scopes: [] })) as never
  await createKey()
  expect(root().querySelector('.ui-api-key-create__about')?.textContent).toContain('May do nothing. It works until')
})

test('the server may give it a shorter life than asked for: that is what stands beside the secret', async () => {
  await show()
  const connection = view!.pair.value.connection
  const call = connection.call.bind(connection)
  connection.call = (async (...args: Parameters<typeof call>) => ({ ...await call(...args) as object, expiresAt: '2027-01-05T10:00:00Z' })) as never
  await createKey()
  expect(root().querySelector('.ui-api-key-create__about')?.textContent).toContain('It works until Jan 5, 2027.')
})

test('Escape goes only once the key was copied', async () => {
  const escape = async (): Promise<void> => {
    root().querySelector('dialog')!.dispatchEvent(new Event('cancel', { cancelable: true }))
    await flush()
  }
  await show()
  await createKey()
  await escape()
  expect(open.value).toBe(true)
  root().querySelector('output')!.dispatchEvent(new Event('copy', { bubbles: true }))
  await flush()
  await escape()
  expect(open.value).toBe(false)
})

test('in place of another key: its name, its rights and its span are there, and what is not offered any more is said', async () => {
  const day = 86_400_000
  const at = (days: number): string => new Date(Date.now() + days * day).toISOString()
  like = { id: 'k1', name: 'Label printer', prefix: 'demo_1', scopes: ['orders:read', 'stock:read'], createdAt: at(-28), expiresAt: at(3), lastUsedAt: null }
  await show()
  expect(root().querySelector('.ui-dialog__title')?.textContent).toBe('Replace Label printer')
  expect(root().textContent).toContain('The old one works until')
  expect(root().textContent).toContain('Not offered here any more: stock:read')
  expect([input('input[name="name"]').value, input('input[value="orders:read"]').checked, input('input[value="customers:read"]').checked]).toEqual(['Label printer', true, false])
  await send()
  // Beside the secret stands which key it is, what it may do, and how long there is to change over.
  expect(root().querySelector('.ui-api-key-create__about')?.textContent).toStartWith('Label printer Read orders. It works until')
  expect(root().textContent).toContain('The old one works until')
  const key = view!.engine.store.tables.apiKeys.find((each) => each.name === 'Label printer' && each.id === made[0])!
  expect(key.scopes).toEqual(['orders:read'])
  expect(Math.round((Date.parse(key.expiresAt!) - Date.now()) / day)).toBe(30)
})

test('the old key was revoked meanwhile: nobody is told that it still works', async () => {
  like = { id: 'k1', name: 'Label printer', prefix: 'demo_1', scopes: ['orders:read'], createdAt: '2026-01-01T00:00:00Z', expiresAt: '2099-01-01T00:00:00Z', lastUsedAt: null }
  revoked = true
  await show()
  expect(root().textContent).toContain('The old one has stopped working.')
})

test('copied by hand counts too, also after the clipboard refused', async () => {
  await show()
  await createKey()
  button('Copy key')!.click()
  writes[0]!.reject(new DOMException('denied', 'NotAllowedError'))
  await flush()
  expect(button('Copy failed')).toBeDefined()
  root().querySelector('output')!.dispatchEvent(new Event('copy', { bubbles: true }))
  await flush()
  expect([button('Done') !== undefined, button('Copy failed')]).toEqual([true, undefined])
})

test('a key that comes after the dialog was taken away is not shown in the next one', async () => {
  await show()
  input('input[name="name"]').value = 'Late'
  input('input[name="name"]').dispatchEvent(new Event('input', { bubbles: true }))
  input('input[value="orders:read"]').click()
  await settle(1)
  root().querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  view!.pair.value = view!.pairFor('test:bob')
  await nextTick()
  open.value = true
  await settle(8)
  expect([made, secret(), input('input[name="name"]').value]).toEqual([[], undefined, ''])
})

test('a clipboard that refuses: said under the key, which is selected; the next copy clears it', async () => {
  await show()
  await createKey()
  button('Copy key')!.click()
  writes[0]!.reject(new DOMException('denied', 'NotAllowedError'))
  await flush()
  expect(alerts()[0]).toStartWith('The key is selected. Copy it with')
  expect(document.getSelection()?.toString()).toBe(secret()!)
  expect(button('Close without copying')).toBeDefined()
  root().querySelector<HTMLButtonElement>('.ui-copy-button button')!.click()
  await flush()
  expect(alerts()).toEqual([])
})

test('closing forgets the secret at once and keeps its layout while it fades; the next key starts clean', async () => {
  await show()
  await createKey()
  const shown = secret()!
  button('Copy key')!.click()
  button('Close without copying')!.click()
  await flush()
  expect(open.value).toBe(false)
  expect(secret()).toBe('')
  expect(root().innerHTML).not.toContain(shown)
  expect(root().querySelector('.ui-dialog__title')?.textContent).toBe('Your new API key')
  expect(root().querySelector('input[name="name"]')).toBeNull()
  // A write that settles for the closed dialog changes nothing, a press copies no empty text.
  writes[0]!.reject(new Error('denied'))
  await flush()
  expect(alerts()).toEqual([])
  button('Copy key')?.click()
  expect(writes).toHaveLength(1)
  open.value = true
  await settle()
  expect([input('input[name="name"]').value, input('input[value="orders:read"]').checked]).toEqual(['', false])
  await createKey()
  expect(secret()).not.toBe(shown)
  expect(button('Close without copying')).toBeDefined()
})

test('another identity closes it and forgets the secret', async () => {
  await show()
  await createKey()
  const shown = secret()!
  view!.pair.value.end()
  view!.pair.value = view!.pairFor('test:bob')
  await settle()
  expect(open.value).toBe(false)
  expect(root().innerHTML).not.toContain(shown)
})
