// ItemList mounted: one stop of Tab, the keys, a held key, what happens to mark and focus when a row goes
// or changes its group, new rows that wait, ticking with Shift, folding, and what stands there without rows.
import { afterEach, beforeEach, expect, spyOn, test } from 'bun:test'
import { defineComponent, h, nextTick, reactive, type Component } from 'vue'
import { key, mount, settle } from '../../scripts/test/mount'
import Button from '../Button/Button.vue'
import * as changed from '../changed'
import { singleKeys } from '../shortcuts'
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
