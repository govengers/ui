// SwipeRow mounted: what a finger, a Button and the keys do, when the row comes back, and where the focus
// goes. jsdom draws nothing: how it moves and looks was looked at in browsers.
import { beforeEach, describe, expect, test } from 'bun:test'
import { defineComponent, h, nextTick, ref, TransitionGroup } from 'vue'
import { mount, settle, type Mounted } from '../../scripts/test/mount'
import SwipeRow from './SwipeRow.vue'

let view: Mounted
let did: string[]
let told: string[]
const people = ref<string[]>([])
let answer: Promise<unknown> | undefined
beforeEach(() => {
  did = []
  told = []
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
    onRefused: (failure: unknown, side: string) => told.push(`${name} ${side} ${String(failure)}`),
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
    // Out of sight, so nobody comes into it.
    expect(face('Ada').inert).toBe(true)
    // Another press meanwhile is not another call.
    button('Ada', 'Later').click()
    say()
    await settle(1)
    expect([did, state('Ada'), face('Ada').inert]).toEqual([['done Ada'], [undefined, 'false', undefined], false])
  })
})

test('a refusal is told, and nothing is thrown at the page', async () => {
  open()
  answer = Promise.reject(new Error('no'))
  button('Ada', 'Done').click()
  await settle(1)
  expect([told, people.value]).toEqual([['Ada right Error: no'], ['Ada', 'Ben', 'Cleo']])
})
test('somebody else takes the row away under the finger: nothing is done, nothing is thrown', async () => {
  open()
  pull('Ada', 60)
  people.value = ['Ben', 'Cleo']
  await settle(1)
  send(window, 'pointermove', 260)
  send(window, 'pointerup', 260)
  await settle(1)
  expect([did, people.value]).toEqual([[], ['Ben', 'Cleo']])
})
test('a quick flick that is not far enough does nothing: the ground had not said it', async () => {
  open()
  at += 1000
  for (const [type, x] of [['pointerdown', 100], ['pointermove', 160], ['pointerup', 160]] as const) {
    at -= 90
    send(type === 'pointerdown' ? face('Ada') : window, type, x)
  }
  await settle(1)
  expect(did).toEqual([])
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
  test('the focus finds the same action in a row with more links, also when the answer took its time', async () => {
    let say!: () => void
    answer = new Promise<void>((done) => { say = done })
    open()
    const more = row('Ben').querySelector('.ui-swipe-row__content')!
    more.append(...[1, 2].map(() => Object.assign(document.createElement('a'), { href: '#' })))
    button('Ada', 'Done').focus()
    button('Ada', 'Done').click()
    await settle(1)
    expect(document.activeElement === button('Ada', 'Done')).toBe(true)
    people.value = ['Ben', 'Cleo']
    say()
    await settle(1)
    expect(document.activeElement === button('Ben', 'Done')).toBe(true)
  })
  test('the second half of a double click is not for the row that came up, the next press is', async () => {
    open()
    const press = async (name: string, detail: number, timeStamp: number) => {
      const event = new MouseEvent('click', { bubbles: true, detail })
      Object.defineProperty(event, 'timeStamp', { value: timeStamp })
      button(name, 'Done').dispatchEvent(event)
      await settle(1)
    }
    await press('Ada', 1, 50_000)
    // A browser may count anew, because another element is under the pointer now.
    await press('Ben', 1, 50_200)
    expect(did).toEqual(['done Ada'])
    // Whoever works the list off is as quick as that, and means it; the browser still calls it a double click.
    await press('Ben', 2, 50_600)
    expect(did).toEqual(['done Ada', 'done Ben'])
  })
})

describe('behind the three dots', () => {
  const more = (name: string) => button(name, `Actions for ${name}`)
  const opened = () => people.value.filter((name) => row(name).dataset['open'] === 'true')
  test('they come out for one row at a time, and a link in that row stays a link', async () => {
    open()
    more('Ada').click()
    await nextTick()
    expect([opened(), more('Ada').getAttribute('aria-expanded')]).toEqual([['Ada'], 'true'])
    row('Ada').querySelector('a')!.click()
    await nextTick()
    expect([opened(), did]).toEqual([['Ada'], ['open Ada']])
    more('Ben').click()
    await nextTick()
    expect(opened()).toEqual(['Ben'])
    more('Ben').click()
    await nextTick()
    expect(opened()).toEqual([])
  })
  test('they are put away with the press elsewhere, not before: the rows would move under the finger', async () => {
    open()
    more('Ada').click()
    await nextTick()
    send(face('Ben'), 'pointerdown', 10)
    await nextTick()
    expect(opened()).toEqual(['Ada'])
    face('Ben').click()
    await nextTick()
    expect(opened()).toEqual([])
  })
  test('they stay out until the server answered: which one is asked for is seen, the other one is off', async () => {
    let say!: () => void
    answer = new Promise<void>((done) => { say = done })
    open()
    more('Ada').click()
    await nextTick()
    button('Ada', 'Done').click()
    await nextTick()
    face('Ben').click()
    await nextTick()
    expect([row('Ada').dataset['open'], button('Ada', 'Done').getAttribute('aria-busy'), (button('Ada', 'Later') as HTMLButtonElement).disabled]).toEqual(['true', 'true', true])
    say()
    await settle(1)
    expect([row('Ada').dataset['open'], button('Ada', 'Done').getAttribute('aria-busy'), (button('Ada', 'Later') as HTMLButtonElement).disabled]).toEqual([undefined, null, false])
  })
  test('Escape puts them away, with the focus on the dots', async () => {
    open()
    more('Ada').click()
    await nextTick()
    button('Ada', 'Done').focus()
    button('Ada', 'Done').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect([row('Ada').dataset['open'], document.activeElement === more('Ada')]).toEqual([undefined, true])
  })
})
