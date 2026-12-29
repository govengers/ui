// Spotlight mounted: what the person's own press counts as, how Escape, Tab and the arrows walk, where
// the focus goes afterwards, and that a page which renders again does not start a step over.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { ref, type Component } from 'vue'
import { key, mount, settle, wait } from '../../scripts/test/mount'
import type { DriveTarget } from '../agent/types'
import Spotlight from './Spotlight.vue'

const { hasFocus } = document
const { showPopover } = HTMLElement.prototype
beforeEach(() => {
  document.hasFocus = () => true
  // jsdom has no top layer: a popover stays hidden to it, and what is hidden takes no focus.
  HTMLElement.prototype.showPopover = function () { this.removeAttribute('popover') }
})
afterEach(() => {
  document.hasFocus = hasFocus
  HTMLElement.prototype.showPopover = showPopover
  // jsdom moves nothing by itself; a test may have lent it.
  delete (Element.prototype as Partial<Element>).animate
})

function stage(html: string, props: Record<string, unknown>) {
  const page = document.createElement('div')
  page.innerHTML = html
  document.body.append(page)
  const heard: string[] = []
  const more = ref<Record<string, unknown>>(props)
  const on = (name: string) => (value?: unknown) => heard.push(value === undefined ? name : `${name} ${String(value)}`)
  const view = mount(Spotlight as Component, () => ({ text: 'Look here', onActed: on('acted'), onClose: on('close'), onNext: on('next'), onBack: on('back'), onFound: on('found'), ...more.value }))
  const by = (id: string) => page.querySelector<HTMLElement>(`#${id}`)!
  return { heard, more, by, end: () => { view.unmount(); page.remove() } }
}
const bubble = () => document.querySelector<HTMLElement>('.ui-spotlight__bubble')
const target = (field: string): DriveTarget => ({ selector: `#${field}` })

test('a press on the target counts, a press into a field only with a value', async () => {
  const { heard, more, by, end } = stage('<button id="save" type="button">Save</button><input id="name"><button id="other" type="button">Other</button>', { target: target('save') })
  await wait(30)
  by('other').click()
  by('save').click()
  await wait(5)
  expect(heard).toEqual(['found true', 'acted'])
  more.value = { target: target('name') }
  await wait(30)
  by('name').click()
  await wait(5)
  expect(heard.filter(each => each === 'acted')).toHaveLength(1)
  by('name').dispatchEvent(new Event('change', { bubbles: true }))
  await wait(5)
  expect(heard.filter(each => each === 'acted')).toHaveLength(2)
  end()
})

test('a link that is opened in another tab leaves the step where it is', async () => {
  const { heard, by, end } = stage('<a id="order" href="#order">SO-10532</a>', { target: target('order') })
  await wait(30)
  for (const held of ['ctrlKey', 'metaKey', 'shiftKey']) by('order').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, [held]: true }))
  await wait(5)
  expect(heard).toEqual(['found true'])
  by('order').click()
  await wait(5)
  expect(heard).toEqual(['found true', 'acted'])
  end()
})

test('the ring runs close around a control and leaves words without a box some air', async () => {
  const { more, by, end } = stage('<button id="save" type="button">Save</button><header id="head"><h1>Shortages</h1></header>', { target: target('save') })
  for (const id of ['save', 'head']) by(id).getBoundingClientRect = () => ({ left: 100, top: 100, right: 300, bottom: 140, width: 200, height: 40, x: 100, y: 100, toJSON: () => null })
  const ring = () => { const { width, height } = document.querySelector<HTMLElement>('.ui-spotlight__ring')!.style; return `${width} ${height}` }
  await wait(30)
  const close = ring()
  more.value = { target: target('head') }
  await wait(700)
  expect([close, ring()]).toEqual(['204px 44px', '216px 56px'])
  end()
})

test('a button that says it is not ready was not used', async () => {
  const { heard, by, end } = stage('<button id="save" type="button" aria-disabled="true">Save</button>', { target: target('save') })
  await wait(30)
  by('save').click()
  await wait(5)
  expect(heard).toEqual(['found true'])
  end()
})

test('says that the target is not there after a while, and takes that back once it is', async () => {
  const { heard, by, end } = stage('<div id="room"></div>', { target: target('late'), missingText: 'Not here yet' })
  await wait(450)
  expect(heard).toEqual(['found false'])
  expect(bubble()?.textContent).toContain('Not here yet')
  by('room').innerHTML = '<button id="late" type="button">Late</button>'
  await wait(80)
  expect(heard).toEqual(['found false', 'found true'])
  expect(bubble()?.textContent).toContain('Look here')
  end()
})

test('a target that goes takes its ring along; around one that stands it waits for the next', async () => {
  const { more, by, end } = stage('<button id="save" type="button">Save</button><button id="next" type="button">Next</button>', { target: target('save') })
  const ring = () => document.querySelector<HTMLElement>('.ui-spotlight__ring')!.style.visibility
  await wait(30)
  expect(ring()).toBe('visible')
  more.value = { target: target('later') }
  await wait(60)
  expect(ring()).toBe('visible')
  more.value = { target: target('next') }
  await wait(60)
  by('next').remove()
  await wait(40)
  expect(ring()).toBe('hidden')
  end()
})

test('the first Escape is the bubble\'s: nothing under it hears the key', async () => {
  const { heard, by, end } = stage('<button id="save" type="button">Save</button>', { target: target('save') })
  let under = 0
  by('save').addEventListener('keydown', () => { under += 1 })
  await wait(30)
  key(by('save'), 'Escape')
  expect(under).toBe(0)
  expect(heard).toContain('close')
  end()
})

test('where the X of a dialog is asked for, Escape is its key: the dialog hears it, and the step is done', async () => {
  const { heard, by, end } = stage('<button id="x" type="button" data-modal-close>Close</button>', { target: target('x') })
  const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
  let under = 0
  by('x').addEventListener('keydown', () => { under += 1 })
  await wait(30)
  by('x').dispatchEvent(escape)
  await wait(5)
  expect([under, escape.defaultPrevented, heard]).toEqual([1, false, ['found true', 'acted']])
  end()
})

test('Tab goes from the bubble to the target and Shift+Tab back; the arrows are Next and Back', async () => {
  const { heard, by, end } = stage('<a href="#a" id="first">First</a><button id="save" type="button">Save</button>', { target: target('save'), canNext: true, canBack: true, closable: false })
  await wait(30)
  const next = bubble()!.querySelector<HTMLElement>('[data-variant="primary"]')!
  expect(document.activeElement).toBe(next)
  key(next, 'ArrowRight')
  key(next, 'ArrowLeft')
  expect(heard).toEqual(['found true', 'next', 'back'])
  key(next, 'Tab')
  expect(document.activeElement).toBe(by('save'))
  key(by('save'), 'Tab', { shiftKey: true })
  expect(document.activeElement).toBe(next)
  end()
})

test('a hint without a button to go on takes the focus as a whole', async () => {
  const { end } = stage('<button id="save" type="button">Save</button>', { target: target('save') })
  await wait(30)
  expect(document.activeElement).toBe(bubble())
  // It shows so to who works with the keyboard; a pointer has one ring only.
  document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  await settle()
  expect(bubble()!.hasAttribute('data-keys')).toBe(false)
  key(bubble()!, 'Shift')
  await settle()
  expect(bubble()!.hasAttribute('data-keys')).toBe(true)
  end()
})

test('a button that comes with the target takes the focus over from the card', async () => {
  const { more, end } = stage('<div id="room"></div>', { target: target('late') })
  await wait(30)
  // Nothing to be seen yet, so nothing holds the focus.
  expect(document.activeElement).toBe(document.body)
  await wait(450)
  expect(document.activeElement).toBe(bubble())
  more.value = { target: target('late'), canNext: true }
  document.getElementById('room')!.innerHTML = '<button id="late" type="button">Late</button>'
  await wait(400)
  expect(document.activeElement).toBe(bubble()!.querySelector('[data-variant="primary"]'))
  end()
})

test('afterwards the focus is at what was shown last', async () => {
  const { more, by, end } = stage('<button id="save" type="button">Save</button>', { target: target('save') })
  await wait(30)
  more.value = { target: null }
  await settle()
  expect(document.activeElement).toBe(by('save'))
  end()
})

test('the same target in a new object, and other words, do not start the step over', async () => {
  const { heard, more, end } = stage('<button id="save" type="button">Save</button>', { target: target('save'), step: 1, total: 2 })
  await wait(30)
  more.value = { target: target('save'), step: 1, total: 2, text: 'Hier entlang' }
  await wait(30)
  expect(heard).toEqual(['found true'])
  expect(bubble()?.textContent).toContain('Hier entlang')
  end()
})

test('a card that leaves keeps what it said, and the next one says the next thing', async () => {
  const ends: (() => void)[] = []
  Element.prototype.animate = (() => ({ finished: new Promise<void>((resolve) => ends.push(resolve)), cancel: () => undefined, effect: null })) as never
  const { more, end } = stage('<button id="save" type="button">Save</button><button id="send" type="button">Send</button>', { target: target('save'), step: 1, total: 2, canNext: true })
  await wait(30)
  const said = () => [...document.querySelectorAll<HTMLElement>('.ui-spotlight__bubble')].map((card) => [card.querySelector('.ui-spotlight__text')?.textContent, card.textContent?.includes('Step 1 of 2'), card.style.opacity, card.hasAttribute('inert') || card.inert === true])
  expect(said()).toEqual([['Look here', true, '', false]])
  more.value = { target: target('send'), text: 'Then send it', step: 2, total: 2, canNext: true, canBack: true }
  await settle()
  expect(said()).toEqual([['Then send it', false, '0', true], ['Look here', true, '', true]])
  ends.forEach((over) => over())
  await wait(30)
  expect(said()).toEqual([['Then send it', false, '', false]])
  end()
})

test('a value that was given on the way to Next is about the step before', async () => {
  const { heard, more, by, end } = stage('<input id="name"><button id="save" type="button">Save</button>', { target: target('name'), step: 1 })
  await wait(30)
  // A tap on Next: the field is left, and the next step stands there in the same moment.
  by('name').dispatchEvent(new Event('change', { bubbles: true }))
  more.value = { target: target('save'), step: 2 }
  await wait(30)
  expect(heard).not.toContain('acted')
  end()
})

test('a row holds nothing to stop at: Tab goes on behind it, and the focus is on it afterwards', async () => {
  const { more, by, end } = stage('<a href="#a" id="before">Before</a><p id="row">Order 2612-0148</p><button id="after" type="button">After</button>', { target: target('row'), canNext: true, closable: false })
  await wait(30)
  const next = bubble()!.querySelector<HTMLElement>('[data-variant="primary"]')!
  next.focus()
  key(next, 'Tab')
  expect(document.activeElement).toBe(by('after'))
  key(by('after'), 'Tab', { shiftKey: true })
  expect(document.activeElement).toBe(next)
  more.value = { target: null }
  await settle()
  expect(document.activeElement).toBe(by('row'))
  by('row').blur()
  expect(by('row').hasAttribute('tabindex')).toBe(false)
  end()
})

test('Tab goes to what is shown also where a list has given its stop to another row', async () => {
  const { by, end } = stage('<ul><li><button id="first" type="button">Confirm</button></li><li><button id="second" type="button" tabindex="-1">Confirm</button></li></ul><button id="after" type="button">After</button>', { target: target('second'), canNext: true, closable: false })
  await wait(30)
  key(document.activeElement!, 'Tab')
  expect(document.activeElement).toBe(by('second'))
  key(by('second'), 'Tab', { shiftKey: true })
  expect(bubble()!.contains(document.activeElement)).toBe(true)
  end()
})

test('the focus is never lost on the way: the card takes it, and after a closing word it is where the last thing stands', async () => {
  const { more, by, end } = stage('<input id="name"><button id="save" type="button">Save</button>', { target: target('name'), step: 1 })
  await wait(30)
  by('name').focus()
  by('name').blur()
  more.value = { target: target('save'), step: 2, canNext: true }
  await wait(30)
  expect(document.activeElement).toBe(bubble()!.querySelector('[data-variant="primary"]'))
  more.value = { target: null, open: true, canNext: true }
  await wait(30)
  more.value = { target: null, open: false }
  await settle()
  expect(document.activeElement).toBe(by('save'))
  end()
})

test('who uses the target by key goes on by key: the card takes the focus back from the row the page went on to, not from a finger', async () => {
  for (const hand of ['key', 'pointer']) {
    const { more, by, end } = stage('<button id="first" type="button">Confirm</button><button id="second" type="button">Confirm</button><button id="all" type="button">Confirm all</button>', { target: target('first'), step: 1 })
    await wait(30)
    by('first').focus()
    if (hand === 'key') key(by('first'), 'Enter')
    else by('first').dispatchEvent(new Event('pointerdown', { bubbles: true }))
    by('first').click()
    by('second').focus()
    await wait(5)
    more.value = { target: target('all'), step: 2, canNext: true }
    await wait(30)
    expect(document.activeElement).toBe(hand === 'key' ? bubble()!.querySelector('[data-variant="primary"]') : by('second'))
    end()
  }
})

test('after a press of the pointer the first Enter is not for the row the page went on to unseen: it brings the focus to the card', async () => {
  const { more, by, end } = stage('<button id="first" type="button">Confirm</button><button id="second" type="button">Confirm</button><button id="all" type="button">Confirm all</button>', { target: target('first'), step: 1 })
  await wait(30)
  by('first').dispatchEvent(new Event('pointerdown', { bubbles: true }))
  by('first').click()
  by('second').focus()
  more.value = { target: target('all'), step: 2, canNext: true }
  await wait(30)
  const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
  by('second').dispatchEvent(enter)
  expect([enter.defaultPrevented, document.activeElement]).toEqual([true, bubble()!.querySelector('[data-variant="primary"]')])
  // From then on it goes by keys, and a key means what has the focus.
  by('second').focus()
  const again = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
  by('second').dispatchEvent(again)
  expect(again.defaultPrevented).toBe(false)
  end()
})

// The box of a row was ticked by a press, the card asked for something else, and Space took the tick off again.
test('a box to tick is no field one is typing in: the first Space goes to the card, in a text it is a letter', async () => {
  for (const [held, taken] of [['box', true], ['text', false]] as const) {
    const { more, by, end } = stage('<input id="box" type="checkbox"><input id="text" type="text"><button id="save" type="button">Save</button>', { target: target('box'), step: 1 })
    await wait(30)
    by(held).dispatchEvent(new Event('pointerdown', { bubbles: true }))
    by(held).focus()
    more.value = { target: target('save'), step: 2, canNext: true }
    await wait(30)
    const space = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
    by(held).dispatchEvent(space)
    expect([held, space.defaultPrevented, document.activeElement]).toEqual([held, taken, taken ? bubble()!.querySelector('[data-variant="primary"]') : by('text')])
    end()
  }
})

test('a place to read from is none to go on at: the card takes the focus from a new page and from a receipt, not from a control', async () => {
  for (const [held, taken] of [['main', true], ['receipt', true], ['other', false]] as const) {
    const { more, by, end } = stage('<main id="main" tabindex="-1"><button id="save" type="button">Save</button><button id="other" type="button">Other</button><div id="receipt" tabindex="-1">Filed</div></main>', { target: target('save'), step: 1 })
    await wait(30)
    by(held).focus()
    more.value = { target: target('receipt'), step: 2, canNext: true }
    await wait(30)
    expect([held, document.activeElement]).toEqual([held, taken ? bubble()!.querySelector('[data-variant="primary"]') : by(held)])
    end()
  }
})

test('a press on a label counts once, and one that ended the hint counts for nothing', async () => {
  const { heard, more, by, end } = stage('<div id="row"><label id="text" for="box">Paid</label><input id="box" type="checkbox"><button id="save" type="button">Save</button></div>', { target: target('row') })
  await wait(30)
  by('text').click()
  await wait(5)
  expect(heard.filter(each => each === 'acted')).toHaveLength(1)
  by('save').click()
  more.value = { target: null }
  await wait(5)
  expect(heard.filter(each => each === 'acted')).toHaveLength(1)
  end()
})

test('before it can be read no key answers it, and one press of Next is one', async () => {
  const { heard, more, by, end } = stage('<input id="name"><button id="save" type="button">Save</button>', { target: target('name'), step: 1, canNext: true })
  key(by('name'), 'Enter')
  expect(bubble()!.hasAttribute('inert')).toBe(true)
  await wait(30)
  expect(bubble()!.hasAttribute('inert')).toBe(false)
  const next = () => bubble()!.querySelector<HTMLElement>('[data-variant="primary"]')!
  next().click()
  expect(heard).toEqual(['found true', 'next'])
  more.value = { target: target('late'), step: 2, canNext: true }
  await settle()
  next().click()
  expect(heard.filter(each => each === 'next')).toHaveLength(1)
  end()
})

test('on the way to the next place it cannot be reached, and a button in it that is not seen does nothing', async () => {
  const { more, end } = stage('<button id="save" type="button">Save</button>', { target: target('save'), step: 1, canNext: true })
  await wait(30)
  more.value = { target: target('late'), step: 2, canNext: true }
  await settle()
  expect(bubble()!.hasAttribute('inert')).toBe(true)
  await wait(500)
  expect(bubble()!.hasAttribute('inert')).toBe(false)
  end()
})

test('Escape closes the list that is open in its field first, then the card', async () => {
  const { heard, by, end } = stage('<input id="who" role="combobox" aria-expanded="true">', { target: target('who') })
  await wait(30)
  by('who').focus()
  key(by('who'), 'Escape')
  expect(heard).not.toContain('close')
  by('who').setAttribute('aria-expanded', 'false')
  key(by('who'), 'Escape')
  expect(heard).toContain('close')
  end()
})

test('an input that is a button counts when it is pressed; the focus somebody has put on the target stays there', async () => {
  const { heard, by, end } = stage('<input id="send" type="submit" value="Send">', { target: target('send') })
  await settle()
  by('send').focus()
  await wait(30)
  expect(document.activeElement).toBe(by('send'))
  by('send').click()
  await wait(5)
  expect(heard).toContain('acted')
  end()
})

test('the button of the last step says Done by itself', async () => {
  const { end } = stage('<button id="save" type="button">Save</button>', { target: target('save'), step: 3, total: 3, canNext: true })
  await wait(30)
  expect(bubble()!.querySelector('[data-variant="primary"]')!.textContent!.trim()).toBe('Done')
  end()
})

test('of two that stand open Escape takes the later one, then the other', async () => {
  const one = stage('<button id="save" type="button">Save</button>', { target: target('save') })
  await wait(30)
  const two = stage('<button id="send" type="button">Send</button>', { target: target('send') })
  await wait(30)
  key(document.body, 'Escape')
  expect([one.heard.includes('close'), two.heard.includes('close')]).toEqual([false, true])
  two.end()
  key(document.body, 'Escape')
  expect(one.heard).toContain('close')
  one.end()
})

test('Tab passes over what cannot be reached by it', async () => {
  const { by, end } = stage('<div id="tabs"><button id="off" type="button" tabindex="-1">Off</button><button id="on" type="button">On</button></div>', { target: target('tabs'), canNext: true, closable: false })
  await wait(30)
  key(document.activeElement!, 'Tab')
  expect(document.activeElement).toBe(by('on'))
  end()
})

test.each([
  ['in a pane that covers a phone', '<div style="position: fixed"><div style="overflow-y: auto"><button id="far" type="button">Far</button></div></div>'],
  ['on a bar that sticks to the lower edge, once the page has come to it', '<div style="position: sticky; bottom: 0"><button id="far" type="button">Far</button></div>'],
])('what the page moves out of sight again is brought back, until the person scrolls: %s', async (_, html) => {
  const { scrollIntoView, getBoundingClientRect } = HTMLElement.prototype
  const boxAt = (top: number, width: number, height: number) => ({ x: 0, y: top, top, left: 0, width, height, right: width, bottom: top + height }) as DOMRect
  let at = 2000
  let brought = 0
  HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) { return this.id === 'far' ? boxAt(at, 100, 20) : boxAt(0, 390, 700) }
  HTMLElement.prototype.scrollIntoView = () => { brought += 1; at = 300 }
  const size = ['clientHeight', 'clientWidth'].map((name) => [name, Object.getOwnPropertyDescriptor(document.documentElement, name)] as const)
  for (const [name] of size) Object.defineProperty(document.documentElement, name, { value: name === 'clientWidth' ? 390 : 700, configurable: true })
  try {
    const { end } = stage(html, { target: target('far') })
    await wait(60)
    expect(brought).toBe(1)
    // The list goes to its end a moment later.
    at = 1500
    await wait(260)
    expect([brought, at]).toEqual([2, 300])
    window.dispatchEvent(new Event('wheel'))
    at = 1500
    await wait(260)
    expect(brought).toBe(2)
    end()
  } finally {
    Object.assign(HTMLElement.prototype, { scrollIntoView, getBoundingClientRect })
    for (const [name, was] of size) { if (was) Object.defineProperty(document.documentElement, name, was); else Reflect.deleteProperty(document.documentElement, name) }
  }
})

test('in a list that sticks beside a text the list scrolls, never the page under it', async () => {
  const { scrollIntoView, scrollBy, getBoundingClientRect } = HTMLElement.prototype
  const boxAt = (top: number, height: number) => ({ x: 0, y: top, top, left: 0, width: 300, height, right: 300, bottom: top + height }) as DOMRect
  const moved: string[] = []
  HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) { return this.id === 'last' ? boxAt(520, 120) : this.id === 'beside' ? boxAt(120, 560) : boxAt(120, 520) }
  HTMLElement.prototype.scrollIntoView = () => { moved.push('page') }
  HTMLElement.prototype.scrollBy = function (this: HTMLElement, by?: ScrollToOptions | number) { moved.push(`${this.id} ${typeof by === 'object' ? by.top : by}`) }
  const size = ['clientHeight', 'clientWidth'].map((name) => [name, Object.getOwnPropertyDescriptor(document.documentElement, name)] as const)
  for (const [name] of size) Object.defineProperty(document.documentElement, name, { value: name === 'clientWidth' ? 1280 : 764, configurable: true })
  const html = '<div id="beside" style="position: sticky; top: 0"><div id="list" style="overflow-y: auto"><button id="last" type="button">Roof</button></div></div>'
  try {
    // All of it is there and nothing left to scroll: it stays as it is.
    const whole = stage(html, { target: target('last') })
    await wait(260)
    whole.end()
    expect(moved).toEqual([])
    const long = stage(html, { target: null })
    Object.defineProperty(long.by('list'), 'scrollHeight', { value: 900 })
    long.more.value = { target: target('last') }
    await wait(60)
    long.end()
    expect(moved).toEqual(['list 200'])
  } finally {
    Object.assign(HTMLElement.prototype, { scrollIntoView, scrollBy, getBoundingClientRect })
    for (const [name, was] of size) { if (was) Object.defineProperty(document.documentElement, name, was); else Reflect.deleteProperty(document.documentElement, name) }
  }
})

test('an answer to a request leaves all of its terms bright, not the button alone', async () => {
  const { getBoundingClientRect } = HTMLElement.prototype
  const boxAt = (top: number, height: number) => ({ x: 20, y: top, top, left: 20, width: 300, height, right: 320, bottom: top + height }) as DOMRect
  HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) { return this.id === 'yes' ? boxAt(500, 40) : this.matches('.ui-decision-card') ? boxAt(300, 260) : boxAt(0, 700) }
  try {
    const { end } = stage('<div class="ui-decision-card"><p>1,840.00 EUR</p><button id="yes" type="button">Approve</button></div>', { target: target('yes') })
    await wait(60)
    expect(document.querySelector<HTMLElement>('.ui-spotlight__light')!.style.height).toBe('260px')
    end()
  } finally {
    Object.assign(HTMLElement.prototype, { getBoundingClientRect })
  }
})
