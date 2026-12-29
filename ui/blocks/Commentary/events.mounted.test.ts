import { afterEach, beforeEach, describe, expect, jest, test } from 'bun:test'
import { startLog, type Log } from './events'
import type { Happened } from './types'

let time = 0
let log: Log
let moments: string[] = []
const pass = (ms: number): void => { time += ms; jest.advanceTimersByTime(ms) }
const kinds = (kind: Happened['kind']): Happened[] => log.events.filter((event) => event.kind === kind)
const nameOf = (event: Happened | undefined): string | undefined => (event && 'on' in event && event.on !== undefined ? log.targets[event.on]?.name : undefined)
const send = (target: Element | Document, name: string, init: PointerEventInit = {}): Event => {
  const event = new PointerEvent(name, { bubbles: true, cancelable: true, composed: true, ...init })
  target.dispatchEvent(event)
  return event
}
const one = (selector: string): HTMLElement => document.querySelector<HTMLElement>(selector)!

beforeEach(() => {
  jest.useFakeTimers()
  time = 0
  moments = []
  document.body.innerHTML = '<div data-page="invoices"><button id="new">New invoice</button><label>Name <input name="name"></label><p id="text">Some words</p></div><div data-commentary><button id="own">Stop</button></div>'
  log = startLog(window, { now: () => time, moment: (why) => moments.push(why) })
})
afterEach(() => {
  log.stop()
  jest.useRealTimers()
  document.body.innerHTML = ''
})

describe('the log of a commentary', () => {
  test('begins with the page and the size of the window', () => {
    expect(log.events.map(({ kind }) => kind)).toEqual(['page', 'size'])
    expect(log.events[0]).toMatchObject({ page: 'invoices' })
  })

  test('says what the pointer rested on, from when to when, and not what it crossed', () => {
    send(one('#text'), 'pointermove', { clientX: 5, clientY: 5 })
    pass(40)
    send(one('#new'), 'pointermove', { clientX: 20, clientY: 9 })
    pass(900)
    send(one('#text'), 'pointermove', { clientX: 5, clientY: 5 })
    expect(kinds('over')).toEqual([expect.objectContaining({ at: 40, until: 940, x: 20, y: 9 })])
    expect(nameOf(kinds('over')[0])).toBe('New invoice')
  })

  test('says a press once, by pointer or by keyboard, also on a label with its field', () => {
    send(one('#new'), 'pointerdown', { clientX: 3, clientY: 4 })
    send(one('#new'), 'click', { detail: 1, clientX: 3, clientY: 4 })
    pass(500)
    one('#new').click()
    pass(500)
    one('label').click()
    expect(kinds('press')).toEqual([expect.objectContaining({ by: 'pointer', x: 3, y: 4 }), expect.objectContaining({ by: 'keys' }), expect.objectContaining({ at: 1000 })])
    // Before the page answers.
    expect(moments).toContain('press')
  })

  test('Alt and a click points at a thing, which hears nothing of it', () => {
    let pressed = 0
    for (const name of ['click', 'pointerup']) one('#new').addEventListener(name, () => pressed++)
    for (const name of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) send(one('#new'), name, { altKey: true, button: 0, detail: 1 })
    expect(pressed).toBe(0)
    expect(kinds('press')).toEqual([])
    expect(nameOf(kinds('point')[0])).toBe('New invoice')
    pass(500)
    // The next one is a press again.
    for (const name of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) send(one('#new'), name, { detail: 1 })
    expect(pressed).toBe(2)
    expect(kinds('press')).toHaveLength(1)
  })

  test('says that something was typed, once for a field, and never what', () => {
    const field = one('input') as HTMLInputElement
    for (const letter of 'hunter2') { field.value += letter; field.dispatchEvent(new Event('input', { bubbles: true })); pass(100) }
    pass(3000)
    expect(kinds('type')).toEqual([expect.objectContaining({ at: 0, until: 600 })])
    expect(JSON.stringify([log.events, log.targets])).not.toContain('hunter2')
  })

  test('says keys that write nothing, and chords', () => {
    const press = (key: string, init: KeyboardEventInit = {}): void => { one('#new').dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...init })) }
    press('a')
    press('Escape')
    press('k', { ctrlKey: true })
    // Its own: it is no part of what was done.
    press('M', { ctrlKey: true, shiftKey: true })
    expect(kinds('key').map((event) => event.kind === 'key' && event.keys)).toEqual(['Escape', 'Ctrl+K'])
  })

  test('leaves out what belongs to the commentary', () => {
    send(one('#own'), 'pointermove')
    pass(500)
    send(one('#own'), 'pointerdown')
    send(one('#own'), 'click', { detail: 1 })
    expect(log.events).toHaveLength(2)
    expect(moments).toEqual(['page'])
  })

  test('says it when another page is there', () => {
    one('[data-page]').dataset['page'] = 'customers'
    pass(300)
    expect(kinds('page').at(-1)).toMatchObject({ page: 'customers' })
    pass(1000)
    expect(kinds('page')).toHaveLength(2)
  })

  test('hands out what is new, and goes on counting its targets in a new page', () => {
    one('#new').click()
    const first = log.fresh()
    expect(first.targets).toHaveLength(1)
    expect(log.fresh()).toEqual({ events: [], targets: [], pointer: [] })
    log.stop()
    log = startLog(window, { now: () => time }, { targets: first.targets })
    pass(500)
    one('#text').click()
    one('#new').click()
    expect(log.fresh().targets.map(({ name }) => name)).toEqual(['Some words'])
  })

  test('listens no more after it was stopped', () => {
    log.stop()
    one('#new').click()
    expect(log.events).toHaveLength(2)
  })
})
