// Panes mounted: what is on the screen in each width, the ways from one to the other, where the focus
// goes, the line between two by pointer and by keys, and what is remembered. jsdom lays nothing out, so
// the width comes from here.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { defineComponent, h, nextTick, reactive, ref, type Component } from 'vue'
import { key, mount, settle, unmountAll, wait } from '../../scripts/test/mount'
import { TestResizeObserver } from '../../scripts/test/resize'
import PaneHead from './PaneHead.vue'
import Panes, { type PaneName } from './Panes.vue'

const own = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
let width = 1280
/** The one that measures Panes; its heads have some of their own. */
let measures: TestResizeObserver
beforeEach(() => {
  localStorage.clear()
  width = 1280
  Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => width })
})
const screen = window.innerWidth
afterEach(() => { Object.defineProperty(Element.prototype, 'clientWidth', own); window.innerWidth = screen })
async function resize(to: number): Promise<void> {
  width = to
  measures.report()
  await settle()
}

interface State { at: PaneName | undefined; side: boolean; closed: string[]; of: string; props: Record<string, unknown> }
async function panes(state: Partial<State> = {}) {
  const now = reactive<State>({ at: undefined, side: true, closed: [], of: 'a', props: {}, ...state })
  const { root } = mount(defineComponent(() => () => h(Panes as Component, {
    'list': { label: 'Jobs', folds: true }, 'main': { label: 'Job', of: now.of }, 'side': { label: 'Customer', folds: true },
    ...now.props,
    'modelValue': now.at, 'onUpdate:modelValue': (at: PaneName) => { now.at = at },
    'onClose': now.props['onClose'] ?? ((name: string) => { now.closed.push(name); now.side = false }),
  }, {
    list: () => [h(PaneHead, { title: 'Jobs', count: 1234 }), h('button', { 'id': 'row', 'aria-current': 'true', 'onClick': () => { now.at = 'main' } }, 'One')],
    main: () => [h(PaneHead, { title: 'One' }), now.props['ready'] ? h('p', 'Done') : h('button', { id: 'act' }, 'Act')],
    ...(now.side && { side: () => h('p', 'Facts') }),
  })))
  measures = TestResizeObserver.last!
  await settle()
  const pane = (name: PaneName) => root.querySelector<HTMLElement>(`[data-pane="${name}"]`)!
  // jsdom knows the attribute, not the property.
  const away = (name: PaneName) => pane(name).hasAttribute('inert')
  const seen = () => (['list', 'main', 'side'] as const).filter((name) => pane(name) && !away(name))
  const button = (label: string) => [...root.querySelectorAll<HTMLButtonElement>('button')].find((each) => (each.getAttribute('aria-label') ?? each.textContent?.trim()) === label)!
  const at = () => document.activeElement === document.body ? undefined : document.activeElement?.id || document.activeElement?.textContent?.trim()
  const lines = () => [...root.querySelectorAll<HTMLElement>('[role="separator"]')]
  const press = async (element: HTMLElement) => { element.focus(); element.click(); await settle() }
  return { root, now, pane, away, seen, button, at, lines, press, room: () => root.querySelector<HTMLElement>('.ui-panes')!.dataset['room'] }
}

test('as many as fit are on the screen, the rest is out of reach, and each is a named part of the page', async () => {
  const { seen, room, pane } = await panes()
  expect([room(), seen()]).toEqual(['wide', ['list', 'main', 'side']])
  expect(pane('main').getAttribute('aria-label')).toBe('Job')
  await resize(800)
  expect([room(), seen()]).toEqual(['medium', ['list', 'main']])
  await resize(390)
  expect([room(), seen()]).toEqual(['narrow', ['list']])
})

test('a button of the page calls the side one: no head is lent for it, and it gets the focus back', async () => {
  width = 720
  const panes = ref<InstanceType<typeof Panes>>()
  const { root } = mount(defineComponent(() => () => [
    h('button', { id: 'call', onClick: () => panes.value!.open('side') }, 'Paper'),
    h(Panes, { ref: panes, main: { label: 'Invoice' }, side: { label: 'Paper', called: 'page' } }, { main: () => h('input'), side: () => h('p', 'Sheet') }),
  ]))
  measures = TestResizeObserver.last!
  await settle()
  const pane = (name: PaneName) => root.querySelector<HTMLElement>(`[data-pane="${name}"]`)!
  const call = root.querySelector<HTMLElement>('#call')!
  expect(pane('main').querySelector('.ui-pane-head')).toBeNull()
  call.focus()
  call.click()
  await settle()
  expect([pane('side').hasAttribute('inert'), pane('side').contains(document.activeElement)]).toEqual([false, true])
  key(document.activeElement!, 'Escape')
  await settle()
  expect([pane('side').hasAttribute('inert'), document.activeElement]).toEqual([true, call])
  // One at a time, the page may be covered: the way there is in the head.
  await resize(390)
  expect(pane('main').querySelector('[data-opens="side"]')).not.toBeNull()
})

test('a page that takes its details away because it is on a phone does not show them on their way out', async () => {
  width = 390
  const { now, pane } = await panes()
  now.side = false
  await nextTick()
  expect(pane('side')).toBeNull()
  now.side = true
  await wait(60)
  now.side = false
  await nextTick()
  // Later on it is seen to go.
  expect(pane('side')).not.toBeNull()
})

test('on a phone a press goes on, the arrow goes back, and the focus with them', async () => {
  width = 390
  const { now, seen, button, at, press, root } = await panes()
  await press(root.querySelector<HTMLElement>('#row')!)
  expect([seen(), at()]).toEqual([['main'], 'One'])
  await press(button('Customer'))
  // The side pane has no head of its own: it was lent one with the way back.
  expect([seen(), at()]).toEqual([['side'], 'Customer'])
  await press(button('Back to Job'))
  expect([seen(), at()]).toEqual([['main'], 'Customer'])
  await press(button('Back to Jobs'))
  expect([now.at, seen(), at()]).toEqual(['list', ['list'], 'row'])
})

test('with room for two the side one takes the place of the list, until it is closed or the list is asked for', async () => {
  width = 800
  const { seen, button, at, press, root, now } = await panes({ at: 'main' })
  await press(button('Customer'))
  expect([seen(), at(), now.at]).toEqual([['main', 'side'], 'Customer', 'side'])
  await press(root.querySelector<HTMLElement>('#act')!)
  expect(seen()).toEqual(['main', 'side'])
  await press(button('Close'))
  expect([seen(), at(), now.at]).toEqual([['list', 'main'], 'act', 'main'])
  await press(button('Customer'))
  await press(button('Show Jobs'))
  expect([seen(), at(), now.at]).toEqual([['list', 'main'], 'row', 'list'])
})

test('with room for two put away by its line it is closed, not put away for later', async () => {
  width = 800
  const { seen, button, press, lines, now } = await panes({ at: 'main', props: { remember: 'work' } })
  await press(button('Customer'))
  key(lines()[0]!, 'Enter'); await settle()
  expect([seen(), now.at, localStorage.getItem('work')]).toEqual([['list', 'main'], 'main', null])
})

test('with less room still the side one lies over the main one, until Escape or a press beside it', async () => {
  width = 688
  const { seen, button, at, press, root, now } = await panes({ at: 'main' })
  await press(button('Customer'))
  expect([seen(), at()]).toEqual([['list', 'main', 'side'], 'Customer'])
  key(document.activeElement!, 'Escape'); await settle()
  expect([seen(), at()]).toEqual([['list', 'main'], 'Customer'])
  await press(button('Customer'))
  await press(root.querySelector<HTMLElement>('#act')!)
  expect([seen(), at(), now.at]).toEqual([['list', 'main'], 'act', 'main'])
})

test('a thread over the main one is closed for good by a press beside it, and by Escape while one writes in it', async () => {
  width = 640
  const { now, seen, root } = await panes({ at: 'main', side: false, props: { list: undefined, side: { label: 'Thread', closes: true } } })
  const open = async () => { now.side = true; now.at = 'side'; await settle() }
  await open()
  expect(seen()).toEqual(['main', 'side'])
  root.querySelector('#act')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await settle()
  expect([now.closed, now.at, seen()]).toEqual([['side'], 'main', ['main']])
  await open()
  const field = root.querySelector('[data-pane="side"]')!.appendChild(document.createElement('textarea'))
  field.focus()
  key(field, 'Escape'); await settle()
  expect(now.closed).toHaveLength(2)
})

test('a list over the main one: what is chosen in it is read next, closing it goes back to its button', async () => {
  width = 600
  const { seen, button, at, press, root } = await panes({ props: { over: 'list', side: undefined } })
  expect(seen()).toEqual(['main'])
  await press(button('Show Jobs'))
  expect([seen(), at()]).toEqual([['list', 'main'], 'row'])
  await press(root.querySelector<HTMLElement>('#row')!)
  expect([seen(), at()]).toEqual([['main'], 'One'])
  await press(button('Show Jobs'))
  await press(button('Close'))
  expect(seen()).toEqual(['main'])
  expect((document.activeElement as HTMLElement).getAttribute('aria-label')).toBe('Show Jobs')
})

test('a list over the main one goes with open("main"), also where the page keeps its model on the side one', async () => {
  const at = ref<PaneName>('side')
  const view = ref<InstanceType<typeof Panes>>()
  width = 800
  const { root } = mount(defineComponent(() => () => h(Panes, {
    'ref': view, 'over': 'list', 'list': { label: 'Jobs' }, 'main': { label: 'Job' }, 'side': { label: 'Paper', closes: true }, 'modelValue': at.value,
  }, { list: () => h('button', { id: 'row', onClick: () => view.value!.open('main') }, 'One'), main: () => h(PaneHead, { title: 'One' }), side: () => h('p', 'Sheet') })))
  measures = TestResizeObserver.last!
  await settle()
  const list = root.querySelector<HTMLElement>('[data-pane="list"]')!
  expect(list.dataset['place']).toBe('away')
  view.value!.open('list'); await settle()
  expect(list.dataset['place']).toBe('over')
  root.querySelector<HTMLElement>('#row')!.click(); await settle()
  expect([list.dataset['place'], document.activeElement?.textContent?.trim()]).toEqual(['away', 'One'])
  expect(document.activeElement?.closest('[data-pane]')).toBe(root.querySelector('[data-pane="main"]'))
})

test('a list over the main one goes as well when somebody goes on beside it, in the side one or elsewhere on the page', async () => {
  width = 800
  const { seen, button, press, root, pane, now } = await panes({ at: 'side', props: { over: 'list', side: { label: 'Paper', closes: true } } })
  const down = async (on: Element): Promise<void> => { on.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await settle() }
  const list = async (): Promise<void> => { await press(button('Show Jobs')); expect(seen()).toEqual(['list', 'main', 'side']) }
  expect(seen()).toEqual(['main', 'side'])
  await list()
  await down(pane('side'))
  // Nobody has closed the paper: Escape would have, with the list still there.
  expect([seen(), now.at, now.closed]).toEqual([['main', 'side'], 'side', []])
  await list()
  pane('side').focus(); await settle()
  expect([seen(), now.at, document.activeElement === pane('side')]).toEqual([['main', 'side'], 'side', true])
  await list()
  await down(document.body)
  expect([seen(), now.closed]).toEqual([['main', 'side'], []])
  // A menu that hangs over the page belongs to whoever opened it.
  await list()
  const menu = root.appendChild(document.createElement('div'))
  menu.setAttribute('popover', '')
  await down(menu)
  expect(seen()).toEqual(['list', 'main', 'side'])
})

test('the pane that holds the focus stays when the room gets smaller', async () => {
  const { seen, pane, now } = await panes({ at: 'main' })
  pane('side').focus()
  await resize(800)
  expect(seen()).toEqual(['main', 'side'])
  await resize(390)
  expect([seen(), now.at]).toEqual([['side'], 'side'])
})

test('a side pane that comes with its data takes no focus', async () => {
  const { now, at, root, seen } = await panes({ side: false, at: 'main' })
  root.querySelector<HTMLElement>('#act')!.focus()
  now.side = true
  await settle()
  expect([seen(), at()]).toEqual([['list', 'main', 'side'], 'act'])
})

test('what is open for a while is closed for good: by its X, by Escape, by the arrow on a phone', async () => {
  const thread = { label: 'Thread', closes: true }
  const { now, button, seen, press, root } = await panes({ side: false, at: 'main', props: { side: thread } })
  expect(button('Thread')).toBeUndefined()
  const open = async () => { root.querySelector<HTMLElement>('#act')!.focus(); now.side = true; now.at = 'side'; await settle() }
  await open()
  await press(button('Close'))
  expect([now.closed, seen(), document.activeElement?.id]).toEqual([['side'], ['list', 'main'], 'act'])
  await open()
  key(document.activeElement!, 'Escape'); await settle()
  expect(now.closed).toHaveLength(2)
  await resize(390)
  await open()
  await press(button('Back to Job'))
  expect([now.closed.length, seen()]).toEqual([3, ['main']])
})

test('a side pane whose slot comes later is there as soon as it is called, also when nothing else is given anew', async () => {
  const [list, main, side] = [{ label: 'Jobs' }, { label: 'Job' }, { label: 'Comments', closes: true }]
  const { now, seen, at, press, root, button } = await panes({ at: 'main', side: false, props: { list, main, side } })
  await resize(390)
  const act = root.querySelector<HTMLElement>('#act')!
  act.onclick = () => { now.side = true; now.at = 'side' }
  await press(act); await settle()
  expect(seen()).toEqual(['side'])
  // Its slot goes with the way back: the focus is at the button that opened it, not at the title.
  await press(button('Back to Job')); await settle()
  expect([seen(), at(), now.side]).toEqual([['main'], 'act', false])
})

test('a page that keeps what is open in its address closes a moment later, and the focus still goes back', async () => {
  const later: { close?: () => void } = {}
  const { now, root, button, press } = await panes({ side: false, at: 'main', props: { side: { label: 'Thread', closes: true }, onClose: () => { setTimeout(() => { now.side = false; later.close?.() }, 5) } } })
  // A closed dialog of the page: what asks for the focus in it does not get it.
  const dialog = document.createElement('dialog')
  dialog.innerHTML = '<input autofocus>'
  root.querySelector('[data-pane="main"]')!.append(dialog)
  root.querySelector<HTMLElement>('#act')!.focus()
  now.side = true
  now.at = 'side'
  await settle()
  const done = new Promise<void>((resolve) => { later.close = resolve })
  await press(button('Close'))
  await done
  await settle()
  expect(document.activeElement?.id).toBe('act')
})

test('Escape goes to the list beside, the arrow key to what is open', async () => {
  const { at, root } = await panes()
  root.querySelector<HTMLElement>('#act')!.focus()
  key(document.activeElement!, 'Escape'); await settle()
  expect(at()).toBe('row')
  key(document.activeElement!, 'ArrowRight'); await settle()
  expect(at()).toBe('One')
})

test('a list that was put away is no way back: Escape is left to others then', async () => {
  const { root, press, button, at } = await panes()
  await press(button('Hide Jobs'))
  root.querySelector<HTMLElement>('#act')!.focus()
  expect(key(document.activeElement!, 'Escape').defaultPrevented).toBe(false)
  await settle()
  expect(at()).toBe('act')
})

test('Escape goes to the row that is open now, not to the one that was pressed before J', async () => {
  const now = reactive({ current: 'a' })
  const { root } = mount(defineComponent(() => () => h(Panes as Component, { list: { label: 'Jobs' }, main: { label: 'Job', of: now.current } }, {
    list: () => ['a', 'b', 'c'].map((id) => h('div', { 'key': id, 'data-row': id }, h('button', { 'id': id, 'aria-current': now.current === id }, id))),
    main: () => h('button', { id: 'act' }, 'Act'),
  })))
  TestResizeObserver.last!.report()
  await settle()
  root.querySelector<HTMLElement>('#a')!.focus()
  root.querySelector<HTMLElement>('#act')!.focus()
  now.current = 'c'; await settle()
  key(document.activeElement!, 'Escape'); await settle()
  expect(document.activeElement!.id).toBe('c')
})

test('a side pane that was put away does not come back over the main one when there is less room', async () => {
  const { now, press, button, seen, room } = await panes()
  await press(button('Hide Customer'))
  await press(button('Customer'))
  expect([now.at, seen()]).toEqual(['side', ['list', 'main', 'side']])
  await press(button('Hide Customer'))
  expect(now.at).toBe('main')
  await resize(800)
  expect([room(), seen()]).toEqual(['medium', ['list', 'main']])
})

test('the second half of a double press is not about the one that opened with the first', async () => {
  const { now, root } = await panes()
  const done: string[] = []
  const act = root.querySelector<HTMLElement>('#act')!
  act.addEventListener('click', () => { done.push(now.of); now.of = 'b' })
  const click = async (detail: number) => { act.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail })); await settle() }
  await click(1); await click(2)
  expect(done).toEqual(['a'])
  await click(1)
  expect(done).toEqual(['a', 'b'])
})

test('the line says what it sets, and arrow keys, Home, End and Enter move it', async () => {
  const { lines, pane, away, button, at, press } = await panes({ props: { remember: 'work' } })
  const [line, other] = lines() as [HTMLElement, HTMLElement]
  expect(['aria-label', 'aria-valuenow', 'aria-valuetext', 'aria-valuemin'].map((name) => line.getAttribute(name))).toEqual(['Width of Jobs', '320', '320 pixels', '0'])
  expect(document.getElementById(line.getAttribute('aria-controls')!)).toBe(pane('list'))
  line.focus()
  key(line, 'ArrowRight'); await settle()
  expect(line.getAttribute('aria-valuenow')).toBe('336')
  key(line, 'ArrowLeft', { shiftKey: true }); await settle()
  expect(line.getAttribute('aria-valuenow')).toBe('272')
  key(line, 'End'); await settle()
  // As far as the main one keeps its least: 1280 - 448 - 352.
  expect(line.getAttribute('aria-valuenow')).toBe('480')
  key(other, 'ArrowRight'); await settle()
  expect(other.getAttribute('aria-valuenow')).toBe('336')
  key(line, 'Enter'); await settle()
  expect(away('list')).toBe(true)
  expect((document.activeElement as HTMLElement).getAttribute('aria-label')).toBe('Show Jobs')
  expect(JSON.parse(localStorage.getItem('work')!)).toEqual({ list: 30, side: 21, away: ['list'] })
  await press(button('Show Jobs'))
  expect([away('list'), at()]).toEqual([false, 'row'])
})

test('dragged it follows the hand, far below its least it is put away, and two presses undo it', async () => {
  const { lines, away, root } = await panes({ props: { remember: 'work' } })
  const line = () => lines()[0]!
  const box = root.querySelector<HTMLElement>('.ui-panes')!
  const point = async (type: string, clientX: number, timeStamp = 0) => {
    const event = new MouseEvent(type, { bubbles: true, clientX, button: 0 })
    Object.defineProperty(event, 'timeStamp', { value: timeStamp })
    Object.assign(line(), { setPointerCapture: () => undefined })
    line().dispatchEvent(event)
    await settle()
  }
  await point('pointerdown', 320); await point('pointermove', 321)
  expect(box.style.getPropertyValue('--_list')).toBe('20rem')
  await point('pointermove', 384)
  expect(box.style.getPropertyValue('--_list')).toBe('24rem')
  expect(localStorage.getItem('work')).toBeNull()
  await point('pointermove', 20)
  expect(box.style.getPropertyValue('--_list')).toBe('0rem')
  await point('pointermove', 400); await point('pointerup', 400)
  expect(JSON.parse(localStorage.getItem('work')!)).toEqual({ list: 25 })
  for (const at of [1000, 1200]) { await point('pointerdown', 400, at); await point('pointerup', 400, at) }
  expect(box.style.getPropertyValue('--_list')).toBe('20rem')
  await point('pointerdown', 320); await point('pointermove', 40); await point('pointerup', 40)
  expect(away('list')).toBe(true)
})

test('what was kept is there again, and what is not to be read is as if it were not', async () => {
  localStorage.setItem('work', JSON.stringify({ list: 25, away: ['side'] }))
  const { root, seen, button } = await panes({ props: { remember: 'work' } })
  expect([root.querySelector<HTMLElement>('.ui-panes')!.style.getPropertyValue('--_list'), seen()]).toEqual(['25rem', ['list', 'main']])
  expect(button('Customer')).toBeDefined()
  localStorage.setItem('work', '[broken')
  expect((await panes({ props: { remember: 'work' } })).seen()).toEqual(['list', 'main', 'side'])
})

test('another record begins at its top, and who was at something that only the last one had is at its title', async () => {
  const { now, pane, at, root } = await panes()
  pane('main').scrollTop = 120
  root.querySelector<HTMLElement>('#act')!.focus()
  now.of = 'b'
  await settle()
  // The button stayed, and nobody could hear from it that it is about another one now.
  expect([pane('main').scrollTop, at(), pane('main').querySelector('[aria-live]')!.textContent]).toEqual([0, 'act', 'One'])
  now.props = { ready: true }
  now.of = 'c'
  await settle()
  expect(at()).toBe('One')
})

test('a double press puts a pane away once: its way back comes up in the same place', async () => {
  const { button, away } = await panes()
  const press = async (label: string, detail: number) => { button(label).dispatchEvent(new MouseEvent('click', { bubbles: true, detail })); await settle() }
  await press('Hide Jobs', 1)
  await press('Show Jobs', 2)
  expect(away('list')).toBe(true)
  await press('Show Jobs', 1)
  expect(away('list')).toBe(false)
})

/** Longer than Panes waits for the router of a page. */
const later = () => wait(180)
async function onPhone(state: Partial<State> = {}) {
  width = window.innerWidth = 390
  history.replaceState(null, '', '/jobs')
  const all = await panes(state)
  const touch = async (element: HTMLElement) => { element.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true })); await all.press(element) }
  return { ...all, touch }
}

test('on a phone Back closes what is open instead of leaving the page, and the arrow leaves no step behind', async () => {
  const { touch, root, seen, now, button } = await onPhone()
  const length = history.length
  await touch(root.querySelector<HTMLElement>('#row')!); await later()
  await touch(button('Customer')); await later()
  expect([seen(), location.pathname, history.length]).toEqual([['side'], '/jobs', length + 2])
  history.back(); await later()
  expect(seen()).toEqual(['main'])
  history.back(); await later()
  expect([seen(), now.at]).toEqual([['list'], 'list'])
  history.forward(); await later()
  expect(seen()).toEqual(['main'])
  await touch(button('Back to Jobs')); await later()
  expect([seen(), history.state]).toEqual([['list'], null])
})

test('opened at the main one, Back from beside it goes there and not to the list', async () => {
  const { touch, seen, now, button } = await onPhone({ at: 'main' })
  await touch(button('Customer')); await later()
  expect(seen()).toEqual(['side'])
  history.back(); await later()
  expect([seen(), now.at, history.state]).toEqual([['main'], 'main', null])
})

test('loaded again with nothing open, it leaves no step for which Back would do nothing', async () => {
  const { touch, root } = await onPhone()
  await touch(root.querySelector<HTMLElement>('#row')!); await later()
  const left = history.state as Record<string, number[]>
  expect(Object.values(left)).toEqual([[1]])
  unmountAll()
  // The names of a new page begin anew, like after a reload.
  const { seen } = await panes()
  await later()
  expect([seen(), history.state]).toEqual([['list'], null])
})

test('a page that keeps what is open in its address, or a narrow place on a wide screen, gets no step from Panes', async () => {
  const { touch, root, now } = await onPhone()
  root.querySelector<HTMLElement>('#row')!.addEventListener('click', () => { history.pushState(null, '', '/jobs/1') })
  await touch(root.querySelector<HTMLElement>('#row')!); await later()
  expect([now.at, location.pathname, history.state]).toEqual(['main', '/jobs/1', null])
  now.at = 'list'
  window.innerWidth = 1280
  measures.report(); await later()
  await touch(root.querySelector<HTMLElement>('#act')!)
  now.at = 'main'; await later()
  expect(history.state).toBeNull()
})

test('what is opened covers the screen of a phone from the way in to the end of the way out', async () => {
  const { root, now, touch, button } = await onPhone({ props: { covers: 'opened' } })
  const covers = () => root.querySelector<HTMLElement>('.ui-panes')!.dataset['covers']
  expect(covers()).toBeUndefined()
  await touch(root.querySelector<HTMLElement>('#row')!)
  expect(covers()).toBe('opened in')
  let done = () => {}
  const finished = new Promise<void>((resolve) => { done = resolve })
  Object.assign(root.querySelector<HTMLElement>('[data-pane="main"]')!, { getAnimations: () => [{ finished }] })
  await touch(button('Back to Jobs'))
  expect(covers()).toBe('opened out')
  done(); await settle()
  expect(covers()).toBeUndefined()
  now.props = { covers: 'always' }; await settle()
  expect(covers()).toBe('always in')
  await resize(1280)
  expect(covers()).toBeUndefined()
})

test('what stands in the slot of the second line is said in full when it is cut', async () => {
  const wide = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollWidth')!
  Object.defineProperty(Element.prototype, 'scrollWidth', { configurable: true, get(this: Element) { return this.classList.contains('ui-pane-head__subtitle') ? 2000 : 0 } })
  try {
    const text = ref('KARTENZAHLUNG 26.11.')
    const { root } = mount(defineComponent(() => () => h(Panes as Component, { main: { label: 'Line' } }, { main: () => h(PaneHead, { title: 'Fuel' }, { subtitle: () => h('span', { lang: 'de' }, text.value) }) })))
    await settle()
    const line = root.querySelector('.ui-pane-head__subtitle')!
    line.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }))
    await settle()
    const tip = (): string | undefined => line.querySelector('.ui-tooltip')?.textContent.trim()
    expect(tip()).toBe('KARTENZAHLUNG 26.11.')
    text.value = 'RE 0183 + 0189'
    await settle()
    expect(tip()).toBe('RE 0183 + 0189')
  } finally {
    Object.defineProperty(Element.prototype, 'scrollWidth', wide)
  }
})

/** A way out that lasts until `arrive` is called. */
function slow(pane: HTMLElement): { arrive: () => Promise<void> } {
  let done = () => {}
  const finished = new Promise<void>((resolve) => { done = resolve })
  Object.assign(pane, { getAnimations: () => [{ finished }] })
  return { arrive: async () => { done(); await settle() } }
}

test('what is closed keeps what it showed until it is gone, whatever the page has open by then', async () => {
  width = 390
  const at = ref<PaneName>('main')
  const open = ref<{ name: string } | undefined>({ name: 'Queller' })
  const Way = defineComponent((_, { slots }) => () => h('footer', slots['default']?.()))
  const { root } = mount(defineComponent(() => () => h(Panes as Component, {
    'list': { label: 'Lines' }, 'main': { label: '' }, 'modelValue': at.value,
    'onUpdate:modelValue': (to: PaneName) => { at.value = to; if (to === 'list') open.value = undefined },
  }, {
    list: () => h('button', { id: 'row', onClick: () => { open.value = { name: 'Moewe' }; at.value = 'main' } }, 'Row'),
    main: () => open.value ? [h(PaneHead, { title: open.value.name }), h('input', { id: 'say', name: 'say', type: 'radio', checked: true }), h(Way, () => open.value?.name)] : h('p', 'Nothing is open'),
  })))
  measures = TestResizeObserver.last!
  await settle(); await wait(60)
  const main = root.querySelector<HTMLElement>('[data-pane="main"]')!
  const own = () => main.querySelector(':scope > .ui-pane__inner')!.textContent
  const picture = () => main.querySelector<HTMLElement>('.ui-pane__was')
  const back = () => root.querySelector<HTMLButtonElement>('.ui-pane-head__way')!
  let { arrive } = slow(main)
  back().click(); await settle()
  expect([own(), picture()?.textContent]).toEqual(['Nothing is open', 'QuellerQueller'])
  // Nobody finds a second one of anything in it.
  expect([picture()!.querySelectorAll('[id], [name]').length, main.hasAttribute('inert')]).toEqual([0, true])
  await arrive()
  expect(picture()).toBeNull()
  // Turned round halfway, the pane is there itself at once.
  ;({ arrive } = slow(main))
  root.querySelector<HTMLElement>('#row')!.click(); await settle()
  back().click(); await settle()
  expect(picture()?.textContent).toBe('MoeweMoewe')
  root.querySelector<HTMLElement>('#row')!.click(); await settle()
  expect([own(), picture()]).toEqual(['MoeweMoewe', null])
  await arrive()
})

test('a pane in which nothing changes goes as it is, and one that does not move at once', async () => {
  width = 390
  const { root, now, press, button } = await panes({ at: 'main', side: false })
  await wait(60)
  const main = root.querySelector<HTMLElement>('[data-pane="main"]')!
  const picture = () => main.querySelector('.ui-pane__was')
  const { arrive } = slow(main)
  await press(button('Back to Jobs'))
  expect(picture()).toBeNull()
  await arrive()
  // It has gone: what comes into it now is nobody's farewell.
  now.props = { ready: true }; await settle()
  expect(picture()).toBeNull()
  now.at = 'main'; await settle()
  Object.assign(main, { getAnimations: () => [] })
  now.props = {}
  now.at = 'list'; await settle()
  expect(picture()).toBeNull()
})
