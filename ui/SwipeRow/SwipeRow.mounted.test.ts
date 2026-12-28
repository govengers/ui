// SwipeRow mounted: what a finger, a Button and the keys do, when the row comes back, and where the focus
// goes. jsdom draws nothing: how it moves and looks was looked at in browsers.
import { beforeEach, describe, expect, test } from 'bun:test'
import { defineComponent, h, nextTick, ref, TransitionGroup } from 'vue'
import { mount, settle, type Mounted } from '../../scripts/test/mount'
import SwipeRow from './SwipeRow.vue'

let view: Mounted
let did: string[]
const people = ref<string[]>([])
let answer: Promise<unknown> | undefined
beforeEach(() => {
  did = []
  answer = undefined
  people.value = ['Ada', 'Ben', 'Cleo']
})
function open(only?: 'right'): void {
  const take = (what: string, name: string) => () => {
    did.push(`${what} ${name}`)
    if (answer) return answer
    people.value = people.value.filter((other) => other !== name)
  }
  view = mount(defineComponent(() => () => h(TransitionGroup, { tag: 'ul', css: false }, () => people.value.map((name) => h(SwipeRow, {
    key: name, label: name, right: { label: 'Done', icon: 'check', action: 'finishItem', run: take('done', name) },
    left: only ? undefined : { label: 'Later', icon: 'clock', run: take('later', name) },
  }, { default: () => h('a', { href: '#', onClick: () => did.push(`open ${name}`) }, name), end: () => '17:42' })))))
  for (const face of view.root.querySelectorAll('.ui-swipe-row__face')) Object.defineProperty(face, 'offsetWidth', { value: 300 })
}
const row = (name: string) => [...view.root.querySelectorAll<HTMLElement>('.ui-swipe-row')].find((found) => found.querySelector('a')!.textContent === name)!
const face = (name: string) => row(name).querySelector<HTMLElement>('.ui-swipe-row__face')!
const button = (name: string, label: string) => row(name).querySelector<HTMLElement>(`[aria-label="${label}"]`)!
let at = 1000
function send(target: EventTarget, type: string, x: number, init: PointerEventInit = {}): void {
  at += 100
  const event = new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, pointerType: 'touch', clientX: x, clientY: 20, ...init })
  Object.defineProperty(event, 'timeStamp', { value: at })
  target.dispatchEvent(event)
}
/** A slow pull, so that only the way counts, not the speed. */
function pull(name: string, by: number, init: PointerEventInit = {}): void {
  send(face(name), 'pointerdown', 100, init)
  for (const part of [0.5, 1, 1]) send(window, 'pointermove', 100 + by * part, init)
}
const state = (name: string) => { const { side, far, gone } = row(name).dataset; return [side, far, gone] }

describe('by finger', () => {
  test('far enough to the right it is done, to the left it is for later, and it says so before', async () => {
    open()
    pull('Ada', 60)
    expect(state('Ada')).toEqual(['right', 'false', undefined])
    send(window, 'pointermove', 220)
    expect(state('Ada')).toEqual(['right', 'true', undefined])
    send(window, 'pointerup', 220)
    pull('Ben', -140)
    expect(state('Ben')).toEqual(['left', 'true', undefined])
    send(window, 'pointerup', -40)
    await settle(1)
    expect([did, people.value]).toEqual([['done Ada', 'later Ben'], ['Cleo']])
  })
  test('let go before, it comes back and nothing was done; a mouse pulls nothing', async () => {
    open()
    pull('Ada', 60)
    send(window, 'pointerup', 160)
    await settle(1)
    expect([did, state('Ada')]).toEqual([[], [undefined, 'false', undefined]])
    pull('Ada', 200, { pointerType: 'mouse' })
    send(window, 'pointerup', 300, { pointerType: 'mouse' })
    await settle(1)
    expect(did).toEqual([])
  })
  test('a way without an action is left to the page', async () => {
    open('right')
    pull('Ada', -200)
    expect(state('Ada')).toEqual([undefined, undefined, undefined])
    send(window, 'pointerup', -100)
    await settle(1)
    expect(did).toEqual([])
  })
  test('mirrored where one reads from right to left', async () => {
    open()
    view.root.style.direction = 'rtl'
    for (const element of view.root.querySelectorAll<HTMLElement>('.ui-swipe-row__face')) element.style.direction = 'rtl'
    pull('Ada', -140)
    send(window, 'pointerup', -40)
    await settle(1)
    expect(did).toEqual(['done Ada'])
  })
  test('it stays aside until the server answered, and comes back when it is still in the list', async () => {
    let say!: () => void
    answer = new Promise<void>((done) => { say = done })
    open()
    pull('Ada', 200)
    send(window, 'pointerup', 300)
    await settle(1)
    expect(state('Ada')).toEqual(['right', 'true', ''])
    // Another press meanwhile is not another call.
    button('Ada', 'Later').click()
    say()
    await settle(1)
    expect([did, state('Ada')]).toEqual([['done Ada'], [undefined, 'false', undefined]])
  })
})

describe('by Button', () => {
  test('the same two, in a group that names the row, and the focus goes to the same one of the next row', async () => {
    open()
    const group = row('Ada').querySelector('[role="group"]')!
    expect([group.getAttribute('aria-label'), [...group.querySelectorAll('button')].map((found) => [found.getAttribute('aria-label'), found.dataset['action']])]).toEqual(['Actions for Ada', [['Later', undefined], ['Done', 'finishItem']]])
    button('Ada', 'Done').focus()
    button('Ada', 'Done').click()
    await settle()
    expect(did).toEqual(['done Ada'])
    expect(document.activeElement?.closest('[role="group"]')?.getAttribute('aria-label')).toBe('Actions for Ben')
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Done')
  })
  test('the second half of a double click is not for the row that came up', async () => {
    open()
    button('Ada', 'Done').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    await settle(1)
    button('Ben', 'Done').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }))
    await settle(1)
    expect(did).toEqual(['done Ada'])
  })
})

describe('behind the three dots', () => {
  const more = (name: string) => button(name, `Actions for ${name}`)
  test('they come out, a press on the row brings it back and opens nothing, a press elsewhere, too', async () => {
    open()
    more('Ada').click()
    await nextTick()
    expect([row('Ada').dataset['open'], more('Ada').getAttribute('aria-expanded')]).toEqual(['true', 'true'])
    row('Ada').querySelector('a')!.click()
    await nextTick()
    expect([row('Ada').dataset['open'], did]).toEqual([undefined, []])
    row('Ada').querySelector('a')!.click()
    expect(did).toEqual(['open Ada'])
    more('Ada').click()
    await nextTick()
    send(face('Ben'), 'pointerdown', 10)
    await nextTick()
    expect(row('Ada').dataset['open']).toBeUndefined()
  })
  test('Escape brings the row back, with the focus on the dots', async () => {
    open()
    more('Ada').click()
    await nextTick()
    button('Ada', 'Done').focus()
    button('Ada', 'Done').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect([row('Ada').dataset['open'], document.activeElement === more('Ada')]).toEqual([undefined, true])
  })
})
