// Table mounted (D69): what a press and a key do, where the focus goes, what stays while something loads
// or fails. The slide itself, what sticks and the two-line rows are looked at in a browser.
import { expect, test } from 'bun:test'
import { createVNode, h, nextTick, reactive, type Component } from 'vue'
import { useRouter, type Router } from 'vue-router'
import { key, mount, settle, type Mounted } from '../../scripts/test/mount'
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

test('a narrow table has its head in a bar: the box for all agrees with the head\'s, the menu sorts and turns round', async () => {
  const { state, view, all, box } = show({ selectable: true, sort: { key: 'name', direction: 'asc' } })
  const bar = view.root.querySelector<HTMLElement>('.ui-table-phone-bar')!
  const choice = (label: string) => all<HTMLButtonElement>('.ui-table-phone-bar [role="menuitemradio"]').find((item) => item.querySelector('.ui-menu__text')!.textContent!.trim() === label)!
  const allBox = bar.querySelector<HTMLInputElement>('input')!
  expect(bar.querySelector('.ui-button')!.getAttribute('aria-label')).toBe('Sort by: Name, Ascending')
  choice('Owed').click()
  await nextTick()
  expect(state['sort']).toEqual({ key: 'owed', direction: 'desc' })
  choice('Owed').click()
  expect(state['sort']).toEqual({ key: 'owed', direction: 'asc' })
  box('Bo Li').click()
  await nextTick()
  expect([allBox.checked, allBox.indeterminate]).toEqual([false, true])
  allBox.click()
  await nextTick()
  expect([state['selected'], all<HTMLInputElement>('thead input')[0]!.checked]).toEqual([['b', 'a', 'c', 'd'], true])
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
  bar()!.querySelector<HTMLButtonElement>('.ui-button')!.focus()
  bar()!.querySelector<HTMLButtonElement>('.ui-button')!.click()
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
  box('Bo Li').click()
  await nextTick()
  expect([state['allMatching'], words()]).toEqual([false, '3 selected'])
})

test('groups: a head with count and sum, a fold, a box for its rows; the total stands at the foot', async () => {
  const sum = ({ rows }: { rows: Customer[] }) => String(rows.reduce((total, each) => total + each.owed, 0))
  const { state, all, view } = show({ groupBy: 'city', selectable: true }, { 'total-owed': sum as never })
  const heads = () => all('.ui-table__group').map((head) => [...head.children].map((cell) => cell.textContent?.replace(/^Select /, '')).join('|'))
  expect(heads()).toEqual(['Kiel|Kiel2|165', 'Bremen|Bremen2|85'])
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
