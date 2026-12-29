// swipe: what counts as one, when it leaves, and that nothing of it stays on the element.
import { beforeEach, describe, expect, test } from 'bun:test'
import { swipe, type Way } from './swipe'

let element: HTMLElement
let gone: Way[]
let at: number
beforeEach(() => {
  element = document.body.appendChild(document.createElement('div'))
  Object.defineProperties(element, { offsetHeight: { value: 400 }, offsetWidth: { value: 300 } })
  gone = []
  at = 1000
})
/** One pointer event `ms` after the last one. */
function send(type: string, x: number, y: number, ms = 200, init: PointerEventInit = {}): void {
  at += ms
  const event = new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, clientX: x, clientY: y, ...init })
  Object.defineProperty(event, 'timeStamp', { value: at })
  element.dispatchEvent(event)
}
function start(ways: Way[], init: PointerEventInit = {}): void {
  element.addEventListener('pointerdown', (event) => swipe(event, element, ways, (way) => gone.push(way)), { once: true })
  send('pointerdown', 100, 100, 0, init)
}
const state = () => [element.style.translate, element.style.transition, element.dataset['swiping']]

describe('down', () => {
  test('goes along, less the way that made it a swipe, and leaves past 30 percent of its height', () => {
    start(['down'])
    send('pointermove', 100, 106)
    expect(state()).toEqual(['', '', undefined])
    send('pointermove', 100, 158)
    expect(state()).toEqual(['0px 50px', 'none', ''])
    send('pointermove', 100, 230)
    expect(element.style.getPropertyValue('--ui-swiped')).toBe('0.305')
    send('pointerup', 100, 230)
    expect(element.style.getPropertyValue('--ui-swiped')).toBe('')
    expect([gone, state()]).toEqual([['down'], ['', '', undefined]])
  })
  test('let go before that it comes back', () => {
    start(['down'])
    send('pointermove', 100, 200)
    send('pointermove', 100, 200)
    send('pointerup', 100, 200)
    expect([gone, state()]).toEqual([[], ['', '', undefined]])
  })
  test('a flick leaves, a flick back does not', () => {
    start(['down'])
    for (const y of [120, 135, 150]) send('pointermove', 100, y, 16)
    send('pointerup', 100, 150, 4)
    expect(gone).toEqual(['down'])
    start(['down'])
    for (const y of [180, 160, 130]) send('pointermove', 100, y, 16)
    send('pointerup', 100, 130, 4)
    expect(gone).toEqual(['down'])
  })
  test('a flick so quick that it is a single step leaves; a finger that rested first does not', () => {
    start(['down'])
    send('pointermove', 100, 160, 24)
    send('pointerup', 100, 160, 4)
    expect(gone).toEqual(['down'])
    start(['down'])
    send('pointermove', 100, 160, 600)
    send('pointerup', 100, 160, 4)
    expect(gone).toEqual(['down'])
  })
  test('further up than it stood it gives only a little', () => {
    start(['down'])
    send('pointermove', 100, 150)
    send('pointermove', 100, 20)
    expect(element.style.translate).toBe('0px -10px')
    send('pointerup', 100, 20)
    expect(gone).toEqual([])
  })
  test('sideways is not meant for it', () => {
    start(['down'])
    send('pointermove', 160, 110)
    send('pointermove', 160, 400)
    send('pointerup', 160, 400)
    expect([gone, state()]).toEqual([[], ['', '', undefined]])
  })
})

test('sideways either way, also when the finger turns round', () => {
  start(['left', 'right'])
  send('pointermove', 140, 100)
  expect(element.style.translate).toBe('32px')
  send('pointermove', -40, 100)
  expect(element.style.translate).toBe('-132px')
  send('pointerup', -40, 100)
  expect(gone).toEqual(['left'])
})

test('a second finger makes it a pinch: it comes back, and neither lifted pushes it away', () => {
  start(['left', 'down'])
  send('pointermove', 20, 100, 16)
  expect(element.dataset['swiping']).toBe('')
  send('pointerdown', 200, 200, 16, { pointerId: 2, isPrimary: false })
  expect(state()).toEqual(['', '', undefined])
  send('pointermove', -80, 100, 16)
  send('pointerup', -80, 100, 4)
  expect([gone, state()]).toEqual([[], ['', '', undefined]])
})

test('what was taken off the page while the finger held it is pushed away by nobody', () => {
  start(['left'])
  send('pointermove', -60, 100)
  element.remove()
  at += 20
  const up = new PointerEvent('pointerup', { pointerId: 1, clientX: -60, clientY: 100 })
  Object.defineProperty(up, 'timeStamp', { value: at })
  window.dispatchEvent(up)
  expect([gone, state()]).toEqual([[], ['', '', undefined]])
})

test('the browser takes the finger for scrolling: it comes back', () => {
  start(['down'])
  send('pointermove', 100, 300)
  send('pointerup', 500, 500, 10, { pointerId: 2 })
  expect(element.dataset['swiping']).toBe('')
  send('pointercancel', 100, 300)
  expect([gone, state()]).toEqual([[], ['', '', undefined]])
})

test('the click of a mouse after it presses nothing, the next one does', async () => {
  let clicks = 0
  element.addEventListener('click', () => clicks++)
  start(['down'])
  send('pointermove', 100, 300)
  send('pointerup', 100, 300)
  element.click()
  expect(clicks).toBe(0)
  element.click()
  expect(clicks).toBe(1)
})

test('ended from outside, because the element closed: it is where it was, and letting go does nothing', () => {
  let stop = (): void => undefined
  element.addEventListener('pointerdown', (event) => { stop = swipe(event, element, ['down'], (way) => gone.push(way)) }, { once: true })
  send('pointerdown', 100, 100, 0)
  send('pointermove', 100, 300)
  stop()
  expect(state()).toEqual(['', '', undefined])
  send('pointerup', 100, 300)
  expect(gone).toEqual([])
})

test('another button of the mouse and no way to go start nothing', () => {
  start(['down'], { button: 2 })
  send('pointermove', 100, 300)
  start([])
  send('pointermove', 100, 300)
  expect(state()).toEqual(['', '', undefined])
})

test('it tells the way and when it is far enough, once per change, and the end before it leaves', () => {
  const heard: unknown[] = []
  element.addEventListener('pointerdown', (event) => swipe(event, element, ['left', 'right'], (way) => heard.push(`away ${way}`), (way, far) => heard.push([way, far])), { once: true })
  send('pointerdown', 100, 100, 0)
  for (const x of [120, 150, 210, 205, 150, 60, 0]) send('pointermove', x, 100)
  send('pointerup', 0, 100)
  // 300 px wide: 90 are far enough, after the 8 that made it a swipe.
  expect(heard).toEqual([['right', false], ['right', true], ['right', false], ['left', false], ['left', true], [undefined, false], 'away left'])
})

test('where its share is too little to read what it says, it has to go further', () => {
  const heard: unknown[] = []
  element.addEventListener('pointerdown', (event) => swipe(event, element, ['right'], (way) => heard.push(`away ${way}`), (way, far) => heard.push([way, far]), () => 120), { once: true })
  send('pointerdown', 100, 100, 0)
  for (const x of [120, 210, 230]) send('pointermove', x, 100)
  send('pointerup', 230, 100)
  expect(heard).toEqual([['right', false], ['right', true], [undefined, false], 'away right'])
})

test('what was said last is what happens, though the row has another width when it is let go', () => {
  const heard: unknown[] = []
  const row = document.body.appendChild(document.createElement('div'))
  let width = 400
  Object.defineProperties(row, { offsetHeight: { value: 40 }, offsetWidth: { get: () => width } })
  element = row
  element.addEventListener('pointerdown', (event) => swipe(event, element, ['right'], (way) => gone.push(way), (way, far) => heard.push([way, far])), { once: true })
  send('pointerdown', 100, 100, 0)
  send('pointermove', 208, 100)
  width = 300
  send('pointerup', 208, 100)
  expect([heard, gone]).toEqual([[['right', false], [undefined, false]], []])
})

test('what is taken off the page under the finger is let go of at once', () => {
  start(['right'])
  let caught = 0
  element.setPointerCapture = () => { caught++ }
  element.remove()
  const move = new PointerEvent('pointermove', { pointerId: 1, clientX: 200, clientY: 100 })
  window.dispatchEvent(move)
  document.body.append(element)
  send('pointermove', 260, 100)
  send('pointerup', 260, 100)
  expect([caught, state(), gone]).toEqual([0, ['', '', undefined], []])
})
