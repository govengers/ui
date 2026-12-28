// Sheet: its edge by the width of the screen, and what a pull on its head does. What it shares with
// Dialog: ui/Dialog/Dialog.mounted.test.ts.
import { afterEach, expect, test } from 'bun:test'
import { defineComponent, h, ref } from 'vue'
import { mount, settle } from '../../scripts/test/mount'
import Sheet from './Sheet.vue'

const { matchMedia } = globalThis
let turn = (_: boolean): void => undefined
/** A screen of phone width that can be turned. */
function phone(matches = true): void {
  const listeners = new Set<() => void>()
  const media = { matches, addEventListener: (_: string, run: () => void) => listeners.add(run), removeEventListener: (_: string, run: () => void) => listeners.delete(run) }
  globalThis.matchMedia = ((query: string) => (query === '(max-width: 48rem)' ? media : matchMedia(query))) as typeof matchMedia
  turn = (now) => { media.matches = now; for (const run of listeners) run() }
}
afterEach(() => { globalThis.matchMedia = matchMedia })

async function show(props: Record<string, unknown> = {}) {
  const open = ref(true)
  const view = mount(defineComponent(() => () => h(Sheet, { modelValue: open.value, 'onUpdate:modelValue': (now: boolean) => (open.value = now), title: 'Repair R-1182', ...props }, () => h('input', { name: 'ready' }))))
  await settle(2)
  const sheet = view.root.querySelector('dialog')!
  Object.defineProperties(sheet, { offsetHeight: { value: 400 }, offsetWidth: { value: 400 } })
  const send = (type: string, target: Element, x: number, y: number, pointerType = 'touch') => target.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, pointerId: 1, clientX: x, clientY: y, pointerType }))
  const pull = async (part: string, x: number, y: number, pointerType?: string) => {
    const target = sheet.querySelector(part)!
    send('pointerdown', target, 0, 0, pointerType)
    send('pointermove', target, x, y, pointerType)
    send('pointerup', target, x, y, pointerType)
    await settle(2)
  }
  return { open, sheet, pull }
}

test('on a phone it comes from the bottom, whatever side it is told, and changes with the screen', async () => {
  phone()
  const { sheet } = await show({ side: 'left' })
  expect(sheet.dataset['side']).toBe('bottom')
  turn(false)
  await settle(1)
  expect(sheet.dataset['side']).toBe('left')
})

test('pulled down by its head it closes; the body does not pull, and up is no way out', async () => {
  phone()
  const { open, pull } = await show()
  await pull('.ui-dialog__body', 0, 300)
  await pull('.ui-dialog__header', 0, -300)
  expect(open.value).toBe(true)
  await pull('.ui-dialog__title', 0, 300)
  expect(open.value).toBe(false)
})

test('persistent and busy it cannot be pulled away', async () => {
  phone()
  for (const props of [{ persistent: true }, { busy: true }]) {
    const { open, pull } = await show(props)
    await pull('.ui-dialog__header', 0, 300)
    expect(open.value).toBe(true)
  }
})

test('from the side a finger pushes it to its edge, a mouse selects the title', async () => {
  const { open, pull } = await show()
  await pull('.ui-dialog__header', 300, 0, 'mouse')
  await pull('.ui-dialog__header', -300, 0)
  expect(open.value).toBe(true)
  await pull('.ui-dialog__header', 300, 0)
  expect(open.value).toBe(false)
})
