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
  // Vue drops an event as old as its listener.
  await Bun.sleep(2)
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
  return { open, sheet, pull, send }
}

test('on a phone it comes from the bottom, whatever side it is told, and changes with the screen', async () => {
  phone()
  const { sheet } = await show({ side: 'left' })
  expect(sheet.dataset['side']).toBe('bottom')
  turn(false)
  await settle(1)
  expect(sheet.dataset['side']).toBe('left')
})

test('pulled down by its head or its body it closes; up is no way out', async () => {
  phone()
  for (const part of ['.ui-dialog__title', '.ui-dialog__body']) {
    const { open, pull } = await show()
    await pull(part, 0, -300)
    expect(open.value).toBe(true)
    await pull(part, 0, 300)
    expect(open.value).toBe(false)
  }
})

test('by its body only with a finger, not from a field, and not while there is something above to scroll to', async () => {
  phone()
  const { open, sheet, pull } = await show()
  await pull('.ui-dialog__body', 0, 300, 'mouse')
  await pull('input', 0, 300)
  const body = sheet.querySelector('.ui-dialog__body')!
  body.scrollTop = 40
  await pull('.ui-dialog__body', 0, 300)
  body.scrollTop = 0
  // The last flick back to the start was one too many.
  body.dispatchEvent(new Event('scroll'))
  await pull('.ui-dialog__body', 0, 300)
  expect(open.value).toBe(true)
})

test('not by a field or a toast that lies in its head or over it', async () => {
  phone()
  const { open, sheet, pull } = await show()
  sheet.querySelector('.ui-dialog__title')!.innerHTML = '<input class="own"><div class="ui-toast"><p>Saved</p></div>'
  await pull('.own', 0, 300)
  await pull('.ui-toast p', 0, 300)
  expect(open.value).toBe(true)
})

test('pulled is the panel under the finger, not the one it stands in', async () => {
  phone()
  const [outer, inner] = [ref(true), ref(true)]
  const view = mount(defineComponent(() => () => h(Sheet, { modelValue: outer.value, 'onUpdate:modelValue': (now: boolean) => (outer.value = now), title: 'Repair' }, () => h(Sheet, { class: 'part', modelValue: inner.value, 'onUpdate:modelValue': (now: boolean) => (inner.value = now), title: 'Part' }, () => h('p', 'Chain')))))
  await settle(3)
  await Bun.sleep(2)
  for (const dialog of view.root.querySelectorAll('dialog')) Object.defineProperties(dialog, { offsetHeight: { value: 400 }, offsetWidth: { value: 400 } })
  const head = view.root.querySelector('.part .ui-dialog__title')!
  for (const [kind, y] of [['pointerdown', 0], ['pointermove', 300], ['pointerup', 300]] as const) head.dispatchEvent(new PointerEvent(kind, { bubbles: true, isPrimary: true, pointerId: 1, clientX: 0, clientY: y, pointerType: 'touch' }))
  await settle(3)
  expect([outer.value, inner.value]).toEqual([true, false])
})

test('closed while the finger still holds it: letting go later closes nothing that was opened since', async () => {
  phone()
  const { open, sheet, send } = await show()
  const head = sheet.querySelector('.ui-dialog__title')!
  send('pointerdown', head, 0, 0)
  send('pointermove', head, 0, 300)
  open.value = false
  await settle(2)
  open.value = true
  await settle(2)
  send('pointerup', head, 0, 300)
  await settle(2)
  expect([open.value, sheet.dataset['swiping']]).toEqual([true, undefined])
})

test('the browser scrolls, unless the finger goes the way of the panel', async () => {
  phone()
  const { sheet } = await show()
  const body = sheet.querySelector('.ui-dialog__body')!
  const move = (x: number, y: number): boolean => {
    body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: true, pointerId: 1, clientX: 0, clientY: 0, pointerType: 'touch' }))
    const event = new Event('touchmove', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'touches', { value: [{ clientX: x, clientY: y }] })
    body.dispatchEvent(event)
    window.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1 }))
    return event.defaultPrevented
  }
  expect([move(0, 20), move(4, 20), move(20, 4), move(0, -20)]).toEqual([true, true, false, false])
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
