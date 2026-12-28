import { afterEach, expect, test } from 'bun:test'
import { idle, takesOver } from './takeover'

const key = (name: string, held: Partial<KeyboardEvent> = {}) => ({ key: name, metaKey: false, ctrlKey: false, shiftKey: false, ...held })

test('a modifier, the volume, a copy and a picture of the screen do not take over; everything that writes or acts does', () => {
  for (const name of ['Meta', 'Control', 'Shift', 'Alt', 'CapsLock', 'AudioVolumeUp', 'MediaPlayPause', 'PrintScreen']) expect(idle(key(name))).toBe(true)
  expect(idle(key('c', { ctrlKey: true }))).toBe(true)
  expect(idle(key('4', { metaKey: true, shiftKey: true }))).toBe(true)
  for (const name of ['a', 'Enter', 'Tab', ' ', 'ArrowDown', 'Backspace', 'F5']) expect(idle(key(name))).toBe(false)
  expect(idle(key('s', { metaKey: true }))).toBe(false)
})

let taken = 0
const listener = takesOver(() => { taken += 1 }, node => node.closest('[data-agent-ui]') !== null, event => event.type !== 'pointerdown' || !('script' in event))
afterEach(() => { listener.off(); taken = 0 })

/** `script`: made by a script. A test cannot make a trusted event, so the listener is told what counts as one. */
function send(target: Element, type: string, init: Record<string, unknown> = {}): void {
  target.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), init))
}

test('a mouse takes over at once, outside the agent\'s own controls only, and nothing is heard once it is off', () => {
  document.body.innerHTML = '<button id="page"></button><div data-agent-ui><button id="own"></button></div>'
  const [page, own] = [document.getElementById('page')!, document.getElementById('own')!]
  listener.on()
  send(own, 'pointerdown', { pointerType: 'mouse' })
  expect(taken).toBe(0)
  send(page, 'pointerdown', { pointerType: 'mouse', script: true })
  expect(taken).toBe(0)
  send(page, 'pointerdown', { pointerType: 'mouse' })
  expect(taken).toBe(1)
  listener.off()
  send(page, 'pointerdown', { pointerType: 'mouse' })
  expect(taken).toBe(1)
})

test('a finger that scrolls the page is still watching; one that taps takes over', () => {
  document.body.innerHTML = '<p>Text</p>'
  const page = document.querySelector('p')!
  listener.on()
  send(page, 'pointerdown', { pointerType: 'touch', pointerId: 5 })
  send(page, 'pointercancel', { pointerType: 'touch', pointerId: 5 })
  send(page, 'pointerup', { pointerType: 'touch', pointerId: 5 })
  expect(taken).toBe(0)
  send(page, 'pointerdown', { pointerType: 'touch', pointerId: 6 })
  send(page, 'pointerup', { pointerType: 'touch', pointerId: 6 })
  expect(taken).toBe(1)
})
