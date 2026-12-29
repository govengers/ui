// Table mounted (D69): what a press and a key do, where the focus goes, what stays while something loads
// or fails. The slide itself, what sticks and the two-line rows are looked at in a browser.
import { expect, test } from 'bun:test'
import { createVNode, defineComponent, h, nextTick, reactive, ref, type Component } from 'vue'
import { useRouter, type Router } from 'vue-router'
import { key, mount, settle, type Mounted } from '../../scripts/test/mount'
import { TestResizeObserver } from '../../scripts/test/resize'
import { disown, own } from '../changed'
import { orderWords, type TableColumn } from './table'
import Table from './Table.vue'

interface Customer { id: string; name: string; city: string; owed: number }
const customers: Customer[] = [
  { id: 'a', name: 'Alder Media', city: 'Kiel', owed: 120 }, { id: 'b', name: 'Bo Li', city: 'Bremen', owed: 80 },
  { id: 'c', name: 'Café Süd', city: 'Kiel', owed: 45 }, { id: 'd', name: 'Dock 9', city: 'Bremen', owed: 5 },
]
const columns = [{ key: 'name', label: 'Name', sortable: true }, { key: 'city', label: 'City' }, { key: 'owed', label: 'Owed', align: 'end', sortable: 'desc' }]

/** A table whose models are kept like a page keeps them. */
function show(props: Record<string, unknown> = {}, slots: Record<string, (scope: never) => unknown> = {}) {
  const state = reactive<Record<string, unknown>>({ columns, rows: customers, rowKey: 'id', caption: 'Customers', ...props })
  for (const model of ['selected', 'sort', 'folded', 'opened', 'current', 'allMatching', 'widths']) state[`onUpdate:${model}`] = (value: unknown) => { state[model] = value }
  const view = mount(Table as Component, () => ({ ...state }), slots)
  const all = <E extends HTMLElement = HTMLElement>(selector: string): E[] => [...view.root.querySelectorAll<E>(selector)]
  const row = (name: string): HTMLElement => all('.ui-table__row').find((line) => line.textContent?.includes(name))!
  const box = (name: string): HTMLInputElement => row(name).querySelector<HTMLInputElement>('.ui-table__select input')!
  return { state, view, all, row, box }
}
const focused = (): string => document.activeElement?.closest('[data-line]')?.getAttribute('data-line') ?? document.activeElement?.tagName ?? ''

test('it is a table: heads with their order, the name of a row as its head, a box per row named after it', () => {
  const { all, row } = show({ selectable: true, sort: { key: 'owed', direction: 'desc' } })
  expect(all('thead th').map((head) => [head.textContent?.trim(), head.getAttribute('aria-sort')])).toEqual([['Select all', null], ['Name', null], ['City', null], ['Owed', 'descending']])
  expect(all('[role]').map((part) => part.getAttribute('role')).filter((role, index, list) => list.indexOf(role) === index)).toEqual(expect.arrayContaining(['table', 'rowgroup', 'row', 'columnheader', 'rowheader', 'cell']))
  expect(row('Bo Li').querySelector('th')!.textContent).toBe('Bo Li')
  expect(row('Bo Li').querySelector('.ui-checkbox')!.textContent).toBe('Select Bo Li')
})

test('a row that cannot be ticked has no box, and all are ticked without it', async () => {
  const { state, all, row } = show({ selectable: true, rowSelectable: ({ id }: Customer) => id !== 'b' })
  expect([row('Bo Li').querySelector('input'), row('Alder').querySelector('input')]).toEqual([null, expect.anything()])
  const box = all<HTMLInputElement>('thead input')[0]!
  box.click()
  await nextTick()
  expect([state['selected'], box.checked, box.indeterminate]).toEqual([['a', 'c', 'd'], true, false])
  box.click()
  await nextTick()
  expect(state['selected']).toEqual([])
})

test('a head sorts: the column starts as it says, a second press turns it round', async () => {
  const { state, all } = show()
  const heads = all<HTMLButtonElement>('thead button')
  heads[1]!.click()
  await nextTick()
  expect(state['sort']).toEqual({ key: 'owed', direction: 'desc' })
  heads[1]!.click()
  await nextTick()
  expect(state['sort']).toEqual({ key: 'owed', direction: 'asc' })
  heads[0]!.click()
  expect(state['sort']).toEqual({ key: 'name', direction: 'asc' })
})

test('a narrow table has its head in a bar: the box for all agrees with the head\'s, the menu offers the columns and both ways round', async () => {
  const { state, view, all, box } = show({ selectable: true, sort: { key: 'name', direction: 'asc' } })
  const bar = view.root.querySelector<HTMLElement>('.ui-table-phone-bar')!
  const choice = (label: string) => all<HTMLButtonElement>('.ui-table-phone-bar [role="menuitemradio"]').find((item) => item.querySelector('.ui-menu__text')!.textContent!.trim() === label)!
  const allBox = bar.querySelector<HTMLInputElement>('input')!
  expect(bar.querySelector('.ui-button')!.getAttribute('aria-label')).toBe('Sort by: Name, ascending')
  choice('Owed').click()
  await nextTick()
  expect(state['sort']).toEqual({ key: 'owed', direction: 'desc' })
  const checked = () => all('.ui-table-phone-bar [aria-checked="true"]').map((item) => item.querySelector('.ui-menu__text')!.textContent!.trim())
  expect(checked()).toEqual(['Owed', 'Largest first'])
  choice('Owed').click()
  await nextTick()
  expect(checked(), 'the one in use is no switch').toEqual(['Owed', 'Largest first'])
  choice('Smallest first').click()
  await nextTick()
  expect([state['sort'], ...checked()]).toEqual([{ key: 'owed', direction: 'asc' }, 'Owed', 'Smallest first'])
  box('Bo Li').click()
  await nextTick()
  expect([allBox.checked, allBox.indeterminate]).toEqual([false, true])
  allBox.click()
  await nextTick()
  expect([state['selected'], all<HTMLInputElement>('thead input')[0]!.checked]).toEqual([['b', 'a', 'c', 'd'], true])
})

test('Ctrl with Enter is the page\'s on a row that is no link, and another tab on one that is', () => {
  const opened: unknown[] = []
  const { row } = show({ selectable: true, onRowClick: (each: unknown) => opened.push(each) })
  row('Alder Media').focus()
  expect([key(row('Alder Media'), 'Enter', { ctrlKey: true }).defaultPrevented, key(row('Alder Media'), 'Enter', { metaKey: true }).defaultPrevented, opened.length]).toEqual([false, false, 0])
})

test('Enter on a row opens it once, is consumed and does not repeat; Enter on its box is the box\'s; a marked text is no press', () => {
  const opened: unknown[] = []
  const { row, box } = show({ selectable: true, onRowClick: (each: unknown) => opened.push(each) })
  const line = row('Alder Media')
  line.focus()
  const press = key(line, 'Enter')
  expect([opened.length, press.defaultPrevented]).toEqual([1, true])
  expect([key(line, 'Enter', { repeat: true }).defaultPrevented, opened.length]).toEqual([true, 1])
  box('Alder Media').focus()
  expect([key(box('Alder Media'), 'Enter').defaultPrevented, opened.length]).toEqual([false, 1])
  line.querySelector('td:last-child')!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  expect(opened.length).toBe(2)
  window.getSelection()!.selectAllChildren(line.querySelector('th')!)
  line.querySelector('th')!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  expect(opened.length).toBe(2)
  window.getSelection()!.removeAllRanges()
})

test('Space on a row ticks it, and held it ticks once', async () => {
  const { state, row } = show({ selectable: true, selected: [], onRowClick: () => undefined })
  const line = row('Alder Media')
  line.focus()
  key(line, ' ')
  await nextTick()
  expect([key(line, ' ', { repeat: true }).defaultPrevented, key(line, ' ', { repeat: true }).defaultPrevented]).toEqual([true, true])
  await nextTick()
  expect(state['selected']).toEqual(['a'])
})

test('rows that nobody listens to are no stops', () => {
  const { all } = show()
  expect(all('.ui-table__row[tabindex]')).toEqual([])
})

test('the arrow keys go from row to row and stop at the ends; as one stop, Tab knows only the row it left', async () => {
  const { row, all } = show({ onRowClick: () => undefined, oneStop: true, selectable: true })
  await nextTick()
  const stops = () => all('tbody *, tbody').filter((each) => each.tabIndex === 0 && each.matches('tr, input, button')).map((each) => each.closest('[data-line]')!.getAttribute('data-line'))
  expect(stops()).toEqual(['row:a', 'row:a'])
  row('Alder Media').focus()
  key(row('Alder Media'), 'ArrowDown')
  await nextTick()
  expect([focused(), stops()]).toEqual(['row:b', ['row:b', 'row:b']])
  key(row('Bo Li'), 'End')
  expect(focused()).toBe('row:d')
  key(row('Dock 9'), 'ArrowDown')
  expect(focused()).toBe('row:d')
  key(row('Dock 9'), 'Home')
  expect(focused()).toBe('row:a')
})

test('with a current row a press and the arrows only move it, Enter and a double press open', async () => {
  const opened: string[] = []
  const { state, row } = show({ current: 'a', onRowClick: (each: Customer) => opened.push(each.id) })
  row('Café Süd').querySelector('td')!.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
  await nextTick()
  expect([state['current'], row('Café Süd').getAttribute('aria-current'), opened]).toEqual(['c', 'true', []])
  row('Café Süd').focus()
  key(row('Café Süd'), 'ArrowUp')
  expect([state['current'], focused()]).toEqual(['b', 'row:b'])
  await nextTick()
  key(row('Bo Li'), 'Enter')
  row('Dock 9').querySelector('td')!.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }))
  expect([opened, state['current']]).toEqual([['b', 'd'], 'd'])
})

test('as tiles the rows stand beside each other: an arrow goes where it points, and the order stands over them', async () => {
  const { state, all, view } = show({ current: 'a', selectable: true }, { tile: (({ row }: { row: Customer }) => `Logo of ${row.name}`) as never })
  expect(all('.ui-table__tile').map((tile) => tile.textContent)).toEqual(customers.map(({ name }) => `Logo of ${name}`))
  expect(view.root.querySelector('.ui-table-phone-bar')!.getAttribute('data-when')).toBe('always')
  // Two beside each other, as a browser would lay them out.
  all('.ui-table__row').forEach((tile, index) => {
    Object.defineProperty(tile, 'offsetTop', { value: Math.floor(index / 2) * 200 })
    Object.defineProperty(tile, 'offsetLeft', { value: (index % 2) * 150 })
  })
  const press = async (name: string): Promise<unknown> => { key(document.activeElement!, name); await settle(); return state['current'] }
  all('.ui-table__row')[0]!.focus()
  expect([await press('ArrowDown'), await press('ArrowRight'), await press('ArrowUp'), await press('ArrowUp'), await press('ArrowLeft')]).toEqual(['c', 'd', 'b', 'b', 'a'])
})

test('a slot that comes makes tiles of the rows that are there, and rows again when it goes', async () => {
  const pictures = ref(false)
  const view = mount(defineComponent(() => () => h(Table as Component, { columns, rows: customers, rowKey: 'id', caption: 'Customers' }, pictures.value ? { tile: ({ row }: { row: Customer }) => row.name } : {})))
  const tiles = (): number => view.root.querySelectorAll('.ui-table__tile').length
  expect(tiles()).toBe(0)
  pictures.value = true
  await settle()
  expect([tiles(), view.root.querySelector('.ui-table')!.hasAttribute('data-tiles')]).toEqual([customers.length, true])
  pictures.value = false
  await settle()
  expect([tiles(), view.root.querySelector('.ui-table')!.hasAttribute('data-tiles')]).toEqual([0, false])
})

test('Shift ticks a range with the pointer and with the keys; Space ticks; the letter A with Ctrl ticks all', async () => {
  const { state, row, box } = show({ selectable: true, onRowClick: () => undefined })
  box('Alder Media').click()
  await nextTick()
  box('Café Süd').dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }))
  await nextTick()
  expect(state['selected']).toEqual(['a', 'b', 'c'])
  row('Café Süd').focus()
  key(row('Café Süd'), ' ')
  await nextTick()
  expect(state['selected']).toEqual(['a', 'b'])
  key(row('Café Süd'), 'a', { ctrlKey: true })
  await nextTick()
  expect(state['selected']).toHaveLength(4)
  state['selected'] = []
  await nextTick()
  row('Bo Li').focus()
  key(row('Bo Li'), 'ArrowDown', { shiftKey: true })
  expect([state['selected'], focused()]).toEqual([['b', 'c'], 'row:c'])
})

test('Escape clears the selection from inside the table, but not out of a field', async () => {
  const { state, view, box } = show({ selectable: true, selected: ['a', 'b'] }, { toolbar: () => h('input', { name: 'search' }), bulk: () => h('button', { class: 'act' }, 'Export') })
  key(view.root.querySelector('input[name="search"]')!, 'Escape')
  expect(state['selected']).toEqual(['a', 'b'])
  box('Bo Li').focus()
  key(box('Bo Li'), 'Escape')
  expect(state['selected']).toEqual([])
})

test('the bar gives the focus back when it goes: to the row that was ticked, or to the one in its place', async () => {
  const { state, view, box } = show({ selectable: true }, { bulk: () => h('button', { class: 'act' }, 'Delete') })
  const bar = () => view.root.querySelector<HTMLElement>('.ui-selection-bar')
  box('Bo Li').click()
  await nextTick()
  expect(bar()!.textContent).toContain('1 selected')
  bar()!.querySelector<HTMLButtonElement>('.ui-selection-bar__clear')!.focus()
  bar()!.querySelector<HTMLButtonElement>('.ui-selection-bar__clear')!.click()
  await settle(1)
  expect([state['selected'], focused()]).toEqual([[], 'row:b'])
  box('Bo Li').click()
  await nextTick()
  bar()!.querySelector<HTMLElement>('.act')!.focus()
  Object.assign(state, { rows: customers.filter((each) => each.id !== 'b'), selected: [] })
  await settle(1)
  expect(focused()).toBe('row:c')
})

test('a row that is taken away with the focus in it hands it to the next one', async () => {
  const { state, row } = show({ onRowClick: () => undefined })
  row('Bo Li').focus()
  state['rows'] = customers.filter((each) => each.id !== 'b')
  await settle(1)
  expect(focused()).toBe('row:c')
  state['rows'] = customers.slice(0, 1)
  await settle(1)
  expect(focused()).toBe('row:a')
})

test('all rows that are here are ticked: the rest that matches can be had too, and one row less ends that', async () => {
  const { state, view, all, box } = show({ selectable: true, matching: 1248 })
  const words = () => view.root.querySelector('.ui-selection-bar__words')!.textContent
  all<HTMLInputElement>('thead input')[0]!.click()
  await nextTick()
  const more = all<HTMLButtonElement>('.ui-selection-bar .ui-button').find((button) => button.textContent!.includes('Select all 1,248'))!
  expect(words()).toBe('4 selected')
  more.click()
  await nextTick()
  expect([state['allMatching'], words()]).toEqual([true, 'All 1,248 selected'])
  // The next page.
  state['rows'] = customers.slice(0, 2).map((each) => ({ ...each, id: `${each.id}2` }))
  await nextTick()
  await nextTick()
  expect([state['allMatching'], words(), all<HTMLInputElement>('.ui-table__select input').every((each) => each.checked)]).toEqual([true, 'All 1,248 selected', true])
  state['rows'] = customers
  await nextTick()
  box('Bo Li').click()
  await nextTick()
  expect([state['allMatching'], words()]).toEqual([false, '5 selected, 2 not shown'])
})

test('ticked rows that are not here are said, and what is said has its place before the first tick', async () => {
  const { state, view, box } = show({ selectable: true, selected: [] })
  const heard = view.root.querySelector('[role="status"]')!
  expect(heard.textContent).toBe('')
  box('Bo Li').click()
  await nextTick()
  expect(heard.textContent).toBe('1 selected')
  state['rows'] = customers.filter((each) => each.city === 'Kiel')
  await nextTick()
  box('Alder Media').click()
  await nextTick()
  expect([heard.textContent, view.root.querySelector('.ui-selection-bar__words')!.textContent]).toEqual(['2 selected, 1 not shown', '2 selected, 1 not shown'])
})

test('whoever goes back into the toolbar while rows are ticked has it, by key or by the magnifier, and the bar stands at the foot until nothing is ticked', async () => {
  const { state, view } = show({ selectable: true, selected: ['a'] }, { toolbar: () => h('input', { name: 'search' }) })
  await nextTick()
  const place = () => view.root.querySelector('.ui-table__top')!.getAttribute('data-place')
  const search = view.root.querySelector<HTMLElement>('[name="search"]')!
  expect(place()).toBe('top')
  search.focus()
  await nextTick()
  expect([place(), view.root.querySelector('[aria-label="Look for more to select"]')]).toEqual(['foot', null])
  state.selected = []
  await nextTick()
  state.selected = ['b']
  await nextTick()
  expect(place()).toBe('top')
  await nextTick()
  Bun.sleepSync(2)
  view.root.querySelector<HTMLElement>('[aria-label="Look for more to select"]')!.click()
  await nextTick()
  expect([place(), document.activeElement === search]).toEqual(['foot', true])
})

test('over a toolbar of words alone there is nothing to go back to, and no magnifier', async () => {
  const look = async (toolbar: () => unknown): Promise<boolean> => {
    const { view } = show({ selectable: true, selected: ['a'] }, { toolbar: toolbar as never })
    await nextTick()
    return view.root.querySelector('.ui-selection-bar__look') !== null
  }
  expect([await look(() => h('span', 'Tick the bills that go out.')), await look(() => h('input', { name: 'search' }))]).toEqual([false, true])
})

test('over a toolbar the bar goes on in words: all that are here, then all that match', async () => {
  const { state, view } = show({ selectable: true, selected: ['a'], matching: 90 }, { toolbar: () => h('input', { name: 'search' }), selection: (({ rows, words }: { rows: Customer[]; words: string }) => `${words}: ${rows.map((each) => each.owed).join('+')}`) as never })
  const offers = () => [...view.root.querySelectorAll('.ui-selection-bar .ui-button:not(.ui-selection-bar__look)')].map((button) => button.textContent!.trim())
  expect([offers(), view.root.querySelector('.ui-selection-bar__words')!.textContent]).toEqual([['Select these 4', 'Clear'], '1 selected: 120'])
  view.root.querySelector<HTMLButtonElement>('.ui-selection-bar .ui-button')!.click()
  await nextTick()
  expect([(state['selected'] as string[]).length, offers()]).toEqual([4, ['Select all 90', 'Clear']])
})

test('a range with Shift marks no text and takes the focus along; a plain press may mark some, and a field keeps its own', async () => {
  const { row, state } = show({ selectable: true, selected: [], onRowClick: () => undefined }, { 'cell-city': (() => h('input', { class: 'field' })) as never })
  const down = (target: Element, shiftKey: boolean) => { const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true, shiftKey }); target.dispatchEvent(event); return event.defaultPrevented }
  const cell = row('Café Süd').querySelector('th')!
  expect([down(cell, false), down(cell, true), down(row('Bo Li').querySelector('.field')!, true)]).toEqual([false, true, false])
  cell.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }))
  await nextTick()
  expect([state['selected'], focused()]).toEqual([['c'], 'row:c'])
})

test('a column with a width of its own to be there leaves a narrower table, with its sum, and comes back', async () => {
  const { all, state, view } = show({ columns: [columns[0], { ...columns[1], from: 40 }, columns[2]] }, { 'total-owed': () => '250' })
  const table = view.root.querySelector<HTMLElement>('.ui-table')!
  const wide = async (px: number): Promise<string[]> => {
    Object.defineProperty(table, 'clientWidth', { configurable: true, value: px })
    TestResizeObserver.last!.report()
    await nextTick()
    return all('thead th').map((head) => head.textContent!.trim())
  }
  expect(await wide(639)).toEqual(['Name', 'Owed'])
  expect([all('col').length, all('.ui-table__row')[0]!.children.length, all('tfoot tr > *').map((cell) => cell.getAttribute('colspan') ?? '1')]).toEqual([2, 2, ['1', '1']])
  expect(await wide(640)).toEqual(['Name', 'City', 'Owed'])
  state['sort'] = { key: 'city', direction: 'asc' }
  expect(await wide(400)).toEqual(['Name', 'City', 'Owed'])
})

test('the figure of a narrow row is there in two lines, though it had to leave the columns', async () => {
  const { all, view } = show({ columns: [columns[0], columns[1], { ...columns[2], from: 42, phone: 'figure' }] })
  const table = view.root.querySelector<HTMLElement>('.ui-table')!
  const wide = async (px: number): Promise<(string | null)[]> => {
    Object.defineProperty(table, 'clientWidth', { configurable: true, value: px })
    TestResizeObserver.last!.report()
    await nextTick()
    return [...all('.ui-table__row')[0]!.querySelectorAll<HTMLElement>('.ui-table__cell')].map((cell) => cell.getAttribute('data-label'))
  }
  expect([await wide(700), await wide(640), await wide(390)]).toEqual([['Name', 'City', 'Owed'], ['Name', 'City'], ['Name', 'City', 'Owed']])
})

test('a row that leads nowhere is no tab stop beside rows that do; the arrow keys go to it', () => {
  const { row } = show({ rowTo: (each: Customer) => (each.id === 'b' ? undefined : `/customers/${each.id}`) })
  expect([row('Bo Li').getAttribute('tabindex'), row('Café Süd').getAttribute('tabindex'), row('Café Süd').querySelector('a')!.tabIndex]).toEqual(['-1', null, 0])
  row('Alder Media').querySelector('a')!.focus()
  key(document.activeElement!, 'ArrowDown')
  expect(focused()).toBe('row:b')
})

test('a day at the end of a row says that it is no figure, in the head and in every row', () => {
  const { all } = show({ columns: [columns[0], { ...columns[1], align: 'end', kind: 'date' }, columns[2]] }, { 'total-owed': () => '250' })
  const days = (rows: string): (string | null)[] => all(`${rows} [data-align="end"]`).map((cell) => cell.getAttribute('data-day'))
  expect([days('thead'), days('tbody tr:first-child')]).toEqual([['true', null], ['true', null]])
})

test('it knows its room before the first frame, so a column that has none is never drawn', async () => {
  const own = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
  Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => 320 })
  try {
    const { all } = show({ columns: [columns[0], { ...columns[1], from: 40 }, columns[2]] })
    await nextTick()
    expect(all('thead th').map((head) => head.textContent!.trim())).toEqual(['Name', 'Owed'])
  } finally {
    Object.defineProperty(Element.prototype, 'clientWidth', own)
  }
})

test('when the last row goes, the columns stay where they stood', async () => {
  const { state, all } = show()
  for (const [index, head] of all('th[data-column]').entries()) head.getBoundingClientRect = () => ({ width: 100 + index * 50 }) as DOMRect
  state['rows'] = []
  await nextTick()
  expect(all('col').map((col) => col.style.width)).toEqual(['100px', '150px', ''])
  state['rows'] = customers
  await nextTick()
  expect(all('col').map((col) => col.style.width)).toEqual(['', '', ''])
})

test('with a sum at the foot the columns stay where they stand from the first tick on, until it is another list', async () => {
  const { state, all, box } = show({ selectable: true }, { 'total-owed': () => '€250' })
  for (const [index, head] of all('th[data-column]').entries()) head.getBoundingClientRect = () => ({ width: 100.5 + index * 50 }) as DOMRect
  const widths = () => all('col:not([class])').map((col) => col.style.width)
  expect(widths()).toEqual(['', '', ''])
  box('Bo Li').click()
  await nextTick()
  expect(widths()).toEqual(['100.5px', '150.5px', ''])
  state['selected'] = []
  state['rows'] = customers.slice(1)
  await nextTick()
  expect(widths()).toEqual(['100.5px', '150.5px', ''])
  state['rows'] = [{ id: 'x', name: 'Xaver', city: 'Köln', owed: 1 }, { id: 'y', name: 'Yara', city: 'Köln', owed: 2 }]
  await nextTick()
  expect(widths()).toEqual(['', '', ''])
})

test('a row the person deleted lets the next page up, a moment later: that one is not tinted as theirs', async () => {
  const { state, all } = show({ rows: customers.slice(0, 3) })
  await own(async () => {
    state['rows'] = customers.slice(1, 3)
    await nextTick()
  })
  state['rows'] = customers.slice(1)
  await nextTick()
  expect(all('.ui-table__row')).toHaveLength(3)
  expect(all('.ui-changed')).toHaveLength(0)
  state['rows'] = [customers[0], ...customers.slice(1)]
  await nextTick()
  expect(all('.ui-changed').map((line) => line.dataset['key'])).toEqual(['a'])
  disown()
})

test('groups: a head with count and sum, a fold, a box for its rows; the total stands at the foot', async () => {
  const sum = ({ rows }: { rows: Customer[] }) => String(rows.reduce((total, each) => total + each.owed, 0))
  const { state, all, view } = show({ groupBy: 'city', selectable: true }, { 'total-owed': sum as never })
  const heads = () => all('.ui-table__group').map((head) => [...head.children].map((cell) => cell.textContent?.replace(/^Select /, '')).join('|'))
  expect(heads()).toEqual(['Kiel|Kiel 2|165', 'Bremen|Bremen 2|85'])
  expect(view.root.querySelector('tfoot')!.textContent).toBe('Total250')
  const fold = all<HTMLButtonElement>('.ui-table__fold')[0]!
  fold.click()
  await nextTick()
  expect([state['folded'], fold.getAttribute('aria-expanded'), all('.ui-table__row').length]).toEqual([['Kiel'], 'false', 2])
  all<HTMLInputElement>('.ui-table__group input')[0]!.click()
  expect(state['selected']).toEqual(['a', 'c'])
  state['groupTotalsOnly'] = true
  await nextTick()
  expect(view.root.querySelector('tfoot')).toBeNull()
})

test('the foot says what its sums are: a slot of the first column stands in place of the word', async () => {
  const { state, view } = show({}, { 'total-name': () => 'Still owed', 'total-owed': () => '250' })
  const foot = (): string[] => [...view.root.querySelectorAll('tfoot th, tfoot td')].map((cell) => `${cell.getAttribute('colspan') ?? 1}:${cell.textContent}`)
  expect(foot()).toEqual(['2:Still owed', '1:250'])
  state['groupBy'] = 'city'
  await nextTick()
  expect([...view.root.querySelectorAll('.ui-table__group .ui-table__label')].map((name) => name.textContent)).toEqual(['Kiel', 'Bremen'])
})

test('where no column with a sum has room there is no foot: its name alone would be a total without a number', async () => {
  const { view } = show({ columns: [columns[0], columns[1], { ...columns[2], from: 40 }] }, { 'total-name': () => 'Still owed', 'total-owed': () => '250' })
  const table = view.root.querySelector<HTMLElement>('.ui-table')!
  const footAt = async (px: number): Promise<string | undefined> => {
    Object.defineProperty(table, 'clientWidth', { configurable: true, value: px })
    TestResizeObserver.last!.report()
    await nextTick()
    return view.root.querySelector('tfoot')?.textContent
  }
  expect([await footAt(640), await footAt(560)]).toEqual(['Still owed250', undefined])
})

test('the arrows sideways open and close, go in and out again', async () => {
  const { state, all } = show({ groupBy: 'city', onRowClick: () => undefined })
  const fold = all<HTMLButtonElement>('.ui-table__fold')[1]!
  fold.focus()
  key(fold, 'ArrowLeft')
  await nextTick()
  expect(state['folded']).toEqual(['Bremen'])
  key(fold, 'ArrowRight')
  await nextTick()
  key(fold, 'ArrowDown')
  expect(focused()).toBe('row:b')
  key(document.activeElement!, 'ArrowLeft')
  expect(document.activeElement).toBe(fold)
})

// A page went to the month before with Shift and the arrow, and the group under the focus closed on the way.
test('with Shift the arrows sideways are the page\'s', async () => {
  const { state, all } = show({ groupBy: 'city', onRowClick: () => undefined })
  const fold = all<HTMLButtonElement>('.ui-table__fold')[1]!
  fold.focus()
  const goesOn = fold.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', shiftKey: true, bubbles: true, cancelable: true }))
  await nextTick()
  expect([goesOn, state['folded'] ?? [], document.activeElement === fold]).toEqual([true, [], true])
})

test('a row opens in place, only where there is something, and its button says so', async () => {
  const { state, all, row } = show({ hasDetail: (each: Customer) => each.owed > 50 }, { detail: (({ row: each }: { row: Customer }) => h('p', `Since ${each.city}`)) as never })
  expect(all('.ui-table__open').map((button) => button.getAttribute('aria-label'))).toEqual(['Details of Alder Media', 'Details of Bo Li'])
  row('Bo Li').querySelector<HTMLButtonElement>('.ui-table__open')!.click()
  await nextTick()
  expect([state['opened'], row('Bo Li').nextElementSibling!.textContent]).toEqual([['b'], 'Since Bremen'])
})

test('the page of a row is a link in its first cell, and a press on the row follows it', async () => {
  let router: Router | undefined
  const Host = { setup() { router = useRouter(); return () => h(Table as Component, { columns, rows: customers, rowKey: 'id', rowTo: (each: Customer) => `/customers/${each.id}` }) } }
  const view: Mounted = mount(Host)
  const row = view.root.querySelectorAll<HTMLElement>('.ui-table__row')[1]!
  expect([row.querySelector('th a')!.getAttribute('href'), row.hasAttribute('tabindex')]).toEqual(['/customers/b', false])
  row.querySelector('td')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  await settle(2)
  expect(router!.currentRoute.value.path).toBe('/customers/b')
})

test('placeholders only while there is nothing yet; later the rows stay and the table says that it is busy', async () => {
  const { state, view, all } = show({ rows: [], loading: true, loadingRows: 3 })
  expect([all('tbody[aria-hidden="true"] tr').length, all('.ui-table__row').length]).toEqual([3, 0])
  Object.assign(state, { rows: customers })
  await nextTick()
  expect([all('.ui-skeleton').length, all('.ui-table__row').length, view.root.querySelector('table')!.getAttribute('aria-busy')]).toEqual([0, 4, 'true'])
})

test('a failed read says why and offers another try, in place of the rows or under those from before; never as empty', async () => {
  let tries = 0
  const { state, view, all } = show({ rows: [], error: 'No connection.', onRetry: () => { tries += 1 } })
  const alert = () => view.root.querySelector('[role="alert"]')
  expect([alert()!.closest('tbody') !== null, view.root.textContent!.includes('No results')]).toEqual([true, false])
  alert()!.querySelector<HTMLButtonElement>('button')!.click()
  expect(tries).toBe(1)
  state['rows'] = customers
  await nextTick()
  expect([alert()!.closest('table'), all('.ui-table__row').length]).toEqual([null, 4])
})

test('Retry that goes with a good answer leaves the focus in the table', async () => {
  const { state, view } = show({ rows: [], error: 'No connection.', onRetry: () => undefined })
  view.root.querySelector<HTMLButtonElement>('[role="alert"] button')!.focus()
  Object.assign(state, { error: undefined, rows: customers })
  await settle(1)
  expect(view.root.querySelector('table')!.contains(document.activeElement)).toBe(true)
})

test('where nothing in the table can be pressed, the table itself has the focus after Retry, and not what follows it on the page', async () => {
  const { state, view } = show({ columns: [{ key: 'name', label: 'Name' }], rows: [], error: 'No connection.', onRetry: () => undefined })
  view.root.after(Object.assign(document.createElement('button'), { textContent: 'Next' }))
  view.root.querySelector<HTMLButtonElement>('[role="alert"] button')!.focus()
  Object.assign(state, { error: undefined, rows: customers })
  await settle(1)
  expect(document.activeElement?.className).toBe('ui-table__box')
  view.root.nextElementSibling!.remove()
})

test('rows that may be old say so quietly under them, and a failed read takes that place', async () => {
  const { state, view } = show({ stale: 'Connection lost.' })
  const line = () => [...view.root.querySelectorAll('.ui-table__stale')].map((each) => [each.getAttribute('role'), each.textContent!.trim()])
  expect(line()).toEqual([['status', 'Connection lost.']])
  state['error'] = 'Not allowed.'
  await nextTick()
  expect(line()).toEqual([['alert', 'Not allowed.']])
})

// ---- Rows that slide (D118) ----
const moves = (view: Mounted): string | undefined => view.root.querySelector<HTMLElement>('.ui-table__rows')?.dataset['moves']

test('rows slide after an insert, not on the first load or a new page; the first tick changes nothing about it', async () => {
  const { state, view, all } = show({ rows: [], selectable: true })
  state['rows'] = customers.slice(1)
  await nextTick()
  expect(moves(view)).toBeUndefined()
  state['rows'] = customers
  await nextTick()
  expect([moves(view), all('.ui-table__row')[0]!.classList.contains('ui-list-enter-active')]).toEqual(['true', true])
  state['selected'] = ['a']
  await nextTick()
  state['rows'] = customers.filter((each) => each.id !== 'b')
  await nextTick()
  expect(moves(view)).toBe('true')
  state['rows'] = ['x', 'y', 'z'].map((id) => ({ ...customers[0]!, id }))
  await nextTick()
  expect([moves(view), all('.ui-table__row')[0]!.classList.contains('ui-list-enter-active')]).toEqual([undefined, false])
})

test('other columns after a live change move no row', async () => {
  const { state, view } = show({ rows: customers.slice(1) })
  state['rows'] = customers
  await nextTick()
  expect(moves(view)).toBe('true')
  state['columns'] = columns.slice(0, 2)
  await nextTick()
  expect(moves(view)).toBeUndefined()
  state['rows'] = customers.slice(1)
  await nextTick()
  expect(moves(view)).toBe('true')
  // Another one in the place of one is another table, too.
  state['columns'] = [columns[0]!, columns[2]!]
  state['rows'] = customers
  await nextTick()
  expect(moves(view)).toBeUndefined()
})

test('a change that starts above the screen swaps at once, one further down slides', async () => {
  const { state, view, all } = show()
  // The first two rows are scrolled off the top.
  for (const [index, row] of all('.ui-table__row').entries()) row.getBoundingClientRect = () => ({ top: index * 40 - 90, bottom: index * 40 - 50, left: 0, width: 0, height: 40 }) as DOMRect
  state['rows'] = customers.filter((each) => each.id !== 'c')
  await nextTick()
  expect(moves(view)).toBe('true')
  state['rows'] = [{ ...customers[0]!, id: 'new' }, ...customers.filter((each) => each.id !== 'c')]
  await nextTick()
  expect(moves(view)).toBeUndefined()
})

test('a removed row leaves in the same tick, whatever order the props arrive in', async () => {
  const state = reactive({ rows: customers, selected: ['c'] as string[] })
  const page = () => createVNode(Table as Component, { selected: state.selected, rows: state.rows, columns: columns.slice(0, 1), rowKey: 'id' }, null, 8, ['selected', 'rows'])
  const view = mount(page, () => ({}))
  Object.assign(state, { rows: customers.filter((each) => each.id !== 'c'), selected: [] })
  await nextTick()
  expect([...view.root.querySelectorAll('.ui-table__row')].map((line) => line.textContent)).toEqual(['Alder Media', 'Bo Li', 'Dock 9'])
  expect(moves(view)).toBe('true')
})

test('the order is called by what the column holds, figures at the end are numbers', () => {
  const words = (column: Partial<TableColumn>) => orderWords({ key: 'a', label: 'A', ...column }, (key) => key.slice(3))
  expect([words({ kind: 'date' }), words({ kind: 'text' }), words({ align: 'end' }), words({ align: 'end', kind: 'date' }), words({})]).toEqual([
    ['oldestFirst', 'newestFirst'], ['firstToLast', 'lastToFirst'], ['smallestFirst', 'largestFirst'], ['oldestFirst', 'newestFirst'], ['sortAscending', 'sortDescending'],
  ])
})

test('the column of the menus goes with its slot', async () => {
  const state = reactive({ menus: true })
  const view = mount({ render: () => h(Table as Component, { columns, rows: customers, rowKey: 'id' }, state.menus ? { actions: () => h('button', 'More') } : {}) })
  expect(view.root.querySelectorAll('.ui-table__actions').length).toBeGreaterThan(customers.length - 1)
  state.menus = false
  await nextTick()
  expect(view.root.querySelectorAll('.ui-table__actions, .ui-table__col-actions')).toHaveLength(0)
})

test('rows keep room for a menu at their end only when they have one, not for what a group can do', () => {
  const groups = { groupBy: 'city' }
  expect(show(groups, { 'group-actions': () => h('button', 'New') }).view.root.querySelector('.ui-table')!.hasAttribute('data-acts')).toBe(false)
  expect(show(groups, { actions: () => h('button', 'More') }).view.root.querySelector('.ui-table')!.hasAttribute('data-acts')).toBe(true)
})

// ---- Keys and presses where a row does nothing but be ticked, or open ----
const target = (): string => { const it = document.activeElement!; return `${it.closest('[data-line]')?.getAttribute('data-line')} ${it.tagName.toLowerCase()}` }

test('rows that can only be ticked: the arrows go from box to box, Ctrl and A ticks all, and as one stop every row can be had', async () => {
  const { state, box, all } = show({ selectable: true, selected: [], groupBy: 'city', oneStop: true })
  await nextTick()
  expect(all('tbody input, tbody button').filter((each) => each.tabIndex === 0).map((each) => each.closest('[data-line]')!.getAttribute('data-line'))).toEqual(['group:Kiel', 'group:Kiel'])
  box('Alder Media').focus()
  key(box('Alder Media'), 'ArrowDown')
  expect(target()).toBe('row:c input')
  key(document.activeElement!, 'ArrowDown', { shiftKey: true })
  expect(target()).toBe('group:Bremen input')
  key(document.activeElement!, 'a', { ctrlKey: true })
  await nextTick()
  expect(state['selected']).toHaveLength(4)
})

test('Shift with the arrows goes on over the head of a group', async () => {
  const { state, row } = show({ selectable: true, selected: [], groupBy: 'city', onRowClick: () => undefined })
  row('Café Süd').focus()
  key(row('Café Süd'), ' ')
  await nextTick()
  key(row('Café Süd'), 'ArrowDown', { shiftKey: true })
  key(document.activeElement!, 'ArrowDown', { shiftKey: true })
  expect([state['selected'], focused()]).toEqual([['c', 'b'], 'row:b'])
})

test('rows with fields and no stop of their own keep the order of Tab; Enter goes down the column, with Shift up again', async () => {
  const { all } = show({ oneStop: true, columns: [columns[0], { ...columns[1], edit: true }] }, { 'cell-city': (({ row: each }: { row: Customer }) => h('input', { name: each.id })) as never })
  await nextTick()
  const fields = all<HTMLInputElement>('tbody input')
  expect(fields.map((each) => each.tabIndex)).toEqual([0, 0, 0, 0])
  fields[0]!.focus()
  expect(key(fields[0]!, 'Enter').defaultPrevented).toBe(true)
  expect(document.activeElement).toBe(fields[1]!)
  key(fields[1]!, 'Enter', { shiftKey: true })
  expect(document.activeElement).toBe(fields[0]!)
  key(fields[0]!, 'Enter', { isComposing: true })
  expect(document.activeElement).toBe(fields[0]!)
  fields[3]!.focus()
  expect([key(fields[3]!, 'Enter').defaultPrevented, document.activeElement === fields[3]], 'the last one sends off no form').toEqual([true, true])
})

test('a current row that is not here leaves the first one to Tab', async () => {
  const { state, all } = show({ current: 'a' })
  state['rows'] = customers.slice(1)
  await nextTick()
  expect(all('.ui-table__row').map((each) => each.tabIndex)).toEqual([0, -1, -1])
})

interface Part { id: string; name: string; parts?: Part[] }
const parts: Part[] = [{ id: '1', name: 'Frame', parts: [{ id: '11', name: 'Tube' }, { id: '12', name: 'Beam' }] }, { id: '2', name: 'Worktop' }, { id: '3', name: 'Motor', parts: [] }]
const tree = (more: Record<string, unknown> = {}) => show({ columns: [{ key: 'name', label: 'Part' }], rows: parts, children: (part: Part) => part.parts, opened: ['1'], ...more })

test('rows inside rows: a press opens and closes, the arrows reach every row, go in and out, and a child says whose it is', async () => {
  const { state, row } = tree()
  expect(row('Tube').querySelector('th')!.textContent).toBe('Tube, in Frame')
  const open = row('Frame').querySelector<HTMLElement>('.ui-table__open')!
  open.focus()
  key(open, 'ArrowRight')
  expect(focused()).toBe('row:11')
  key(document.activeElement!, 'ArrowDown')
  key(document.activeElement!, 'ArrowDown')
  expect(focused()).toBe('row:2')
  row('Beam').focus()
  key(row('Beam'), 'ArrowLeft')
  expect(document.activeElement).toBe(open)
  row('Frame').querySelector('th')!.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
  row('Frame').querySelector('th')!.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }))
  await nextTick()
  expect([state['opened'], row('Worktop').hasAttribute('data-pressable'), row('Frame').hasAttribute('data-pressable')]).toEqual([[], false, true])
})

test('rows inside a row have no box, and nothing else ticks them', async () => {
  const { state, row } = tree({ selectable: true, selected: [], onRowClick: () => undefined })
  row('Tube').querySelector('th')!.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }))
  row('Tube').focus()
  key(row('Tube'), ' ')
  key(row('Tube'), 'ArrowDown', { shiftKey: true })
  await nextTick()
  expect(state['selected']).toEqual([])
})

test('the whole cell of a box ticks, with Shift a range', async () => {
  const { state, row } = show({ selectable: true, selected: [] })
  const cell = (name: string) => row(name).querySelector<HTMLElement>('.ui-table__select')!
  cell('Alder Media').click()
  await nextTick()
  cell('Café Süd').dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }))
  expect(state['selected']).toEqual(['a', 'b', 'c'])
})

// ---- What is said about rows that nobody sees, or nobody knows ----
test('where the server stopped counting, the offer to select all and what is said then have a plus', async () => {
  const { view, all } = show({ selectable: true, selected: ['a', 'b', 'c', 'd'], matching: 1000, capped: true })
  all<HTMLButtonElement>('.ui-selection-bar .ui-button').find((button) => button.textContent!.includes('Select all 1,000+'))!.click()
  await nextTick()
  expect(view.root.querySelector('.ui-selection-bar__words')!.textContent).toBe('All 1,000+ selected')
})

test('all that match, brought back with the page: the rows are ticked from the start', () => {
  const { state, view } = show({ selectable: true, allMatching: true, matching: 90 })
  expect([state['selected'], view.root.querySelector('.ui-selection-bar__words')!.textContent]).toEqual([['a', 'b', 'c', 'd'], 'All 90 selected'])
})

test('ticked rows in a folded group are not in sight, and that is said', async () => {
  const { state, view } = show({ selectable: true, selected: ['a', 'b'], groupBy: 'city' })
  state['folded'] = ['Kiel']
  await nextTick()
  expect(view.root.querySelector('.ui-selection-bar__words')!.textContent).toBe('2 selected, 1 not shown')
})

test('named groups without rows are no answer: while the first read runs there are placeholders, and its failure says so', async () => {
  const { state, view, all } = show({ rows: [], groupBy: 'city', groups: [{ key: 'Kiel', label: 'Kiel' }], loading: true, loadingRows: 2 })
  expect([all('.ui-table__waiting').length, all('.ui-table__group').length, view.root.querySelector('[role="status"]')!.textContent]).toEqual([2, 0, 'Loading'])
  Object.assign(state, { loading: false, error: 'No connection.' })
  await nextTick()
  expect([view.root.querySelector('[role="alert"]')!.closest('tbody') !== null, all('.ui-table__group').length]).toEqual([true, 0])
  state['error'] = undefined
  await nextTick()
  expect(all('.ui-table__group').length).toBe(1)
})

test('two rows of one name can be told apart where they are ticked', () => {
  const { all } = show({ selectable: true, rowName: (each: Customer) => `${each.name}, ${each.id}` })
  expect(all('.ui-table__row .ui-checkbox').map((each) => each.textContent)[0]).toBe('Select Alder Media, a')
  expect(all('.ui-table__row th')[0]!.textContent).toBe('Alder Media')
})

test('the edge of a column says how wide it is, and how narrow it can get', async () => {
  const { all } = show({ resizable: true })
  for (const [index, head] of all('th[data-column]').entries()) head.getBoundingClientRect = () => ({ width: 100 + index * 50 }) as DOMRect
  const edge = all('.ui-table-head__edge')[0]!
  edge.focus()
  await nextTick()
  expect([edge.getAttribute('aria-valuenow'), edge.getAttribute('aria-valuemin')]).toEqual(['100', '64'])
  key(edge, 'ArrowRight')
  await nextTick()
  expect(edge.getAttribute('aria-valuetext')).toBe('120 px')
})

test('a row is drawn again only when something of its own changed', async () => {
  const drawn: string[] = []
  const slot = Object.assign(({ row: each }: { row: Customer }) => { drawn.push(each.id); return [h('span', each.city)] }, { _n: true })
  const { state, box } = show({ selectable: true, selected: [], oneStop: true }, { 'cell-city': slot as never })
  drawn.length = 0
  box('Bo Li').click()
  await nextTick()
  expect(drawn).toEqual(['b'])
  drawn.length = 0
  state['rows'] = customers.map((each) => (each.id === 'c' ? { ...each, city: 'Bremen' } : each))
  await nextTick()
  expect(drawn).toEqual(['c'])
})

// ---- What a second reading found ----
test('the bar that goes cannot be pressed again, or a payment would be recorded twice', async () => {
  const { state, view } = show({ selectable: true, selected: ['a'] }, { bulk: () => h('button', 'Record payment') })
  const bar = view.root.querySelector('.ui-selection-bar')!
  expect(bar.hasAttribute('inert')).toBe(false)
  state['selected'] = []
  await nextTick()
  expect(bar.hasAttribute('inert')).toBe(true)
})

test('all that match are chosen without what was ticked under another filter', async () => {
  const { state, view } = show({ selectable: true, selected: ['z', 'a', 'b', 'c', 'd'], matching: 90 })
  view.root.querySelector<HTMLButtonElement>('.ui-selection-bar__more')!.click()
  await nextTick()
  expect([state['selected'], state['allMatching']]).toEqual([['a', 'b', 'c', 'd'], true])
  state['rows'] = [...customers, { id: 'e', name: 'Edda', city: 'Kiel', owed: 1 }]
  await nextTick()
  state['selected'] = ['b', 'c', 'd', 'e']
  await nextTick()
  expect(state['allMatching']).toBe(false)
})

test('all that match are chosen before the first rows are here: they are ticked when they come', async () => {
  const { state } = show({ rows: [], loading: true, selectable: true, allMatching: true, selected: [], matching: 90 })
  await nextTick()
  state['rows'] = customers
  await nextTick()
  expect([state['selected'], state['allMatching']]).toEqual([['a', 'b', 'c', 'd'], true])
})

test('what the application says of the ticked rows is heard as well as seen', () => {
  const { view } = show({ selectable: true, selected: ['a'] }, { selection: (({ words }: { words: string }) => `${words}, EUR 120.00`) as never })
  expect(view.root.querySelector('[role="status"]')!.textContent).toBe('1 selected, EUR 120.00')
})

test('the last row goes with what was done to it: the focus stays in the table', async () => {
  const { state, view } = show({ selectable: true, rows: [customers[0]], selected: ['a'] }, { bulk: () => h('button', { class: 'pay' }, 'Record payment'), empty: () => h('p', 'Everything is paid') })
  view.root.querySelector<HTMLElement>('.pay')!.focus()
  Object.assign(state, { rows: [], selected: [] })
  await settle(1)
  expect(view.root.querySelector('.ui-table__box')!.contains(document.activeElement)).toBe(true)
})

test('what an empty table offers goes when it is done: the focus stays in the table, not on what follows it', async () => {
  const { state, view } = show({ rows: [] }, { empty: () => h('button', { class: 'book' }, 'Book a delivery') })
  view.root.after(Object.assign(document.createElement('button'), { textContent: 'Next' }))
  view.root.querySelector<HTMLElement>('.book')!.focus()
  state['rows'] = customers
  await settle(1)
  expect(view.root.querySelector('.ui-table__box')!.contains(document.activeElement)).toBe(true)
  view.root.nextElementSibling!.remove()
})

test('a slot for what is inside a row may come later', async () => {
  const slots = reactive<{ detail?: () => unknown }>({})
  const view = mount(Table as Component, () => ({ columns, rows: customers, rowKey: 'id', opened: ['a'] }), slots as never)
  expect(view.root.querySelector('.ui-table__open')).toBeNull()
  slots.detail = () => h('p', 'Since 2019')
  await nextTick()
  expect([view.root.querySelectorAll('.ui-table__open').length, view.root.querySelectorAll('.ui-table__inside').length]).toEqual([4, 1])
})

test('two keys that read the same are two rows: the number 1 and the text "1"', async () => {
  const pressed: string[] = []
  const { state, all } = show({ rows: [{ id: 1, name: 'Lift' }, { id: '1', name: 'Leak' }], columns: [{ key: 'name', label: 'Name' }], current: null, onRowClick: (each: Customer) => pressed.push(each.name) })
  const [, second] = all('.ui-table__row')
  second!.focus()
  key(second!, 'Enter')
  await nextTick()
  expect([state['current'], pressed, all('[aria-current]').map((each) => each.textContent)]).toEqual(['1', ['Leak'], ['Leak']])
})

test('left and right open and close from the box, too; by key into a row makes that one the current one', async () => {
  const grouped = show({ selectable: true, groupBy: 'city' })
  const group = grouped.all<HTMLInputElement>('.ui-table__group .ui-table__select input')[0]!
  group.focus()
  key(group, 'ArrowLeft')
  await nextTick()
  expect(grouped.state['folded']).toEqual(['Kiel'])
  const { state, row } = tree({ current: '1' })
  await nextTick()
  row('Frame').focus()
  key(row('Frame'), 'ArrowRight')
  expect([focused(), state['current']]).toEqual(['row:11', '11'])
})

test('an open row with both a detail and rows inside: right goes to the first of them', async () => {
  const view = show({ columns: [{ key: 'name', label: 'Part' }], rows: parts, children: (part: Part) => part.parts, opened: ['1'] }, { detail: () => h('p', 'Welded') })
  const open = view.row('Frame').querySelector<HTMLElement>('.ui-table__open')!
  open.focus()
  key(open, 'ArrowRight')
  expect(focused()).toBe('row:11')
})

test('as one stop, what an open row shows comes and goes with the row', async () => {
  const { all, row } = show({ oneStop: true, opened: ['a', 'b'], onRowClick: () => undefined }, { detail: (({ row: each }: { row: Customer }) => h('button', { class: 'note' }, each.name)) as never })
  await nextTick()
  const stops = () => all('.note').map((each) => each.tabIndex)
  expect(stops()).toEqual([0, -1])
  key(row('Alder Media'), 'ArrowDown')
  await nextTick()
  expect(stops()).toEqual([-1, 0])
})

test('all edges of the head are one stop of the Tab key: up and down go to the next', async () => {
  const { all } = show({ resizable: true })
  const edges = all('.ui-table-head__edge')
  expect(edges.map((each) => each.tabIndex)).toEqual([0, -1])
  edges[0]!.focus()
  key(edges[0]!, 'ArrowDown')
  await nextTick()
  expect([document.activeElement === edges[1], edges.map((each) => each.tabIndex)]).toEqual([true, [-1, 0]])
})

test('a matrix keeps its columns on a phone: no bar in place of the head, and no column is missing', async () => {
  const gone: string[][] = []
  const { view } = show({ narrow: 'columns', selectable: true, columns: columns.map((column) => ({ ...column, hideOnPhone: true })), onAbsent: (keys: string[]) => gone.push(keys) })
  expect([view.root.querySelector('.ui-table-phone-bar'), gone]).toEqual([null, [[]]])
})

// ---- What a third reading found ----
const click = (part: Element, init: MouseEventInit = {}): boolean => part.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, ...init }))

test('a press on the row that is current opens it again, once per press and once per double press', async () => {
  const opened: string[] = []
  const { row } = show({ current: 'a', onRowClick: (each: Customer) => opened.push(each.id) })
  const cell = (name: string): Element => row(name).querySelector('td')!
  click(cell('Alder Media'))
  expect(opened).toEqual(['a'])
  click(cell('Alder Media'), { detail: 2 })
  expect(opened, 'the second press of a double one').toEqual(['a'])
  click(cell('Bo Li'))
  await nextTick()
  expect(opened, 'the first press on another row makes it the current one').toEqual(['a'])
  click(cell('Bo Li'), { detail: 2 })
  expect(opened).toEqual(['a', 'b'])
})

test('a press on the current row whose name is a link stays on the page', () => {
  const { row } = show({ current: 'a', rowTo: (each: Customer) => `/customers/${each.id}` })
  let followed = 0
  row('Alder Media').querySelector('a')!.addEventListener('click', () => { followed += 1 })
  click(row('Alder Media').querySelector('td')!)
  expect(followed).toBe(0)
})

test('a range begins anew once nothing is ticked, and at the row before the head of a group', async () => {
  const { state, row } = show({ selectable: true, selected: [], groupBy: 'city', onRowClick: () => undefined })
  row('Alder Media').focus()
  key(row('Alder Media'), ' ')
  await nextTick()
  key(row('Alder Media'), 'Escape')
  await nextTick()
  expect(state['selected']).toEqual([])
  row('Café Süd').focus()
  key(row('Café Süd'), 'ArrowDown', { shiftKey: true })
  await nextTick()
  expect([state['selected'], focused()]).toEqual([['c'], 'group:Bremen'])
  key(document.activeElement!, 'ArrowDown', { shiftKey: true })
  await nextTick()
  expect([state['selected'], focused()]).toEqual([['c', 'b'], 'row:b'])
})

test('a field that is typed in stays when the list grows past the rows that slide', async () => {
  const many = Array.from({ length: 50 }, (_, index) => ({ id: `n${index}`, name: `Part ${index}`, city: '', owed: 1 }))
  const { state, all } = show({ rows: many, columns: [columns[0], { ...columns[1], edit: true }] }, { 'cell-city': (({ row: each }: { row: Customer }) => h('input', { name: each.id })) as never })
  const field = all<HTMLInputElement>('tbody input')[3]!
  field.focus()
  field.value = '12'
  state['rows'] = [...many, { id: 'new', name: 'New', city: '', owed: 1 }]
  await nextTick()
  expect([field.isConnected, field.value, document.activeElement === field, all('.ui-table__row').length]).toEqual([true, '12', true, 51])
})

test('a list that is another one and long stands in a plain body, and the focus stays on its row', async () => {
  const { state, view, row } = show({ onRowClick: () => undefined })
  row('Bo Li').focus()
  const before = view.root.querySelector('tbody')
  state['rows'] = [...customers, ...Array.from({ length: 60 }, (_, index) => ({ ...customers[0]!, id: `n${index}` }))]
  await settle(1)
  expect([view.root.querySelector('tbody') === before, focused()]).toEqual([false, 'row:b'])
})

test('an arrow sideways that does nothing here is left to what is around', () => {
  const { row } = show({ onRowClick: () => undefined })
  row('Bo Li').focus()
  expect([key(row('Bo Li'), 'ArrowRight').defaultPrevented, key(row('Bo Li'), 'ArrowLeft').defaultPrevented, key(row('Bo Li'), 'ArrowDown').defaultPrevented]).toEqual([false, false, true])
})

test('what an open row shows closes with the focus in it: the row has it, or the one in its place when the row goes too', async () => {
  const { state, all } = show({ opened: ['b'] }, { detail: () => h('button', { class: 'note' }, 'Write a note') })
  all('.note')[0]!.focus()
  state['opened'] = []
  await settle(1)
  expect(focused()).toBe('row:b')
  state['opened'] = ['b']
  await nextTick()
  all('.note')[0]!.focus()
  state['rows'] = customers.filter((each) => each.id !== 'b')
  await settle(1)
  expect(focused()).toBe('row:c')
})

test('a button that opens a row goes when nothing came: the row keeps the focus, and Loading is said only until then', async () => {
  const state = reactive({ inside: [] as Part[] | undefined })
  const { view, row } = tree({ rows: [parts[0]!, { ...parts[1]!, id: '2', name: 'Worktop' }], opened: ['2'], children: (part: Part) => (part.id === '2' ? state.inside : part.parts) })
  const said = (): string => view.root.querySelector('[role="status"]')!.textContent!
  expect(said()).toBe('Loading')
  row('Worktop').querySelector<HTMLElement>('.ui-table__open')!.focus()
  state.inside = undefined
  await settle(1)
  expect([focused(), said()]).toEqual(['row:2', ''])
})

test('"Select all" in the bar hands the focus on: to all that match, then to Clear, and Clear to the row somebody was on', async () => {
  const { view, box } = show({ selectable: true, selected: [], matching: 90 }, { toolbar: () => h('input', { name: 'search' }) })
  box('Café Süd').focus()
  box('Café Süd').click()
  await nextTick()
  const button = (name: string): HTMLButtonElement => view.root.querySelector<HTMLButtonElement>(`.ui-selection-bar__${name}`)!
  button('here').focus()
  button('here').click()
  await settle(1)
  expect(document.activeElement).toBe(button('more'))
  button('more').click()
  await settle(1)
  expect(document.activeElement).toBe(button('clear'))
  button('clear').click()
  await settle(1)
  expect(focused()).toBe('row:c')
})

test('a group of which only some rows are here is ticked once all that match are', async () => {
  const { state, all } = show({ selectable: true, groupBy: 'city', groups: [{ key: 'Kiel', label: 'Kiel', count: 8 }, { key: 'Bremen', label: '' }], selected: ['a', 'b', 'c', 'd'], matching: 10 })
  const boxes = () => all<HTMLInputElement>('.ui-table__group input').map((each) => [each.checked, each.indeterminate])
  expect(boxes()).toEqual([[false, true], [true, false]])
  state['allMatching'] = true
  await nextTick()
  expect(boxes()).toEqual([[true, false], [true, false]])
  expect(all('.ui-table__group .ui-checkbox')[1]!.textContent, 'one without a name').toBe('Select None')
})

test('a matrix knows nothing of the places in two lines: its first column names the rows and is their link', () => {
  const { view, row } = show({ narrow: 'columns', selectable: true, rowTo: (each: Customer) => `/customers/${each.id}`, columns: [{ ...columns[0], hideOnPhone: true }, { ...columns[1], phone: 'title' }, columns[2]] })
  expect([row('Bo Li').querySelector('th')!.textContent, row('Bo Li').querySelector('a')!.textContent, row('Bo Li').querySelector('.ui-checkbox')!.textContent]).toEqual(['Bo Li', 'Bo Li', 'Select Bo Li'])
  expect(view.root.querySelectorAll('.ui-table__row [data-phone="none"]').length).toBe(0)
})

test('Enter in the only field sends off no form either, and is done with it', () => {
  const { all } = show({ rows: customers.slice(0, 1), columns: [columns[0], { ...columns[1], edit: true }] }, { 'cell-city': () => h('input', { name: 'city' }) })
  const field = all<HTMLInputElement>('tbody input')[0]!
  let left = 0
  field.addEventListener('blur', () => { left += 1 })
  field.focus()
  expect([key(field, 'Enter').defaultPrevented, left, document.activeElement === field]).toEqual([true, 1, true])
})

test('an arrow with Alt on the edge of a column is the browser\'s', () => {
  const { state, all } = show({ resizable: true })
  const edge = all('.ui-table-head__edge')[0]!
  edge.focus()
  expect([key(edge, 'ArrowLeft', { altKey: true }).defaultPrevented, state['widths']]).toEqual([false, undefined])
})

test('Escape in a dialog that holds the table unticks first; in a dialog of the table it is that one\'s', async () => {
  const { state, view, box } = show({ selectable: true, selected: ['a'] }, { bulk: () => h('dialog', { open: true }, h('button', { class: 'inside' }, 'Export')) })
  const around = document.createElement('dialog')
  around.open = true
  view.root.before(around)
  around.append(view.root)
  key(view.root.querySelector('.inside')!, 'Escape')
  expect(state['selected']).toEqual(['a'])
  box('Bo Li').focus()
  expect([key(box('Bo Li'), 'Escape').defaultPrevented, state['selected']]).toEqual([true, []])
  around.replaceWith(view.root)
})

test('another way round of the same order draws no cell again', async () => {
  const drawn: string[] = []
  const slot = Object.assign(({ row: each }: { row: Customer }) => { drawn.push(each.id); return [h('span', each.city)] }, { _n: true })
  const { state } = show({ sort: { key: 'name', direction: 'asc' } }, { 'cell-city': slot as never })
  drawn.length = 0
  Object.assign(state, { sort: { key: 'name', direction: 'desc' }, rows: [...customers].reverse() })
  await nextTick()
  expect(drawn).toEqual([])
})

test('a head shows a way only when the rows are in that order', () => {
  const { all } = show({ sort: { key: 'owed', direction: 'desc' } })
  const drawings = all('.ui-table-head__arrow').map((each) => each.innerHTML)
  const other = show({ sort: { key: 'name', direction: 'desc' } }).all('.ui-table-head__arrow').map((each) => each.innerHTML)
  expect([drawings[0] === other[1], drawings[1] === other[0], drawings[0] === drawings[1]]).toEqual([true, true, false])
})

test('while the reason of a failed read still stands there, nobody hears that it loads', async () => {
  const { state, view } = show({ rows: [], loading: true })
  const said = (): string => view.root.querySelector('[role="status"]')!.textContent!
  expect(said()).toBe('Loading')
  state['error'] = 'The warehouse does not answer.'
  await nextTick()
  expect(said()).toBe('')
})

test('the rows inside a ticked one stand on its ground', () => {
  const { all } = tree({ selectable: true, selected: ['1'] })
  expect(all('.ui-table__row').map((each) => each.getAttribute('data-state'))).toEqual(['selected', 'selected', 'selected', null, null])
})

test('what somebody searches for stays in sight while they tick', async () => {
  const { view, box } = show({ selectable: true, selected: [] }, { toolbar: () => h('input', { name: 'search', value: 'towel' }) })
  box('Bo Li').click()
  await nextTick()
  expect(view.root.querySelector('.ui-table')!.getAttribute('data-selecting')).toBe('foot')
})

test('without the boxes no bar acts on rows that were ticked before; with them they are ticked again', async () => {
  const { state, all } = show({ selectable: true, selected: ['a'] }, { bulk: () => h('button', { class: 'act' }, 'Delete') })
  expect(all('.act')).toHaveLength(1)
  state['selectable'] = false
  await settle()
  expect(all('.act:not([inert] *)')).toHaveLength(0)
  state['selectable'] = true
  await settle()
  expect(all('.act:not([inert] *)').length).toBeGreaterThan(0)
  expect(state['selected']).toEqual(['a'])
})

test('the second half of a double click is not for the row that came up under the pointer; the next press is, and rows that stand still take every one', async () => {
  const paid: string[] = []
  let goes = false
  const { state, row } = show({ onRowClick: ({ id }: Customer) => paid.push(`open ${id}`) }, {
    actions: ({ row: { id } }) => h('button', { onClick: () => { paid.push(id); if (goes) state['rows'] = (state['rows'] as Customer[]).filter((each) => each.id !== id) } }, 'Mark as paid'),
  })
  const press = async (on: Element, timeStamp: number, detail = 1) => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, detail })
    Object.defineProperty(event, 'timeStamp', { value: timeStamp })
    on.dispatchEvent(event)
    await nextTick()
  }
  const [first, second, third] = customers.map(({ name }) => name) as [string, string, string]
  const button = (name: string) => row(name).querySelector('button')!
  // Nothing has moved: two rows, two presses.
  await press(button(second), 50_000)
  await press(button(third), 50_100)
  expect(paid.splice(0)).toEqual(['b', 'c'])
  goes = true
  await press(button(first), 51_000)
  // On its Button or beside it: neither pays nor opens the one that came up.
  await press(button(second), 51_200)
  await press(row(second), 51_400)
  expect(paid.splice(0)).toEqual(['a'])
  await press(button(second), 51_800, 2)
  // The keys mean each of theirs.
  await press(button(third), 51_850, 0)
  expect(paid).toEqual(['b', 'c'])
})

test('the sums and what stands under the table go with the rows when one comes, goes or opens', async () => {
  const { state, all } = show({}, { 'total-owed': () => '€250' })
  const asked: string[] = []
  const rect = Element.prototype.getBoundingClientRect
  const rows = () => all('.ui-table__row').length
  Object.assign(Element.prototype, {
    getBoundingClientRect(this: Element) { return { left: 0, top: this.tagName === 'TFOOT' ? rows() * 40 : 0, bottom: 40, height: (rows() + 1) * 40 } as DOMRect },
    animate(this: Element, frames: Keyframe[]) {
      asked.push(`${this.className}: ${frames.map((frame) => frame['transform'] ?? frame['height']).join(' to ')}`)
      return { cancel: () => undefined }
    },
  })
  for (const [token, value] of [['--ui-motion', '1'], ['--ui-duration', '200ms']] as const) document.documentElement.style.setProperty(token, value)
  state['rows'] = customers.slice(1)
  await nextTick()
  await nextTick()
  // Another list is there at once.
  state['rows'] = [{ id: 'x', name: 'Xaver', city: 'Köln', owed: 1 }]
  await nextTick()
  await nextTick()
  Element.prototype.getBoundingClientRect = rect
  delete (Element.prototype as Partial<Element>).animate
  document.documentElement.removeAttribute('style')
  expect(asked).toEqual(['ui-table__foot: translateY(40px) to none', 'ui-table__box: 200px to 160px'])
})
