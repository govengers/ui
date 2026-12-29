// ShortcutSheet: opens with its keys, lists what the page registered, turns single keys off.
import { afterEach, describe, expect, test } from 'bun:test'
import { defineComponent, h } from 'vue'
import { key, mount, settle } from '../../scripts/test/mount'
import { singleKeys, useShortcuts } from '../shortcuts'
import ShortcutSheet from './ShortcutSheet.vue'

afterEach(() => { singleKeys.value = true })
let sent = 0
async function page() {
  sent = 0
  const { root } = mount(defineComponent(() => {
    useShortcuts('Everywhere', [{ keys: 'mod+k', label: 'Search', run: () => undefined }])
    useShortcuts('Messages', [{ keys: ['j', 'arrowdown'], label: 'Next', run: () => undefined }, { keys: 'mod+enter', label: 'Send', run: () => void (sent += 1) }])
    return () => h('main', [h('button', 'Write'), h('input'), h(ShortcutSheet)])
  }))
  const dialog = root.querySelector('dialog')!
  root.querySelector('button')!.focus()
  key(document.activeElement!, '?', { shiftKey: true })
  await settle(2)
  return { dialog, rows: () => [...dialog.querySelectorAll('h3, dl > div')].map((row) => row.textContent!.replace(/\s+/g, ' ').trim()) }
}

describe('the list of keys', () => {
  test('opens with "?", the page first and what works everywhere last', async () => {
    const { dialog, rows } = await page()
    expect(dialog.open).toBe(true)
    expect(rows()).toEqual(['Messages', 'NextJ or Arrow down', 'SendCtrl Enter', 'Everywhere', 'SearchCtrl K', 'Show this list? or Ctrl /'])
  })
  test('is the only thing that answers while it is open; the same key closes it', async () => {
    const { dialog } = await page()
    key(dialog, 'Enter', { ctrlKey: true })
    expect(sent).toBe(0)
    key(dialog, '?', { shiftKey: true })
    await settle(2)
    expect(dialog.open).toBe(false)
  })
  test('opens from a field with Ctrl and "/", where "?" is a character', async () => {
    const { dialog } = await page()
    key(dialog, '?', { shiftKey: true })
    await settle(2)
    const field = document.querySelector('main > input')!
    key(field, '?', { shiftKey: true })
    await settle(2)
    expect(dialog.open).toBe(false)
    key(field, '/', { ctrlKey: true })
    await settle(2)
    expect(dialog.open).toBe(true)
  })
  test('says which keys are turned off, and stays reachable without them', async () => {
    const { dialog, rows } = await page()
    dialog.querySelector<HTMLElement>('[role="switch"]')!.click()
    await settle(1)
    expect(rows()).toEqual(['Messages', 'NextJ (turned off) or Arrow down', 'SendCtrl Enter', 'Everywhere', 'SearchCtrl K', 'Show this list? (turned off) or Ctrl /'])
    key(dialog, '/', { ctrlKey: true })
    await settle(2)
    expect(dialog.open).toBe(false)
    key(document.body, '?', { shiftKey: true })
    await settle(1)
    expect(dialog.open).toBe(false)
    key(document.body, '/', { ctrlKey: true })
    await settle(2)
    expect(dialog.open).toBe(true)
  })
})
