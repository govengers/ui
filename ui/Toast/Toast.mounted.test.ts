// Toast mounted: when the time of a toast runs and when it stands, those that wait, the keyboard, a
// finger, a dialog, and what a screen reader hears. The clock is fake; a toast that leaves is asserted
// after its fade, for TransitionGroup keeps it until then.
import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from 'bun:test'
import { h, nextTick, ref } from 'vue'
import { key, mount, type Mounted } from '../../scripts/test/mount'
import Dialog from '../Dialog/Dialog.vue'
import Toast from './Toast.vue'
import { dismiss, toast, toasts, type ToastOptions } from './toast'

// jsdom hides every closed popover, and knows no open one.
beforeAll(() => {
  const style = document.createElement('style')
  style.textContent = '.ui-toast { display: flex; }'
  document.head.append(style)
})
let view: Mounted
beforeEach(() => {
  jest.useFakeTimers()
  view = mount(Toast)
})
afterEach(() => {
  // What jsdom began on the fake clock has to end on it.
  jest.advanceTimersByTime(100)
  jest.useRealTimers()
})

/** Lets Vue render, runs the clock, then lets a leave finish: two animation frames. */
async function pass(ms = 0): Promise<void> {
  await nextTick()
  jest.advanceTimersByTime(ms)
  for (let round = 0; round < 3; round++) {
    await nextTick()
    jest.advanceTimersByTime(20)
  }
  await nextTick()
}
async function said(...all: ToastOptions[]): Promise<void> {
  for (const options of all) toast(options)
  await pass()
}
const undo = (run = (): void => undefined) => ({ label: 'Undo', run })
const items = () => [...document.querySelectorAll<HTMLElement>('.ui-toast__item')]
const messages = () => items().map((item) => item.querySelector('.ui-toast__message')?.textContent)
const itemOf = (message: string) => items().find((item) => item.querySelector('.ui-toast__message')?.textContent === message)!
const closeOf = (message: string) => itemOf(message).querySelector<HTMLButtonElement>('.ui-toast__close')!
const button = (text: string) => [...document.querySelectorAll<HTMLButtonElement>('.ui-toast button')].find((one) => one.textContent!.trim() === text)!
/** A click as a key makes it (detail 0) or a pointer (detail 1). */
const press = (target: Element, detail = 0) => target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail }))
const point = (target: EventTarget, type: string, init: PointerEventInit = {}) => target.dispatchEvent(new PointerEvent(type, { bubbles: !/enter|leave/.test(type), cancelable: true, pointerId: 1, isPrimary: true, ...init }))
const host = () => document.querySelector<HTMLElement>('.ui-toast')!
const heard = (role: string) => document.querySelector(`.ui-visually-hidden[role="${role}"]`)!.textContent
/** A control of the page with the focus, as before every press. */
function onPage(): HTMLButtonElement {
  const control = document.createElement('button')
  view.root.prepend(control)
  control.focus()
  return control
}

test('words of the message lead to what it is about, and the toast stays', async () => {
  await said({ message: 'Filed in Sites / North', link: { text: 'Sites / North', to: '/library/north' }, action: undo() })
  const link = itemOf('Filed in Sites / North').querySelector('a')!
  expect([link.textContent, link.getAttribute('href')]).toEqual(['Sites / North', '/library/north'])
  press(link)
  await pass(400)
  expect(messages()).toEqual(['Filed in Sites / North'])
  await said({ message: 'Said without it', link: { text: 'somewhere else', to: '/' } })
  expect(itemOf('Said without it').querySelector('a')).toBeNull()
})

describe('the time it has', () => {
  test('is five seconds, then it goes', async () => {
    await said({ message: 'Saved' })
    await pass(4700)
    expect(messages()).toEqual(['Saved'])
    await pass(400)
    expect(messages()).toEqual([])
  })
  test('runs for each of them on its own', async () => {
    await said({ message: 'A' })
    await pass(3000)
    await said({ message: 'B' })
    await pass(2000)
    expect(messages()).toEqual(['B'])
    await pass(3000)
    expect(messages()).toEqual([])
  })
  test('stands under a mouse, not after a finger', async () => {
    await said({ message: 'Saved' })
    point(host(), 'pointerenter', { pointerType: 'mouse' })
    await pass(60_000)
    expect(messages()).toEqual(['Saved'])
    point(host(), 'pointerleave', { pointerType: 'mouse' })
    await pass(4500)
    expect(messages()).toEqual(['Saved'])
    point(host(), 'pointerenter', { pointerType: 'touch' })
    await pass(600)
    expect(messages()).toEqual([])
  })
  test('stands while the focus is inside', async () => {
    await said({ message: 'Saved' })
    closeOf('Saved').focus()
    await pass(60_000)
    expect(messages()).toEqual(['Saved'])
    closeOf('Saved').blur()
    await pass(5100)
    expect(messages()).toEqual([])
  })
  test('stands in a tab nobody sees', async () => {
    await said({ message: 'Saved' })
    const hidden = (is: boolean): void => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: is })
      document.dispatchEvent(new Event('visibilitychange'))
    }
    try {
      hidden(true)
      await pass(60_000)
      expect(messages()).toEqual(['Saved'])
      hidden(false)
      await pass(5100)
      expect(messages()).toEqual([])
    } finally {
      delete (document as unknown as Record<string, unknown>)['hidden']
    }
  })
  test('begins anew with news in its place', async () => {
    toast({ key: 'export', message: 'Exporting', busy: true })
    await pass(60_000)
    const before = itemOf('Exporting')
    toast({ key: 'export', message: 'The export is ready', variant: 'success' })
    await pass(4500)
    expect(itemOf('The export is ready')).toBe(before)
    await pass(600)
    expect(messages()).toEqual([])
  })
})

describe('more than fit', () => {
  const four: ToastOptions[] = ['A', 'B', 'C', 'D'].map((id) => ({ message: `${id} archived`, action: undo() }))
  test('wait and are counted; one that closes lets one in', async () => {
    await said(...four)
    expect(messages()).toEqual(['B archived', 'C archived', 'D archived'])
    expect(button('1 more').getAttribute('aria-expanded')).toBe('false')
    press(closeOf('C archived'), 1)
    await pass()
    expect(messages()).toEqual(['A archived', 'B archived', 'D archived'])
    expect(document.querySelector('.ui-toast__more')).toBeNull()
  })
  test('lose no time while they wait', async () => {
    await said({ message: 'Saved' }, ...four.slice(0, 3))
    expect(messages()).not.toContain('Saved')
    await pass(60_000)
    press(closeOf('A archived'), 1)
    await pass(4500)
    expect(messages()).toContain('Saved')
    await pass(600)
    expect(messages()).not.toContain('Saved')
  })
  test('come when they are asked for, and close together', async () => {
    const control = onPage()
    await said(...four)
    button('1 more').focus()
    press(button('1 more'))
    await pass()
    expect([messages().length, button('Show fewer').getAttribute('aria-expanded')]).toEqual([4, 'true'])
    press(button('Close all'))
    await pass()
    expect([toasts.length, messages()]).toEqual([0, []])
    expect(document.activeElement).toBe(control)
  })
  test('take the row that was pressed with them, from where it stood; with reduced motion it is there at once', async () => {
    const ways: unknown[] = []
    // Four of them reach 90px higher than three.
    const measure = Element.prototype.getBoundingClientRect
    Element.prototype.getBoundingClientRect = function (this: Element) {
      return this.matches('.ui-toast__more') ? { top: 600 - 90 * items().length } as DOMRect : measure.call(this)
    }
    Element.prototype.animate = function (this: Element, frames: unknown) { if (this.matches('.ui-toast__more')) ways.push(frames) } as never
    const root = document.documentElement.style
    try {
      root.setProperty('--ui-motion', '1')
      await said(...four)
      press(button('1 more'))
      await pass()
      expect(ways).toEqual([[{ translate: '0 90px' }, { translate: '0 0' }]])
      root.setProperty('--ui-motion', '0')
      press(button('Show fewer'))
      await pass()
      expect(ways).toHaveLength(1)
    } finally {
      root.removeProperty('--ui-motion')
      Element.prototype.getBoundingClientRect = measure
      delete (Element.prototype as { animate?: unknown }).animate
    }
  })
})

test('where they are high fewer are on the screen, the newest always, and three again once those have gone', async () => {
  const high = (value: number): void => {
    Object.defineProperty(host(), 'offsetHeight', { configurable: true, value })
    window.dispatchEvent(new Event('resize'))
  }
  await said(...['A', 'B', 'C'].map((message) => ({ message, variant: 'danger' as const })))
  high(window.innerHeight * 0.7)
  await pass()
  expect([messages(), button('1 more') !== undefined]).toEqual([['B', 'C'], true])
  high(100)
  press(button('Close all'))
  await pass()
  await said(...['D', 'E', 'F'].map((message) => ({ message })))
  expect(messages()).toEqual(['D', 'E', 'F'])
})

describe('its action', () => {
  test('runs once, however often it is pressed on its way out', async () => {
    let runs = 0
    await said({ message: 'Archived', action: undo(() => { runs += 1 }) })
    const pressed = button('Undo')
    press(pressed)
    await nextTick()
    expect(itemOf('Archived').hasAttribute('inert')).toBe(true)
    press(pressed)
    expect(runs).toBe(1)
    await pass()
    expect(messages()).toEqual([])
  })
  test('and the X take a double click as one press: Redo stands where Undo stood', async () => {
    let redone = 0
    const click = (target: Element, detail: number, at: number) => target.dispatchEvent(Object.defineProperty(new MouseEvent('click', { bubbles: true, detail }), 'timeStamp', { value: at }))
    await said({ message: 'Archived', action: undo(() => void toast({ message: 'Undone', action: { label: 'Redo', run: () => { redone += 1 } } })) }, { message: 'Not sent', variant: 'danger' })
    click(button('Undo'), 1, 1000)
    await nextTick()
    click(button('Redo'), 2, 1150)
    click(closeOf('Not sent'), 3, 1300)
    expect([redone, messages()]).toEqual([0, ['Archived', 'Not sent', 'Undone']])
    // Quick, and meant.
    click(closeOf('Not sent'), 4, 1600)
    await pass()
    expect(messages()).toEqual(['Undone'])
  })
  test('that came after the last press is not pressed half a second later, also where a phone counts each tap as a first one', async () => {
    let redone = 0
    const at = performance.now()
    const tap = (target: Element, after: number) => target.dispatchEvent(Object.defineProperty(new MouseEvent('click', { bubbles: true, detail: 1 }), 'timeStamp', { value: at + after }))
    await said({ key: 'undo', message: 'Archived', action: undo(() => void toast({ key: 'undo', message: 'Undone', action: { label: 'Redo', run: () => { redone += 1 } } })) })
    tap(button('Undo'), -100)
    await pass()
    tap(button('Redo'), 300)
    expect(redone).toBe(0)
    tap(button('Redo'), 900)
    expect(redone).toBe(1)
  })
  test('is one double click also when it is a slow one and another toast slid under it', async () => {
    const at = performance.now()
    const tap = (target: Element, after: number, detail: number) => target.dispatchEvent(Object.defineProperty(new MouseEvent('click', { bubbles: true, detail, clientX: 340, clientY: 700 }), 'timeStamp', { value: at + after }))
    await said({ message: 'Not sent', variant: 'danger' }, { message: 'Not read', variant: 'danger' })
    tap(closeOf('Not read'), 1000, 1)
    await pass()
    tap(closeOf('Not sent'), 1300, 2)
    await pass()
    expect(messages()).toEqual(['Not sent'])
  })
  test('is one tap for the toast that slides into the place of the closed one, and another tap elsewhere is one of its own', async () => {
    const at = performance.now()
    const tap = (target: Element, after: number, y: number) => target.dispatchEvent(Object.defineProperty(new MouseEvent('click', { bubbles: true, detail: 1, clientX: 340, clientY: y }), 'timeStamp', { value: at + after }))
    await said({ message: 'Not sent', variant: 'danger' }, { message: 'Not read', variant: 'danger' })
    tap(closeOf('Not read'), 1000, 700)
    await pass()
    tap(closeOf('Not sent'), 1200, 702)
    await pass()
    expect(messages()).toEqual(['Not sent'])
    tap(closeOf('Not sent'), 1900, 702)
    await pass()
    expect(messages()).toEqual([])
  })
  test('gives the focus back to the page, not to the next toast', async () => {
    const control = onPage()
    await said({ message: 'Not sent', variant: 'danger' }, { message: 'Archived', action: undo() })
    button('Undo').focus()
    press(button('Undo'))
    expect(document.activeElement).toBe(control)
  })
})

describe('the keyboard', () => {
  test('F6 goes to the newest that offers something and back, also out of a field', async () => {
    const field = document.createElement('input')
    view.root.prepend(field)
    field.focus()
    expect(key(field, 'F6').defaultPrevented).toBe(false)
    await said({ message: 'A archived', action: undo() }, { message: 'Saved' })
    expect(key(field, 'F6').defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(button('Undo'))
    key(document.activeElement!, 'F6')
    expect(document.activeElement).toBe(field)
  })
  test('F6 finds the action also where there was no room for it, and hides the others again on the way back', async () => {
    const control = onPage()
    await said({ message: 'Archived', action: undo() }, ...['Rent', 'Phone', 'Fuel'].map((name): ToastOptions => ({ message: `${name} not read`, variant: 'danger' })))
    expect(messages()).not.toContain('Archived')
    key(control, 'F6')
    await pass()
    expect(document.activeElement).toBe(button('Undo'))
    key(button('Undo'), 'Escape')
    await pass()
    expect([document.activeElement === control, messages().length]).toEqual([true, 3])
  })
  test('what the focused button does has changed: the toast itself has the focus, and Enter does nothing nobody has read', async () => {
    onPage()
    await said({ key: 'undo', message: 'A archived', action: undo() })
    button('Undo').focus()
    const same = undo()
    await said({ key: 'undo', message: 'B archived', action: same })
    expect(document.activeElement).toBe(itemOf('B archived'))
    button('Undo').focus()
    await said({ key: 'undo', message: 'B archived', detail: 'and its 3 pages', action: same })
    expect(document.activeElement).toBe(itemOf('B archived'))
  })
  test('Escape goes back and closes nothing', async () => {
    const control = onPage()
    await said({ message: 'Archived', action: undo() })
    key(control, 'F6')
    expect(document.activeElement).toBe(button('Undo'))
    const escape = key(document.activeElement!, 'Escape')
    expect([escape.defaultPrevented, document.activeElement === control, messages()]).toEqual([true, true, ['Archived']])
  })
  test('closing goes on to the next toast itself, where Enter closes nothing, and from the last one back', async () => {
    const control = onPage()
    await said({ message: 'A', variant: 'danger' }, { message: 'B', variant: 'danger' })
    closeOf('A').focus()
    press(closeOf('A'))
    expect(document.activeElement).toBe(itemOf('B'))
    // Enter is still down.
    expect(key(document.activeElement!, 'Enter', { repeat: true }).defaultPrevented).toBe(true)
    key(document.activeElement!, 'Tab')
    await pass()
    closeOf('B').focus()
    expect(itemOf('B').hasAttribute('tabindex')).toBe(false)
    press(closeOf('B'))
    expect(document.activeElement).toBe(control)
  })
  test('a pointer gives the focus back at once, and the time of the others runs', async () => {
    const control = onPage()
    await said({ message: 'A' }, { message: 'B' })
    closeOf('A').focus()
    press(closeOf('A'), 1)
    expect(document.activeElement).toBe(control)
    await pass(5100)
    expect(messages()).toEqual([])
  })
  test('one that goes by itself does not take the focus with it', async () => {
    const control = onPage()
    const id = toast({ message: 'December closes at 18:00', variant: 'warning' })
    await pass()
    closeOf('December closes at 18:00').focus()
    dismiss(id)
    await pass()
    expect(document.activeElement).toBe(control)
  })
})

describe('a finger', () => {
  const drag = async (item: HTMLElement, by: number) => {
    Object.defineProperty(item, 'offsetWidth', { configurable: true, value: 358 })
    point(item, 'pointerdown', { pointerType: 'touch', clientX: 100, clientY: 700 })
    point(window, 'pointermove', { pointerType: 'touch', clientX: 100 + by / 2, clientY: 702 })
    point(window, 'pointermove', { pointerType: 'touch', clientX: 100 + by, clientY: 702 })
  }
  test('pushes it off the screen, or lets go and it stays', async () => {
    await said({ message: 'Not sent', variant: 'danger' })
    const item = itemOf('Not sent')
    await drag(item, 60)
    expect(item.style.translate).toMatch(/^52px/)
    jest.advanceTimersByTime(400)
    point(window, 'pointerup', { pointerType: 'touch', clientX: 160, clientY: 702 })
    await pass()
    expect([messages(), item.style.translate]).toEqual([['Not sent'], ''])
    await drag(item, 200)
    point(window, 'pointerup', { pointerType: 'touch', clientX: 300, clientY: 702 })
    expect(item.dataset['gone']).toBe('right')
    await pass()
    expect(messages()).toEqual([])
  })
  test('does not push away what came under it meanwhile: the export is ready', async () => {
    await said({ key: 'export', message: 'Exporting', busy: true })
    await drag(itemOf('Exporting'), 200)
    await said({ key: 'export', message: 'The export is ready', action: { label: 'Download', run: () => undefined } })
    point(window, 'pointerup', { pointerType: 'touch', clientX: 300, clientY: 702 })
    await pass()
    expect([messages(), itemOf('The export is ready').style.translate]).toEqual([['The export is ready'], ''])
  })
  test('that rests on it holds its time', async () => {
    await said({ message: 'Saved' })
    point(itemOf('Saved'), 'pointerdown', { pointerType: 'touch' })
    await pass(60_000)
    expect(messages()).toEqual(['Saved'])
    point(window, 'pointerup', { pointerType: 'touch' })
    await pass(5100)
    expect(messages()).toEqual([])
  })
})

describe('a screen reader', () => {
  test('hears the words and the way to the button, an error at once, and does not find them twice', async () => {
    await said({ message: 'Archived', action: undo() }, { message: 'Not sent', detail: 'The server does not answer.', variant: 'danger' })
    expect(heard('status')).toBe('')
    await pass(100)
    expect(heard('status')).toBe('Archived. Undo: F6.')
    expect(heard('alert')).toBe('Not sent. The server does not answer.')
    await pass(5000)
    expect([heard('status'), heard('alert')]).toEqual(['', ''])
    expect(host().getAttribute('aria-label')).toBe('Notifications')
    expect(document.getElementById(itemOf('Not sent').getAttribute('aria-labelledby')!)?.textContent).toBe('Not sent')
  })
  test('does not hear what is over before it was said', async () => {
    toast({ key: 'send', message: 'Not sent', variant: 'danger' })
    await nextTick()
    toast({ key: 'send', message: 'Sent' })
    await pass(150)
    expect([heard('alert'), heard('status')]).toEqual(['', 'Sent.'])
  })
  test('hears news in the place of an old one', async () => {
    toast({ key: 'export', message: 'Exporting', busy: true })
    await pass(200)
    toast({ key: 'export', message: 'The export is ready' })
    await pass(200)
    expect(heard('status')).toContain('The export is ready.')
  })
})

test('while a dialog is open it stands inside, stays there for the keyboard, and comes out with it', async () => {
  const open = ref(true)
  const page = mount(() => h(Dialog, { modelValue: open.value, 'onUpdate:modelValue': (to: boolean) => (open.value = to), title: 'Invoice' }, () => h('input')))
  await said({ message: 'Link copied' })
  const dialog = page.root.querySelector('dialog')!
  expect(dialog.contains(itemOf('Link copied'))).toBe(true)
  key(dialog.querySelector('input')!, 'F6')
  key(document.activeElement!, 'Escape')
  expect(open.value).toBe(true)
  open.value = false
  await pass()
  expect([dialog.contains(host()), messages()]).toEqual([false, ['Link copied']])
})

test('it stands above the buttons that rest at the end of a form, not above a bar with nothing to save', async () => {
  const at = (element: Element, top: number, bottom: number): void => void (element.getBoundingClientRect = () => ({ left: 16, right: 374, top, bottom, width: 358, height: bottom - top }) as DOMRect)
  const bar = document.createElement('div')
  bar.className = 'ui-action-bar'
  bar.dataset['state'] = 'clean'
  view.root.append(bar)
  at(bar, 700, 760)
  at(host(), 680, 744)
  const rest = () => host().style.getPropertyValue('--ui-toast-rest')
  await said({ message: 'A', variant: 'danger' })
  expect(rest()).toBe('0px')
  bar.dataset['state'] = 'dirty'
  document.dispatchEvent(new Event('scrollend'))
  expect(rest()).toBe('44px')
  // Lifted, and asked again: it counts from where it would stand.
  at(host(), 636, 700)
  document.dispatchEvent(new Event('scrollend'))
  expect(rest()).toBe('44px')
  at(bar, 900, 960)
  document.dispatchEvent(new Event('scrollend'))
  expect(rest()).toBe('0px')
  bar.className = 'ui-pane-foot'
  at(bar, 700, 760)
  at(host(), 680, 744)
  document.dispatchEvent(new Event('scrollend'))
  expect(rest()).toBe('44px')
  // The foot of a record beside its list.
  bar.className = 'ui-dialog__foot'
  document.dispatchEvent(new Event('scrollend'))
  expect(rest()).toBe('0px')
  bar.parentElement!.classList.add('ui-detail-beside')
  document.dispatchEvent(new Event('scrollend'))
  expect(rest()).toBe('44px')
  bar.parentElement!.classList.remove('ui-detail-beside')
})

test.each([['the field somebody writes a message in', 'ui-composer'], ['what can be done with the ticked rows', 'ui-selection-bar'], ['what can be done with the ticked entries', 'ui-item-list__bar']])('it stands above %s', async (_, name) => {
  const at = (element: Element, top: number, bottom: number): void => void (element.getBoundingClientRect = () => ({ left: 16, right: 374, top, bottom, width: 358, height: bottom - top }) as DOMRect)
  const field = document.createElement('div')
  field.className = name
  view.root.append(field)
  at(field, 774, 828)
  at(host(), 764, 828)
  await said({ message: 'A', variant: 'danger' })
  expect(host().style.getPropertyValue('--ui-toast-rest')).toBe('54px')
  // So does the way from change to change under a comparison.
  field.className = 'ui-diff__bar'
  at(field, 754, 828)
  at(host(), 710, 774)
  document.dispatchEvent(new Event('scrollend'))
  expect(host().style.getPropertyValue('--ui-toast-rest')).toBe('74px')
})

test.each([['takes no press any more', (bar: Element) => bar.toggleAttribute('inert', true)], ['is in a Transition that ends', (bar: Element) => bar.classList.add('ui-item-list-bar-leave-active')]])('a bar that %s keeps no room under it: it comes in where it will stay', async (_, leave) => {
  const at = (element: Element, top: number, bottom: number): void => void (element.getBoundingClientRect = () => ({ left: 16, right: 374, top, bottom, width: 358, height: bottom - top }) as DOMRect)
  const bar = document.createElement('div')
  bar.className = 'ui-selection-bar'
  view.root.append(bar)
  at(bar, 710, 828)
  at(host(), 764, 828)
  leave(bar)
  await said({ message: 'Payment recorded', action: { label: 'Undo', run: () => undefined } })
  expect(host().style.getPropertyValue('--ui-toast-rest')).toBe('0px')
})

test('it stands above a bar a page has of its own, once that says so', async () => {
  const at = (element: Element, top: number, bottom: number): void => void (element.getBoundingClientRect = () => ({ left: 16, right: 374, top, bottom, width: 358, height: bottom - top }) as DOMRect)
  const rest = (): string => host().style.getPropertyValue('--ui-toast-rest')
  const bar = document.createElement('footer')
  view.root.append(bar)
  at(bar, 774, 828)
  at(host(), 764, 828)
  await said({ message: 'A', variant: 'danger' })
  expect(rest()).toBe('0px')
  bar.dataset['toastsAbove'] = ''
  document.dispatchEvent(new Event('scrollend'))
  expect(rest()).toBe('54px')
})

test('buttons that come under it while it stands there, with another page, are not covered', async () => {
  const box = (top: number) => ({ left: 16, right: 374, top, bottom: top + 64, width: 358, height: 64 }) as DOMRect
  const rest = () => parseFloat(host().style.getPropertyValue('--ui-toast-rest'))
  await said({ message: 'A', variant: 'danger' })
  host().getBoundingClientRect = () => box(680 - rest())
  const bar = document.createElement('div')
  bar.className = 'ui-action-bar'
  bar.getBoundingClientRect = () => box(700)
  view.root.append(bar)
  await pass(50)
  expect(rest()).toBe(44)
  bar.dataset['state'] = 'saved'
  await pass(50)
  expect(rest()).toBe(0)
})

test('on its way it is not measured, or it would be lifted twice; it asks again when it has arrived', async () => {
  const at = (element: Element, top: number, bottom: number): void => void (element.getBoundingClientRect = () => ({ left: 16, right: 374, top, bottom, width: 358, height: bottom - top }) as DOMRect)
  const rest = () => host().style.getPropertyValue('--ui-toast-rest')
  const foot = document.createElement('div')
  foot.className = 'ui-pane-foot'
  view.root.append(foot)
  at(foot, 700, 760)
  at(host(), 680, 744)
  await said({ message: 'A', variant: 'danger' })
  expect(rest()).toBe('44px')
  // Another record comes, and what holds it scrolls to its head: the toast has hardly begun to rise.
  let way: Animation[] = [{} as Animation]
  host().getAnimations = () => way
  document.dispatchEvent(new Event('scrollend'))
  expect(rest()).toBe('44px')
  way = []
  at(host(), 636, 700)
  at(foot, 720, 760)
  host().dispatchEvent(new Event('transitionend'))
  expect(rest()).toBe('24px')
})

test('a bar that floats with two lines of words is not covered by it, one with a single line moves nothing', async () => {
  const rest = () => host().style.getPropertyValue('--ui-toast-rest')
  const box = (top: number, bottom: number) => () => ({ left: 16, right: 374, top, bottom, width: 358, height: bottom - top }) as DOMRect
  const screen = document.documentElement.clientHeight
  const bar = document.createElement('div')
  bar.className = 'ui-action-bar'
  bar.dataset['over'] = ''
  bar.style.bottom = '60px'
  view.root.append(bar)
  Object.defineProperty(bar, 'offsetHeight', { configurable: true, value: 100 })
  // On its way in it stands lower than it will.
  bar.getBoundingClientRect = box(screen - 80, screen + 20)
  host().style.bottom = '16px'
  // What the styles keep for a bar with one line: 16 px over it.
  host().getBoundingClientRect = box(screen - 240, screen - 176)
  await said({ message: 'A', variant: 'danger' })
  expect(rest()).toBe('0px')
  Object.defineProperty(bar, 'offsetHeight', { configurable: true, value: 122 })
  document.dispatchEvent(new Event('scrollend'))
  expect(rest()).toBe('22px')
})

test('a dialog that is taken off the page takes no toast with it', async () => {
  const there = ref(true)
  mount(() => (there.value ? h(Dialog, { modelValue: true, title: 'Invoice' }) : null))
  await said({ message: 'Deleted' })
  there.value = false
  await pass()
  expect([document.querySelector('dialog'), messages()]).toEqual([null, ['Deleted']])
})

test('mounted twice, one speaks, and the other takes over when it goes', async () => {
  const second = mount(Toast)
  await said({ message: 'Saved' })
  expect(messages()).toEqual(['Saved'])
  second.unmount()
  await pass()
  expect(messages()).toEqual(['Saved'])
})

test('a host that goes before it was said leaves it to the next one', async () => {
  const second = mount(Toast)
  await nextTick()
  toast({ message: 'Not sent', variant: 'danger' })
  await nextTick()
  second.unmount()
  await pass(150)
  expect(heard('alert')).toBe('Not sent.')
})

test('one whose time ran out in the moment its place was taken leaves the new one alone', async () => {
  toast({ key: 'export', message: 'Exporting', duration: 1000 })
  await nextTick()
  // The page was busy: the timer comes late, and with it the news.
  toasts[0]!.remaining = -1
  toast({ key: 'export', message: 'Not exported', variant: 'danger' })
  await pass(2000)
  expect(messages()).toEqual(['Not exported'])
})

test('a preview shows all it is given, for good, and leaves the queue alone', async () => {
  view.unmount()
  mount(Toast, () => ({ preview: ['A', 'B', 'C', 'D'].map((message) => ({ message })) }))
  await said({ message: 'Saved' })
  await pass(60_000)
  expect(messages()).toEqual(['A', 'B', 'C', 'D'])
  expect(host().hasAttribute('popover')).toBe(false)
  // What can be pressed answers; an empty preview would show nothing.
  press(closeOf('B'), 1)
  await pass()
  expect(messages()).toEqual(['A', 'C', 'D'])
  for (const message of ['A', 'C', 'D']) press(closeOf(message), 0)
  await pass()
  expect(messages()).toEqual(['A', 'B', 'C', 'D'])
})
