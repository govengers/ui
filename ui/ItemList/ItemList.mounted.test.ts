// ItemList mounted: one stop of Tab, the keys, a held key, what happens to mark and focus when a row goes
// or changes its group, new rows that wait, ticking with Shift, folding, pulling, and what stands there without rows.
import { afterEach, beforeEach, expect, spyOn, test } from 'bun:test'
import { defineComponent, h, nextTick, reactive, type Component } from 'vue'
import { key, mount, settle } from '../../scripts/test/mount'
import Button from '../Button/Button.vue'
import * as changed from '../changed'
import * as rows from '../rows'
import { shortcuts, singleKeys } from '../shortcuts'
import ItemList, { type ItemGroup, type ListItem } from './ItemList.vue'

// Calls that other tests left open would count as the person's own here.
let own = false
let isOwn: ReturnType<typeof spyOn<typeof changed, 'isOwn'>>
beforeEach(() => { own = false; isOwn = spyOn(changed, 'isOwn').mockImplementation(() => own) })
afterEach(() => { isOwn.mockRestore(); singleKeys.value = true })
const item = (id: string, more: Partial<ListItem> = {}): ListItem => ({ id, title: `Row ${id}`, ...more })
interface State { groups: ItemGroup[]; current: string | null; selected: string[]; folded: string[]; opened: string[]; done: string[]; more: Record<string, unknown> }

function list(state: Partial<State> = {}, slots: Record<string, unknown> = {}) {
  const now = reactive<State>({ groups: [{ id: 'one', label: 'One', items: ['a', 'b', 'c'].map((id) => item(id)) }, { id: 'two', label: 'Two', items: [item('d')] }], current: 'a', selected: [], folded: [], opened: [], done: [], more: {}, ...state })
  let exposed: { focus: (id?: string) => void; next: () => string | undefined } | undefined
  const view = mount(defineComponent(() => () => h(ItemList as Component, {
    'label': 'Work', 'groups': now.groups, ...now.more,
    'ref': (each: unknown) => { exposed = each as typeof exposed },
    'modelValue': now.current, 'onUpdate:modelValue': (id: string | null) => { now.current = id },
    'selected': now.selected, 'onUpdate:selected': (ids: string[]) => { now.selected = ids },
    'folded': now.folded, 'onUpdate:folded': (ids: string[]) => { now.folded = ids },
    'onOpen': ({ id }: ListItem) => now.opened.push(id),
  }, slots)))
  const { root } = view
  const row = (id: string) => root.querySelector<HTMLElement>(`[data-row="${id}"]`)!
  const press = (id: string) => row(id).querySelector<HTMLElement>('.ui-item__press')!
  const ids = () => [...root.querySelectorAll<HTMLElement>('.ui-item')].map((each) => each.dataset['row'])
  const at = () => (document.activeElement?.closest<HTMLElement>('[data-row]')?.dataset['row'])
  const without = (id: string) => { now.groups = now.groups.map((group) => ({ ...group, items: group.items.filter((each) => each.id !== id) })) }
  return { root, now, row, press, ids, at, without, list: () => exposed! }
}
const click = (element: Element, init: MouseEventInit = {}) => element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, ...init }))

test('the rows are one stop of Tab, at the current one, with its own controls and nobody else\'s', async () => {
  const { root, now, press } = list({ current: 'b' }, { action: () => h(Button, null, () => 'Do it') })
  await settle()
  const stops = () => [...root.querySelectorAll<HTMLElement>('button')].filter((each) => each.tabIndex === 0).map((each) => each.closest<HTMLElement>('[data-row]')?.dataset['row'])
  expect(stops()).toEqual(['b', 'b'])
  expect(press('b').getAttribute('aria-current')).toBe('true')
  now.current = 'd'
  await settle()
  expect(stops()).toEqual(['d', 'd'])
})

test('to a row that has just come the list glides when it is opened, to every other one, and to it the next time, it is simply there', async () => {
  const { now } = list({ current: 'a' })
  await settle()
  const reveal = spyOn(rows, 'reveal').mockImplementation(() => {})
  const go = async (id: string): Promise<unknown> => { now.current = id; await settle(); const [row, glide] = reveal.mock.lastCall!; return [row.dataset['row'], glide] }
  now.groups = now.groups.map((group) => (group.id === 'two' ? { ...group, items: [...group.items, item('new')] } : group))
  await settle()
  expect(await go('d')).toEqual(['d', false])
  expect(await go('new')).toEqual(['new', true])
  expect(await go('a')).toEqual(['a', false])
  expect(await go('new')).toEqual(['new', false])
  // Another list has nothing new.
  now.more = { of: 'other' }
  now.groups = [{ id: 'one', label: 'One', items: [item('x'), item('y')] }]
  await settle()
  expect(await go('y')).toEqual(['y', false])
  reveal.mockRestore()
})

test('when the page makes another row the current one, the keys go on there and not where they were before', async () => {
  const { now, press, at, list: exposed } = list({ current: 'a' })
  await settle()
  press('a').focus()
  key(press('a'), 'ArrowDown')
  await settle()
  expect(at()).toBe('b')
  ;(document.activeElement as HTMLElement).blur()
  now.current = 'd'
  await settle()
  exposed().focus()
  expect(at()).toBe('d')
})

test('a group is named by its head, whatever its key is made of', async () => {
  const { root } = list({ groups: [{ id: 'until 07:30', label: 'Until 07:30', items: [item('a')] }] })
  await settle()
  const by = root.querySelector('.ui-item-list__group')!.getAttribute('aria-labelledby')!
  expect(document.getElementById(by)?.textContent).toContain('Until 07:30')
  expect(by).not.toContain(' ')
})

test('rows with a box to tick are one stop of Tab, too: the row, then its box', async () => {
  const { root } = list({ current: 'b', more: { selectable: true } })
  await settle()
  const stops = [...root.querySelectorAll<HTMLElement>('button, input')].filter((each) => each.tabIndex === 0)
  expect(stops.map((each) => [each.tagName, each.closest<HTMLElement>('[data-row]')?.dataset['row']])).toEqual([['BUTTON', 'b'], ['INPUT', 'b']])
})

test('what is unread is said, not only drawn', async () => {
  const { press } = list({ groups: [{ id: 'one', label: '', items: [item('a', { unread: true }), item('b', { unread: false }), item('c')] }] })
  await settle()
  expect(['a', 'b', 'c'].map((id) => press(id).textContent!.trim())).toEqual(['Unread, Row a', 'Row b', 'Row c'])
})

test('arrows and J, K go from row to row over the groups with the focus and the mark, and stop at the ends', async () => {
  const { now, press, at } = list()
  await settle()
  press('a').focus()
  key(press('a'), 'ArrowDown'); await settle()
  expect([at(), now.current]).toEqual(['b', 'b'])
  key(press('b'), 'j', { code: 'KeyJ' }); await settle()
  key(press('c'), 'ArrowDown'); await settle()
  expect([at(), now.current]).toEqual(['d', 'd'])
  key(press('d'), 'ArrowDown'); await settle()
  expect(at()).toBe('d')
  key(press('d'), 'Home'); await settle()
  expect(now.current).toBe('a')
  singleKeys.value = false
  key(press('a'), 'j', { code: 'KeyJ' }); await settle()
  expect(now.current).toBe('a')
  expect(now.opened).toEqual([])
})

test('while a key is held the mark goes along and the page hears of the last row only', async () => {
  const { now, press, row, at } = list()
  await settle()
  press('a').focus()
  key(press('a'), 'ArrowDown', { repeat: true }); await settle()
  key(press('b'), 'ArrowDown', { repeat: true }); await settle()
  expect([at(), now.current, 'current' in row('c').dataset]).toEqual(['c', 'a', true])
  await new Promise((resolve) => setTimeout(resolve, 170))
  expect(now.current).toBe('c')
})

test('where a row opens a page of its own, the keys move the focus alone and a press opens', async () => {
  const { now, press, at } = list({ current: null, more: { follow: false } })
  await settle()
  press('a').focus()
  key(press('a'), 'ArrowDown'); await settle()
  expect([at(), now.current]).toEqual(['b', null])
  click(press('b')); await settle()
  expect([now.current, now.opened]).toEqual(['b', ['b']])
})

test('a row behind which nothing stands is gone to and read out, and pressing it does nothing', async () => {
  const { now, press, at } = list({ groups: [{ id: 'one', label: 'One', items: [item('a'), item('b', { still: true }), item('c')] }], more: { follow: false } })
  await settle()
  press('a').focus()
  key(press('a'), 'ArrowDown')
  await settle()
  expect(at()).toBe('b')
  expect(press('b').getAttribute('aria-disabled')).toBe('true')
  click(press('b'))
  await settle()
  expect([now.opened, now.current]).toEqual([[], 'a'])
})

test('a row that is gone hands the mark and the focus to the next in its group, on the same control', async () => {
  const { now, row, without } = list({ current: 'b' }, { action: () => h(Button, null, () => 'Do it') })
  await settle()
  row('b').querySelector<HTMLElement>('.ui-item__action button')!.focus()
  without('b'); await settle()
  expect(now.current).toBe('c')
  expect(document.activeElement).toBe(row('c').querySelector('.ui-item__action button'))
  without('c'); await settle()
  expect(now.current).toBe('a')
  without('a'); await settle()
  expect(now.current).toBe('d')
})

test('the last row leaves the focus to what stands in its place', async () => {
  const { root, now, press, without } = list({ groups: [{ id: 'one', label: '', items: [item('a')] }] }, { empty: () => h('button', { id: 'new' }, 'New') })
  await settle()
  press('a').focus()
  without('a'); await settle()
  expect(now.current).toBeNull()
  expect(document.activeElement).toBe(root.querySelector('#new'))
})

test('another list forgets nothing: a search that hides the current row does not choose another one', async () => {
  const { now } = list({ current: 'b', more: { of: '' } })
  await settle()
  now.more = { of: 'row d' }
  now.groups = [{ id: 'two', label: 'Two', items: [item('d')] }]
  await settle()
  expect(now.current).toBe('b')
})

test('a row that changes its group keeps the focus, and next() goes on before it does', async () => {
  const { now, press, at, list: exposed } = list({ current: 'a' })
  await settle()
  press('a').focus()
  const move = (id: string) => { now.groups = [{ ...now.groups[0]!, items: now.groups[0]!.items.filter((each) => each.id !== id) }, { ...now.groups[1]!, items: [...now.groups[1]!.items, item(id)] }] }
  move('a'); await settle()
  expect([at(), now.current]).toEqual(['a', 'a'])
  press('b').focus()
  now.current = 'b'; await settle()
  expect(exposed().next()).toBe('c')
  move('b'); await settle()
  expect([at(), now.current]).toEqual(['c', 'c'])
})

test('a new row waits while the focus is in the list, and comes in when asked for or when nobody is there', async () => {
  const { root, now, press, ids, at } = list()
  await settle()
  const push = (id: string) => { now.groups = [{ ...now.groups[0]!, items: [item(id), ...now.groups[0]!.items] }, now.groups[1]!] }
  press('b').focus()
  push('n1'); await settle()
  expect(ids()).toEqual(['a', 'b', 'c', 'd'])
  expect(root.querySelector('.ui-item-list__count')?.textContent).toBe('4')
  push('n2'); await settle()
  const button = root.querySelector<HTMLButtonElement>('.ui-item-list__new button')!
  expect(button.textContent).toContain('2 new')
  click(button); await settle()
  expect(ids()).toEqual(['n2', 'n1', 'a', 'b', 'c', 'd'])
  expect(at()).toBe('n2')
  push('n3'); await settle()
  expect(ids()).not.toContain('n3')
  ;(document.activeElement as HTMLElement).blur(); await settle()
  expect(ids()[0]).toBe('n3')
})

test('what the person brought back, what comes at the end and another list do not wait', async () => {
  const { root, now, press, ids } = list({ more: { of: 1 } })
  await settle()
  press('b').focus()
  own = true
  now.groups = [{ ...now.groups[0]!, items: [item('undone'), ...now.groups[0]!.items] }, now.groups[1]!]; await settle()
  own = false
  expect(ids()[0]).toBe('undone')
  now.groups = [now.groups[0]!, { ...now.groups[1]!, items: [...now.groups[1]!.items, item('end')] }]; await settle()
  expect(ids().at(-1)).toBe('end')
  now.more = { of: 2 }
  now.groups = [{ ...now.groups[0]!, items: [item('other'), ...now.groups[0]!.items] }, now.groups[1]!]; await settle()
  expect(ids()[0]).toBe('other')
  expect(root.querySelector('.ui-item-list__new button')).toBeNull()
})

test('ticking: X, Shift with an arrow or a press, all, and Escape; the bar says how many', async () => {
  const { root, now, press, row } = list({ more: { selectable: true } }, { bulk: ({ selected }: { selected: string[] }) => h('button', { class: 'pay' }, `Pay ${selected.length}`) })
  await settle()
  expect(row('a').querySelector('input')!.getAttribute('aria-labelledby')).toBeTruthy()
  press('a').focus()
  key(press('a'), 'x', { code: 'KeyX' }); await settle()
  key(press('a'), 'ArrowDown', { shiftKey: true }); await settle()
  expect(now.selected).toEqual(['a', 'b'])
  expect(now.current).toBe('a')
  click(press('d'), { shiftKey: true }); await settle()
  expect([...now.selected].sort()).toEqual(['a', 'b', 'c', 'd'])
  expect(now.opened).toEqual([])
  expect(root.querySelector('.ui-item-list__words')!.textContent).toBe('4 selected')
  expect(root.querySelector('.pay')!.textContent).toBe('Pay 4')
  key(document.activeElement!, 'Escape'); await settle()
  expect(now.selected).toEqual([])
  key(document.activeElement!, 'a', { ctrlKey: true, code: 'KeyA' }); await settle()
  expect(now.selected).toHaveLength(4)
})

test('a click takes the focus, also where the browser leaves a Button without it', async () => {
  const { now, press, at } = list()
  await settle()
  // As Safari does: the click comes without a focus before it.
  click(press('b')); await settle()
  expect(at()).toBe('b')
  key(document.activeElement!, 'ArrowDown'); await settle()
  expect(now.current).toBe('c')
})

test('in Panes J and K go on while one reads what is open; the focus stays there, and the overview says it once', async () => {
  const now = reactive({ current: 'a' as string | null })
  const { root } = mount(defineComponent(() => () => h('div', { class: 'ui-panes' }, [
    h('section', { 'data-pane': 'list' }, h(ItemList as Component, { 'label': 'Work', 'items': ['a', 'b', 'c'].map((id) => item(id)), 'modelValue': now.current, 'onUpdate:modelValue': (id: string | null) => { now.current = id } })),
    h('section', { 'data-pane': 'main' }, [h('button', { id: 'answer' }, 'Answer'), h('input', { id: 'field' })]),
  ])))
  await settle()
  const answer = root.querySelector<HTMLElement>('#answer')!
  answer.focus()
  key(answer, 'j', { code: 'KeyJ' }); await settle()
  expect([now.current, document.activeElement]).toEqual(['b', answer])
  key(answer, 'k', { code: 'KeyK' }); await settle()
  key(answer, 'k', { code: 'KeyK' }); await settle()
  expect(now.current).toBe('a')
  key(answer, 'ArrowDown'); await settle()
  expect(now.current).toBe('a')
  const field = root.querySelector<HTMLElement>('#field')!
  field.focus()
  key(field, 'j', { code: 'KeyJ' }); await settle()
  expect(now.current).toBe('a')
  const words = shortcuts.value.find(({ group }) => group === 'Work')!.shortcuts.map(({ label }) => label)
  expect(words.filter((word) => word === 'Next row')).toHaveLength(1)
})

test('in the only Panes of a page J and K are there on arrival, before anything has the focus', async () => {
  const now = reactive({ current: 'a' as string | null, more: false })
  const panes = (inner: unknown) => h('div', { class: 'ui-panes' }, [h('section', { 'data-pane': 'list' }, [inner as never])])
  mount(defineComponent(() => () => h('div', [
    panes(h(ItemList as Component, { 'label': 'Work', 'items': ['a', 'b', 'c'].map((id) => item(id)), 'modelValue': now.current, 'onUpdate:modelValue': (id: string | null) => { now.current = id } })),
    now.more ? panes(null) : null,
  ])))
  await settle()
  expect(document.activeElement).toBe(document.body)
  key(document.body, 'j', { code: 'KeyJ' }); await settle()
  expect([now.current, document.activeElement]).toEqual(['b', document.body])
  // Two of them, and nobody can say which is meant.
  now.more = true
  await settle()
  key(document.body, 'j', { code: 'KeyJ' }); await settle()
  expect(now.current).toBe('b')
})

test('the second half of a double click is not for the row that came up, and takes the focus nowhere', async () => {
  const { now, press } = list()
  await settle()
  press('a').focus()
  now.groups = [{ id: 'one', label: 'One', items: ['b', 'c'].map((id) => item(id)) }]
  await settle()
  const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true, detail: 2 })
  press('c').dispatchEvent(down)
  expect(down.defaultPrevented).toBe(true)
  click(press('c'), { detail: 2 }); await settle()
  expect([now.current, now.opened]).toEqual(['b', []])
})

test('a finger pulls a row aside: too little and it comes back, far enough and it is done', async () => {
  let at = 1000
  const send = (target: EventTarget, type: string, x: number, pointerType = 'touch'): void => {
    at += 100
    const event = new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, pointerType, clientX: x, clientY: 20 })
    Object.defineProperty(event, 'timeStamp', { value: at })
    target.dispatchEvent(event)
  }
  const { root, now, row, press, ids } = list({ more: { pulls: ({ id }: ListItem) => ({ right: { label: 'Done', icon: 'check', run: () => { now.done.push(id); now.groups = now.groups.map((group) => ({ ...group, items: group.items.filter((each) => each.id !== id) })) } }, left: id === 'a' ? { label: 'Later', icon: 'clock', run: () => { now.done.push(`later ${id}`) } } : undefined }) } })
  await settle()
  for (const each of root.querySelectorAll('.ui-item')) Object.defineProperty(each, 'offsetWidth', { value: 300 })
  const pull = (id: string, by: number, pointerType?: string): void => { send(press(id), 'pointerdown', 100, pointerType); for (const part of [0.5, 1, 1]) send(window, 'pointermove', 100 + by * part, pointerType) }
  const sign = () => root.querySelector<HTMLElement>('.ui-item-list__pull')
  pull('b', 60); await settle()
  expect([sign()!.textContent, sign()!.dataset['side'], sign()!.dataset['far']]).toEqual(['Done', 'right', 'false'])
  send(window, 'pointerup', 160); await settle()
  expect([sign(), now.done]).toEqual([null, []])
  pull('b', 160); await settle()
  expect(sign()!.dataset['far']).toBe('true')
  send(window, 'pointerup', 260); await settle()
  expect([now.done, ids(), sign()]).toEqual([['b'], ['a', 'c', 'd'], null])
  // This one is still there afterwards: it comes back.
  pull('a', -160); send(window, 'pointerup', -60); await settle()
  expect([now.done, row('a').dataset['pulled'], sign()]).toEqual([['b', 'later a'], undefined, null])
  // Nothing to the left, and nothing for a mouse.
  pull('c', -160); send(window, 'pointerup', -60); pull('c', 160, 'mouse'); send(window, 'pointerup', 260, 'mouse'); await settle()
  expect(now.done).toHaveLength(2)
})

test('a range with Shift begins at the row that was pressed last, else at the current one', async () => {
  const { now, press } = list({ current: 'b', more: { selectable: true } })
  await settle()
  click(press('d'), { shiftKey: true }); await settle()
  expect(now.selected).toEqual(['b', 'c', 'd'])
  click(press('c'), { shiftKey: true }); await settle()
  expect(now.selected).toEqual(['b', 'c'])
  now.selected = []
  click(press('a')); await settle()
  click(press('b'), { shiftKey: true }); await settle()
  expect(now.selected).toEqual(['a', 'b'])
})

test('a group folds and keeps its rows out of the way of the keys; its head says so', async () => {
  const { root, now, press, ids, at } = list({ folded: ['two'], current: 'c', groups: [{ id: 'one', label: 'One', items: [item('c')] }, { id: 'two', label: 'Two', folds: true, items: [item('d'), item('e')] }] })
  await settle()
  const head = root.querySelector<HTMLButtonElement>('.ui-item-list__fold')!
  expect([head.getAttribute('aria-expanded'), ids()]).toEqual(['false', ['c']])
  press('c').focus()
  key(press('c'), 'ArrowDown'); await settle()
  expect(at()).toBe('c')
  click(head); await settle()
  expect([head.getAttribute('aria-expanded'), now.folded, ids()]).toEqual(['true', [], ['c', 'd', 'e']])
})

test('nothing, not yet, and why not', async () => {
  let asked = 0
  const { root, now } = list({ groups: [], current: null, more: { loading: true } })
  await settle()
  expect(root.querySelector('.ui-skeleton')).not.toBeNull()
  expect(root.querySelector('.ui-skeleton__lead')).toBeNull()
  // Rows that begin with a face keep its place, or their words would move as they come.
  expect(list({ groups: [], more: { loading: true } }, { lead: () => 'IV' }).root.querySelector('.ui-skeleton__lead')).not.toBeNull()
  now.more = { loading: false, error: 'The list could not be read.', onRetry: () => { asked += 1 } }
  await settle()
  expect(root.querySelector('[role="alert"]')!.textContent).toContain('The list could not be read.')
  click(root.querySelector('[role="alert"] button')!); await settle()
  expect(asked).toBe(1)
  now.groups = [{ id: 'one', label: 'One', items: [], empty: 'Nothing waits for you.' }]
  await settle()
  expect(root.textContent).toContain('Nothing waits for you.')
  expect(root.querySelector('.ui-item-list__stale')!.textContent).toContain('could not be read')
  now.groups = []; now.more = {}
  await nextTick()
  expect(root.textContent).toContain('No results')
})

test('as soon as the held key is let go, or another one is pressed, the page knows the row that is marked', async () => {
  const { now, press } = list()
  await settle()
  press('a').focus()
  key(press('a'), 'ArrowDown', { repeat: true }); await settle()
  key(press('b'), 'ArrowDown', { repeat: true }); await settle()
  expect(now.current).toBe('a')
  window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowDown' }))
  expect(now.current).toBe('c')
  key(press('c'), 'ArrowUp', { repeat: true }); await settle()
  expect(now.current).toBe('c')
  key(press('b'), 'Enter')
  expect(now.current).toBe('b')
})

test('a row the page takes out of its own list hands on the mark, too, and not to a row in a folded group', async () => {
  const { now, list: exposed } = list({ current: 'b', folded: ['two'], groups: [{ id: 'one', label: 'One', items: ['a', 'b', 'c'].map((id) => item(id)) }, { id: 'two', label: 'Two', folds: true, items: [item('d')] }, { id: 'three', label: 'Three', items: [item('e')] }] })
  await settle()
  ;(now.groups[0]!.items as ListItem[]).splice(1, 1); await settle()
  expect(now.current).toBe('c')
  ;(now.groups[0]!.items as ListItem[]).splice(0, 1); await settle()
  expect(exposed().next()).toBe('e')
})

test('a new row waits while a finger is on the list, and a moment longer', async () => {
  const { now, press, ids } = list({ current: null })
  await settle()
  const touch = (target: EventTarget, type: string) => target.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, isPrimary: true, pointerType: 'touch' }))
  touch(press('b'), 'pointerdown')
  now.groups = [{ ...now.groups[0]!, items: [item('n'), ...now.groups[0]!.items] }, now.groups[1]!]; await settle()
  expect(ids()).not.toContain('n')
  touch(window, 'pointerup'); await settle()
  expect(ids()).not.toContain('n')
  await new Promise((resolve) => setTimeout(resolve, 320)); await settle()
  expect(ids()[0]).toBe('n')
})

test('a quick flick does nothing before its word was seen, and a pull that is refused says why and can be tried again', async () => {
  let at = 1000
  let refuse = true
  const send = (target: EventTarget, type: string, x: number, after = 100): void => {
    at += after
    const event = new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, pointerType: 'touch', clientX: x, clientY: 20 })
    Object.defineProperty(event, 'timeStamp', { value: at })
    target.dispatchEvent(event)
  }
  const { root, now, press } = list({ more: { pulls: ({ id }: ListItem) => ({ right: { label: 'Done', icon: 'check', run: async () => { if (refuse) throw Object.assign(new Error(), { status: 503 }); now.done.push(id) } } }) } })
  await settle()
  for (const each of root.querySelectorAll('.ui-item')) Object.defineProperty(each, 'offsetWidth', { value: 300 })
  send(press('b'), 'pointerdown', 100); send(window, 'pointermove', 130, 20); send(window, 'pointermove', 160, 20); send(window, 'pointerup', 160, 20); await settle()
  expect([now.done, root.querySelector('.ui-item-list__stale')]).toEqual([[], null])
  send(press('b'), 'pointerdown', 100); send(window, 'pointermove', 180); send(window, 'pointermove', 260); send(window, 'pointerup', 260); await settle(4)
  const why = () => root.querySelector<HTMLElement>('.ui-item-list__stale')
  expect(why()!.querySelector('p')!.textContent).toBe('Not done: “Done, Row b”Something went wrong on the server. Try again in a moment.')
  // Under another search it is not to be seen: nothing is done to it then, and it still says what was not done.
  const all = now.groups
  now.groups = [now.groups[1]!]; await settle()
  expect([[...why()!.querySelectorAll('button')].some((each) => each.textContent === 'Retry'), why()!.textContent.includes('Row b')]).toEqual([false, true])
  now.groups = all; await settle()
  refuse = false
  click([...why()!.querySelectorAll('button')].find((each) => each.textContent === 'Retry')!); await settle(3)
  expect([now.done, why()]).toEqual([['b'], null])
})

/** A finger that pulls a row over to the right, far enough. */
let clock = 1000
function pullOver(press: HTMLElement): void {
  Object.defineProperty(press.closest('.ui-item')!, 'offsetWidth', { value: 300, configurable: true })
  const send = (target: EventTarget, type: string, x: number): void => {
    clock += 100
    const event = new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, pointerType: 'touch', clientX: x, clientY: 20 })
    Object.defineProperty(event, 'timeStamp', { value: clock })
    target.dispatchEvent(event)
  }
  send(press, 'pointerdown', 100); send(window, 'pointermove', 180); send(window, 'pointermove', 260); send(window, 'pointerup', 260)
}
const refusal = (): Error => Object.assign(new Error(), { status: 503 })

test('what is tried again is what was named: a row whose pull means something else by now offers nothing', async () => {
  const { root, now, press } = list()
  const pulls = (label: string) => ({ id }: ListItem) => ({ right: { label, icon: 'check', run: async () => { now.done.push(`${label} ${id}`); throw refusal() } } })
  now.more = { pulls: pulls('Approve') }
  await settle()
  pullOver(press('b')); await settle(4)
  const retry = () => [...root.querySelectorAll<HTMLElement>('.ui-item-list__stale button')].find((each) => each.textContent === 'Retry')
  expect([now.done, retry() !== undefined]).toEqual([['Approve b'], true])
  now.more = { pulls: pulls('Pay') }; await settle()
  expect([root.querySelector('.ui-item-list__stale p')!.textContent!.includes('Approve, Row b'), retry()]).toEqual([true, undefined])
})

test('a row whose call is on its way is out of reach of the keys and of the ticks, and comes back when it is refused', async () => {
  let refuse = (): void => {}
  const { now, row, press, at } = list({ more: { selectable: true, pulls: () => ({ right: { label: 'Done', icon: 'check', run: () => new Promise((_, reject) => { refuse = () => reject(refusal()) }) } }) } })
  await settle()
  pullOver(press('b')); await settle()
  expect(row('b').inert).toBe(true)
  press('a').focus()
  key(press('a'), 'a', { ctrlKey: true }); await settle()
  expect(now.selected).toEqual(['a', 'c', 'd'])
  key(press('a'), 'ArrowDown'); await settle()
  expect(at()).toBe('c')
  refuse(); await settle(3)
  expect(row('b').inert).toBe(false)
  key(press('c'), 'ArrowUp'); await settle()
  expect(at()).toBe('b')
})

test('what was refused stays until it is tried again or put aside, also when another one is refused after it', async () => {
  const { root, press } = list({ more: { pulls: () => ({ right: { label: 'Done', icon: 'check', run: () => Promise.reject(refusal()) } }) } })
  await settle()
  const says = () => root.querySelector('.ui-item-list__stale p')?.textContent?.replace(/Something.*/, '')
  pullOver(press('b')); await settle(4)
  pullOver(press('c')); await settle(4)
  expect(says()).toBe('Not done: “Done, Row c”')
  click(root.querySelector('.ui-item-list__stale button[aria-label="Close"]')!); await settle()
  expect(says()).toBe('Not done: “Done, Row b”')
  click(root.querySelector('.ui-item-list__stale button[aria-label="Close"]')!); await settle()
  expect(says()).toBeUndefined()
})

test('a group that begins with a new row waits with it, head and all', async () => {
  const { root, now, press, ids } = list()
  await settle()
  press('a').focus()
  now.groups = [{ id: 'now', label: 'Now', empty: 'Nothing', items: [item('n1')] }, ...now.groups]; await settle()
  expect([ids(), [...root.querySelectorAll('.ui-item-list__name')].map((each) => each.textContent!.trim())]).toEqual([['a', 'b', 'c', 'd'], ['One3', 'Two1']])
  click(root.querySelector('.ui-item-list__new button')!); await settle()
  expect(ids()).toEqual(['n1', 'a', 'b', 'c', 'd'])
})

test('a key draws two rows, however many groups there are', async () => {
  let drawn = 0
  const { press } = list({}, { text: () => { drawn += 1; return 'text' } })
  await settle()
  drawn = 0
  press('a').focus()
  key(press('a'), 'ArrowDown'); await settle()
  expect(drawn).toBe(2)
})

test('rows that can be ticked from now on have their boxes at once', async () => {
  const { root, now } = list({ groups: [{ id: '', label: '', items: ['a', 'b', 'c', 'd'].map((id) => item(id)) }], more: { selectable: false } })
  await settle()
  now.more = { selectable: true }; await settle()
  expect(root.querySelectorAll('.ui-item__check')).toHaveLength(4)
})

test('the bar says what is ticked and not to be seen', async () => {
  const { root, now } = list({ selected: ['a', 'd'], more: { selectable: true } })
  await settle()
  expect(root.querySelector('.ui-item-list__words')!.textContent).toBe('2 selected')
  now.groups = [now.groups[0]!]; await settle()
  expect(root.querySelector('.ui-item-list__words')!.textContent).toBe('2 selected, 1 not shown')
})

test('the way out of the ticks stands at their count, before what can be done with them', async () => {
  const { root } = list({ selected: ['a'], more: { selectable: true } }, { bulk: () => h('button', 'Move') })
  await settle()
  const [clear, move] = [...root.querySelectorAll('.ui-item-list__bar button')]
  expect([clear!.getAttribute('aria-label'), clear!.parentElement === root.querySelector('.ui-item-list__words')!.parentElement, move!.textContent]).toEqual(['Clear the selection', true, 'Move'])
})

test('while it is read once more the focus waits: at the button again when it failed again, in the rows when they come', async () => {
  const now = reactive({ items: [] as ListItem[], error: 'No answer.' as string | undefined, loading: false })
  const { root } = mount(defineComponent(() => () => h(ItemList as unknown as Component, { label: 'Rows', items: now.items, error: now.error, loading: now.loading, onRetry: () => { now.error = undefined; now.loading = true } })))
  await settle()
  const button = () => root.querySelector<HTMLElement>('.ui-item-list__none button')!
  button().focus(); click(button()); await settle(2)
  expect(document.activeElement).toBe(document.body)
  Object.assign(now, { error: 'Still no answer.', loading: false }); await settle(2)
  expect(document.activeElement).toBe(button())
  click(button()); await settle(2)
  Object.assign(now, { items: [item('a'), item('b')], loading: false }); await settle(2)
  expect(document.activeElement!.closest('[data-row]')?.getAttribute('data-row')).toBe('a')
})
test('tried again, the rows that come have the focus the button had', async () => {
  const failed = reactive({ groups: [] as { id: string; label: string; items: ListItem[] }[], error: 'No answer.' as string | undefined })
  const { root } = mount(defineComponent(() => () => h(ItemList as unknown as Component, { label: 'Rows', groups: failed.groups, error: failed.error, onRetry: () => { failed.error = undefined; failed.groups = [{ id: 'g', label: 'G', items: [item('a'), item('b')] }] } })))
  await settle()
  const button = root.querySelector<HTMLElement>('.ui-item-list__none button')!
  button.focus(); click(button); await settle(2)
  expect(document.activeElement!.closest('[data-row]')?.getAttribute('data-row')).toBe('a')
})

test('a row that goes while a key is held hands on the mark that was on its way', async () => {
  const { now, press, without } = list()
  await settle()
  press('a').focus()
  key(press('a'), 'ArrowDown', { repeat: true }); await settle()
  without('b'); await settle(2)
  expect(now.current).toBe('c')
  await new Promise((resolve) => setTimeout(resolve, 180))
  expect(now.current).toBe('c')
})

test('twice on the same row is meant, also when the rows were read anew between the two; on the row that moved up it is not', async () => {
  const { now, press, without } = list({ current: null })
  await settle()
  const twice = async (first: string, second: string, between: () => void) => {
    click(press(first)); between(); await settle()
    click(press(second), { detail: 2 }); await settle()
  }
  await twice('b', 'b', () => { now.groups = now.groups.map((group) => ({ ...group, items: group.items.map((each) => ({ ...each })) })) })
  expect(now.opened).toEqual(['b', 'b'])
  await twice('b', 'c', () => without('b'))
  expect(now.opened).toEqual(['b', 'b', 'b'])
})

test('where ticking is all one does, a press on the row does it, and the row is the box', async () => {
  const { now, row, press } = list({ groups: [{ id: '', label: '', items: ['a', 'b', 'c', 'd'].map((id) => item(id, { to: '/x', icon: 'check' })) }], current: null, more: { selectable: 'only' } })
  await settle()
  expect([press('b').tagName, press('b').getAttribute('role'), press('b').getAttribute('aria-checked')]).toEqual(['BUTTON', 'checkbox', 'false'])
  click(press('b')); await settle()
  expect([now.selected, now.opened, now.current, press('b').getAttribute('aria-checked')]).toEqual([['b'], [], null, 'true'])
  // The drawn box is there from the start and is no second control.
  expect([row('a').hasAttribute('data-swaps'), row('a').querySelector('.ui-item__check')!.hasAttribute('inert')]).toEqual([false, true])
  click(press('d'), { shiftKey: true }); await settle()
  expect(now.selected).toEqual(['b', 'c', 'd'])
  press('d').focus()
  expect(key(press('d'), 'Escape').defaultPrevented).toBe(false)
  expect(now.selected).toEqual(['b', 'c', 'd'])
  click(press('d')); await settle()
  expect(now.selected).toEqual(['b', 'c'])
})

test('the arrow keys go on from the box of a row, too', async () => {
  const { row, press, at } = list({ more: { selectable: true } })
  await settle()
  press('a').focus()
  const box = (id: string) => row(id).querySelector<HTMLInputElement>('input')!
  box('a').focus()
  key(box('a'), 'ArrowDown'); await settle()
  expect([at(), document.activeElement === box('b')]).toEqual(['b', true])
})
