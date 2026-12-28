// ApiKeyCreate mounted (D69): what is missing is said at once, the secret shows once, the way out knows
// whether it was copied, and nothing of it stays after closing or under another identity.
import { afterAll, afterEach, beforeAll, expect, test } from 'bun:test'
import { nextTick, ref, type Component } from 'vue'
import { calls } from '../../../demo/src/fake/api'
import { mount, settle, type Mounted } from '../../../scripts/test/mount'
import ApiKeyCreate from './ApiKeyCreate.vue'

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
afterEach(() => {
  view?.unmount()
  view = undefined
  writes.length = 0
  made.length = 0
  open.value = true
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
    scopes: [{ value: 'customers:read', label: 'Read customers' }, { value: 'orders:read', label: 'Read orders' }],
    expiryDays: [90, 0],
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
  await createKey()
  expect(document.activeElement).toBe(button('Copy key')!)
  expect(root().querySelector('.ui-dialog__close')).toBeNull()
  expect(button('Close without copying')).toBeDefined()
  button('Copy key')!.click()
  expect(writes.map((write) => write.text)).toEqual([secret()!])
  writes[0]!.resolve()
  await flush()
  expect(button('Close without copying')).toBeUndefined()
  expect(button('Done')?.dataset['variant']).toBe('primary')
})

test('copied by hand counts too', async () => {
  await show()
  await createKey()
  root().querySelector('output')!.dispatchEvent(new Event('copy', { bubbles: true }))
  await flush()
  expect(button('Done')).toBeDefined()
})

test('a clipboard that refuses: said under the key, which is selected; the next copy clears it', async () => {
  await show()
  await createKey()
  button('Copy key')!.click()
  writes[0]!.reject(new DOMException('denied', 'NotAllowedError'))
  await flush()
  expect(alerts()).toEqual(['Copy failed. Select the key and copy it by hand.'])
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
