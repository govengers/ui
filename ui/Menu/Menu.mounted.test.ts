// Menu mounted (D69): what has the mark after a key, the pointer or a letter, what closes the menu
// and what leaves it open, and the menu behind an entry, beside it or in its place.
import { afterEach, beforeEach, expect, jest, test } from 'bun:test'
import { h, nextTick, ref } from 'vue'
import { key, mount, type Mounted } from '../../scripts/test/mount'
import { isShown, usePopovers } from '../../scripts/test/popover'
import { singleKeys } from '../shortcuts'
import ContextMenu from './ContextMenu.vue'
import Menu, { type MenuEntry } from './Menu.vue'

usePopovers()
let view: Mounted | undefined
const media = window.matchMedia
/** How wide the window is: jsdom lays nothing out, and says 0. */
const wide = (width: number): void => void Object.defineProperty(document.documentElement, 'clientWidth', { value: width, configurable: true })
beforeEach(() => {
  jest.useFakeTimers()
  wide(1280)
})
afterEach(() => {
  delete (document.documentElement as unknown as Record<string, unknown>)['clientWidth']
  jest.useRealTimers()
  view?.unmount()
  view = undefined
  window.matchMedia = globalThis.matchMedia = media
})

const ran: string[] = []
const state = ref('Waiting')
const paid = ref(false)
const run = (label: string) => () => void ran.push(label)
const items = (): MenuEntry[] => [
  { label: 'Open', to: { path: '/invoices/1' }, run: run('Open') },
  { label: 'Edit', icon: 'pencil', disabled: true, hint: 'A sent invoice is corrected by a credit note', run: run('Edit') },
  { label: 'Duplicate', keys: 'mod+d', run: run('Duplicate') },
  { label: 'Paid', checked: paid.value, run: () => { paid.value = !paid.value } },
  { label: 'State', detail: state.value, items: [{ single: true, items: ['Waiting', 'Disputed'].map(label => ({ label, checked: state.value === label, run: () => { state.value = label } })) }] },
  { label: 'Delete', danger: true, run: run('Delete') },
]
function show(): void {
  ran.length = 0
  state.value = 'Waiting'
  paid.value = false
  view = mount(Menu, () => ({ items: items(), label: 'Actions' }))
  // Vue drops a click in the same millisecond in which its listener came.
  jest.advanceTimersByTime(1)
}
const trigger = (): HTMLButtonElement => document.querySelector('.ui-button')!
const panel = (): HTMLElement => document.querySelector('.ui-popover__panel')!
const beside = (): HTMLElement => document.querySelector('.ui-menu__beside')!
const row = (label: string): HTMLElement => [...document.querySelectorAll<HTMLElement>('.ui-menu__item')].find(each => each.textContent!.includes(label))!
const marked = (): string | undefined => document.activeElement?.closest('.ui-menu__item')?.querySelector('.ui-menu__text > span')?.textContent ?? undefined
const press = (name: string): KeyboardEvent => key(document.activeElement!, name)
const point = (element: Element, type = 'pointermove', pointerType = 'mouse'): void => void element.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX: 10, clientY: 10 }), { pointerType, isPrimary: true }))
async function flush(): Promise<void> {
  for (let round = 0; round < 4; round++) await nextTick()
}
function openBy(name: 'Enter' | 'ArrowDown' | 'ArrowUp'): void {
  trigger().focus()
  press(name)
  if (name === 'Enter') trigger().click()
}

test('by key it opens on the first entry, by arrow up on the last, by pointer on none', async () => {
  show()
  openBy('Enter')
  expect([isShown(panel()), marked()]).toEqual([true, 'Open'])
  await flush()
  press('Escape')
  panel().hidePopover()
  await flush()
  openBy('ArrowUp')
  expect(marked()).toBe('Delete')
  panel().hidePopover()
  await flush()
  trigger().dispatchEvent(new Event('pointerdown', { bubbles: true }))
  trigger().click()
  expect([isShown(panel()), marked(), panel().contains(document.activeElement)]).toEqual([true, undefined, true])
  press('ArrowDown')
  expect(marked()).toBe('Open')
})

test('open() from outside, for a shortcut, marks the first entry like a key does', async () => {
  const menu = ref<InstanceType<typeof Menu>>()
  view = mount({ setup: () => () => h(Menu, { ref: menu, items: items(), label: 'Actions' }) }, () => ({}))
  jest.advanceTimersByTime(1)
  menu.value!.open()
  await flush()
  expect([isShown(panel()), marked(), panel().contains(document.activeElement)]).toEqual([true, 'Open', true])
})

test('opened by pointer the menu has the focus without a ring; from the first key on a ring is due', async () => {
  show()
  trigger().dispatchEvent(new Event('pointerdown', { bubbles: true }))
  trigger().click()
  await flush()
  const level = document.activeElement!
  expect([level.className, level.hasAttribute('data-unringed')]).toEqual(['ui-menu__level', true])
  press('ArrowDown')
  await flush()
  expect(level.hasAttribute('data-unringed')).toBe(false)
})

test('arrows go through all and round; a disabled one can be read and does nothing', async () => {
  show()
  openBy('ArrowDown')
  press('ArrowDown')
  expect(marked()).toBe('Edit')
  const edit = row('Edit')
  expect([edit.getAttribute('aria-disabled'), document.getElementById(edit.getAttribute('aria-describedby')!)?.textContent]).toEqual(['true', 'A sent invoice is corrected by a credit note'])
  edit.click()
  expect([ran, isShown(panel())]).toEqual([[], true])
  press('End')
  press('ArrowDown')
  expect(marked()).toBe('Open')
})

test('letters within half a second are one word, and one letter again goes to the next', () => {
  show()
  openBy('ArrowDown')
  for (const letter of 'de') press(letter)
  expect(marked()).toBe('Delete')
  jest.advanceTimersByTime(500)
  press('d')
  expect(marked()).toBe('Duplicate')
  press('d')
  expect(marked()).toBe('Delete')
  key(document.activeElement!, 'o', { ctrlKey: true })
  expect(marked()).toBe('Delete')
})

test('the name of an entry is its label and what is set, never the reason or the keys', () => {
  show()
  const name = (label: string) => row(label).getAttribute('aria-labelledby')!.split(' ').map(id => document.getElementById(id)!.textContent).join(' ')
  expect([name('Edit'), name('Duplicate'), name('State')]).toEqual(['Edit', 'Duplicate', 'State Waiting'])
  expect(row('Duplicate').getAttribute('aria-keyshortcuts')).toBe('Control+D')
})

test('an action closes first and then runs; a tick stays open; a link takes the space bar', async () => {
  show()
  openBy('ArrowDown')
  press(' ')
  expect([ran, isShown(panel()), document.activeElement === trigger()]).toEqual([['Open'], false, true])
  await flush()
  openBy('ArrowDown')
  row('Paid').focus()
  row('Paid').click()
  await flush()
  expect([row('Paid').getAttribute('role'), row('Paid').getAttribute('aria-checked'), isShown(panel()), marked()]).toEqual(['menuitemcheckbox', 'true', true, 'Paid'])
})

test('the pointer brings the one mark along and takes it away again; one set by a key stays', () => {
  show()
  openBy('ArrowDown')
  const list = document.querySelector('.ui-menu__list')!
  list.dispatchEvent(Object.assign(new MouseEvent('pointerleave', { relatedTarget: document.body }), { pointerType: 'mouse' }))
  expect(marked()).toBe('Open')
  point(row('Duplicate'))
  expect(marked()).toBe('Duplicate')
  list.dispatchEvent(Object.assign(new MouseEvent('pointerleave', { relatedTarget: document.body }), { pointerType: 'mouse' }))
  expect([marked(), panel().contains(document.activeElement)]).toEqual([undefined, true])
})

test('the menu behind an entry stands beside it: after a rest, or by arrow, and Escape goes one step back', async () => {
  show()
  openBy('ArrowDown')
  point(row('State'))
  jest.advanceTimersByTime(119)
  expect(isShown(beside())).toBe(false)
  jest.advanceTimersByTime(1)
  await flush()
  expect([isShown(beside()), marked()]).toEqual([true, 'State'])
  press('ArrowRight')
  await flush()
  expect([marked(), row('State').getAttribute('aria-expanded')]).toEqual(['Waiting', 'true'])
  expect(press('Escape').defaultPrevented).toBe(true)
  await flush()
  expect([isShown(beside()), isShown(panel()), marked()]).toEqual([false, true, 'State'])
  press('ArrowRight')
  await flush()
  press('ArrowDown')
  ;(document.activeElement as HTMLElement).click()
  await flush()
  expect([state.value, isShown(panel()), isShown(beside()), document.activeElement === trigger()]).toEqual(['Disputed', false, false, true])
})

test('a live change never turns the entry that has the mark into another one', async () => {
  const list = ref<MenuEntry[]>([{ label: 'Open' }, { label: 'Edit' }, { heading: 'More', items: [{ label: 'Duplicate' }] }, { label: 'Print' }])
  view = mount(Menu, () => ({ items: list.value, label: 'Actions' }))
  jest.advanceTimersByTime(1)
  openBy('ArrowDown')
  for (let time = 0; time < 3; time++) press('ArrowDown')
  expect(marked()).toBe('Print')
  list.value = list.value.slice(1)
  await flush()
  expect(marked()).toBe('Print')
  list.value = list.value.slice(1)
  await flush()
  expect(marked()).toBe('Print')
  // Gone itself: nothing has the mark, and the keys go on from the start.
  list.value = list.value.slice(0, 1)
  await flush()
  expect([marked(), isShown(panel()), panel().contains(document.activeElement)]).toEqual([undefined, true, true])
  press('ArrowDown')
  expect(marked()).toBe('Duplicate')
})

test('a key that is held opens it and presses nothing in it', () => {
  show()
  openBy('Enter')
  const held = new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true })
  document.activeElement!.dispatchEvent(held)
  expect(held.defaultPrevented).toBe(true)
  document.activeElement!.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true }))
  expect(press('Enter').defaultPrevented).toBe(false)
})

test('a key that is held on State opens what is behind it and chooses nothing there', async () => {
  show()
  openBy('ArrowDown')
  press('ArrowUp')
  press('ArrowUp')
  expect(marked()).toBe('State')
  press('ArrowRight')
  await flush()
  const held = new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true })
  document.activeElement!.dispatchEvent(held)
  expect([marked(), held.defaultPrevented]).toEqual(['Waiting', true])
})

test('what is behind an entry goes when that can no longer be used', async () => {
  const shut = ref(false)
  view = mount(Menu, () => ({ items: [{ label: 'State', disabled: shut.value, items: [{ label: 'Waiting' }] }], label: 'Actions' }))
  jest.advanceTimersByTime(1)
  openBy('ArrowDown')
  press('ArrowRight')
  await flush()
  expect(isShown(beside())).toBe(true)
  shut.value = true
  await flush()
  expect(isShown(beside())).toBe(false)
})

test('a letter that stands at an entry does what it says, before the search by letters', async () => {
  const compact = ref(false)
  view = mount(Menu, () => ({ items: [{ label: 'Customer', checked: true }, { label: 'Compact rows', keys: 'c', checked: compact.value, run: () => { compact.value = !compact.value } }], label: 'Display' }))
  jest.advanceTimersByTime(1)
  openBy('ArrowDown')
  press('c')
  expect([compact.value, isShown(panel()), marked()]).toEqual([true, true, 'Customer'])
  // With Shift it is another key, as on the page: it only searches.
  key(document.activeElement!, 'C', { shiftKey: true })
  expect([compact.value, marked()]).toEqual([true, 'Compact rows'])
  press('Home')
  jest.advanceTimersByTime(1000)
  // Turned off by the person: a letter only searches, and the entry promises nothing.
  singleKeys.value = false
  try {
    await nextTick()
    press('c')
    expect([compact.value, marked(), row('Compact rows').getAttribute('aria-keyshortcuts')]).toEqual([true, 'Compact rows', null])
  } finally { singleKeys.value = true }
})

test('a window that was narrow and is wide now: what is behind State stands beside it', async () => {
  let narrow = true
  window.matchMedia = globalThis.matchMedia = ((query: string) => ({ ...media(query), matches: narrow && query.includes('max-width') })) as typeof matchMedia
  show()
  openBy('ArrowDown')
  row('State').click()
  await flush()
  press('Escape')
  await flush()
  narrow = false
  row('State').click()
  await flush()
  expect([document.querySelector('.ui-menu__back'), isShown(beside())]).toEqual([null, true])
})

test('where neither side has room for it, what is behind State takes the place of the list, by a press and not by a pointer that rests', async () => {
  wide(8)
  show()
  openBy('ArrowDown')
  point(row('State'))
  jest.advanceTimersByTime(500)
  await flush()
  expect([document.querySelector('.ui-menu__back'), isShown(beside())]).toEqual([null, false])
  row('State').click()
  await flush()
  expect(document.querySelector('.ui-menu__back')?.textContent).toBe('State')
  expect(beside()).toBeNull()
  press('Escape')
  await flush()
  wide(1280)
  row('State').click()
  await flush()
  expect([document.querySelector('.ui-menu__back'), isShown(beside())]).toEqual([null, true])
})

test('letters that lead away from State leave its menu shut, also the one a resting pointer was about to open', async () => {
  show()
  openBy('ArrowDown')
  point(row('State'))
  press('d')
  jest.advanceTimersByTime(500)
  await flush()
  expect([marked(), isShown(beside())]).toEqual(['Delete', false])
  point(row('State'))
  jest.advanceTimersByTime(500)
  await flush()
  expect(isShown(beside())).toBe(true)
  press('d')
  await flush()
  expect([marked(), isShown(beside())]).toEqual(['Delete', false])
})

test('in a narrow window a pointer that rests on State does not take the list away, a press does', async () => {
  window.matchMedia = globalThis.matchMedia = ((query: string) => ({ ...media(query), matches: query.includes('max-width') })) as typeof matchMedia
  show()
  openBy('ArrowDown')
  point(row('State'))
  jest.advanceTimersByTime(500)
  await flush()
  expect(document.querySelector('.ui-menu__back')).toBe(null)
  row('State').click()
  await flush()
  expect(document.querySelector('.ui-menu__back')).not.toBe(null)
  // Nothing has the mark yet; a letter finds its entry all the same.
  press('d')
  expect(marked()).toBe('Disputed')
})

test('where a finger points it takes the place of the list, with a way back', async () => {
  window.matchMedia = globalThis.matchMedia = ((query: string) => ({ ...media(query), matches: query.includes('coarse') })) as typeof matchMedia
  show()
  trigger().dispatchEvent(new Event('pointerdown', { bubbles: true }))
  trigger().click()
  row('State').click()
  await flush()
  const back = document.querySelector<HTMLElement>('.ui-menu__back')!
  expect([back.getAttribute('aria-label'), document.querySelector('.ui-menu__beside'), panel().contains(document.activeElement)]).toEqual(['Back: State', null, true])
  back.click()
  await flush()
  expect([document.querySelector('.ui-menu__back'), marked()]).toEqual([null, 'State'])
})

test('ContextMenu opens where the right button was pressed, by the menu key on the first entry, never in a field', async () => {
  view = mount(ContextMenu, () => ({ items: items(), label: 'Actions' }), { default: () => h('div', { id: 'file' }, [h('button', { id: 'name' }, 'Soil report'), h('input')]) })
  jest.advanceTimersByTime(1)
  const right = (element: Element): MouseEvent => {
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 40, clientY: 30 })
    element.dispatchEvent(event)
    return event
  }
  const name = document.querySelector<HTMLElement>('#name')!
  expect([right(document.querySelector('input')!).defaultPrevented, isShown(panel())]).toEqual([false, false])
  name.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  expect([right(name).defaultPrevented, isShown(panel()), marked(), panel().getAttribute('popover')]).toEqual([true, true, undefined, 'manual'])
  document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  expect(isShown(panel())).toBe(false)
  await flush()
  name.focus()
  key(name, 'ContextMenu')
  right(name)
  expect([isShown(panel()), marked()]).toEqual([true, 'Open'])
  press('Escape')
  expect([isShown(panel()), document.activeElement === name]).toEqual([false, true])
})

test('in a ContextMenu, too, Escape goes one list back', async () => {
  view = mount(ContextMenu, () => ({ items: items(), label: 'Actions' }), { default: () => h('button', { id: 'name' }, 'Soil report') })
  jest.advanceTimersByTime(1)
  const name = document.querySelector<HTMLElement>('#name')!
  name.focus()
  key(name, 'ContextMenu')
  name.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))
  row('State').focus()
  press('ArrowRight')
  await flush()
  expect(marked()).toBe('Waiting')
  press('Escape')
  await flush()
  expect([isShown(beside()), isShown(panel()), marked()]).toEqual([false, true, 'State'])
  press('Escape')
  expect([isShown(panel()), document.activeElement === name]).toEqual([false, true])
})

test('ContextMenu opens for a finger that rests, not for one that scrolls or rests on a field', () => {
  view = mount(ContextMenu, () => ({ items: items() }), { default: () => h('div', { id: 'file' }, ['Soil report', h('input')]) })
  jest.advanceTimersByTime(1)
  const file = document.querySelector('#file')!
  point(document.querySelector('input')!, 'pointerdown', 'touch')
  jest.advanceTimersByTime(600)
  expect(isShown(panel())).toBe(false)
  point(file, 'pointerdown', 'touch')
  file.dispatchEvent(Object.assign(new MouseEvent('pointermove', { bubbles: true, clientX: 10, clientY: 40 }), { pointerType: 'touch' }))
  jest.advanceTimersByTime(600)
  expect(isShown(panel())).toBe(false)
  point(file, 'pointerdown', 'touch')
  jest.advanceTimersByTime(500)
  expect(isShown(panel())).toBe(true)
  // The finger lifts: that press opens nothing under it, the next one works again.
  const pressed: string[] = []
  file.addEventListener('click', () => pressed.push('file'))
  point(file, 'pointerup', 'touch')
  ;(file as HTMLElement).click()
  expect(pressed).toEqual([])
  jest.advanceTimersByTime(100)
  ;(file as HTMLElement).click()
  expect(pressed).toEqual(['file'])
})
