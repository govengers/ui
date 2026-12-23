// Table mounted (D69): Enter on a focused clickable row opens it once and is consumed, so the same
// key press does not go on to what the handler opens (a drawer's Close button would close it again);
// a held Enter opens it once; Enter on a control inside the row stays the control's.
// Rows (D118): only a change of the same list lets them slide; the slide itself is a browser probe's.
import { expect, test } from 'bun:test'
import { createVNode, nextTick, reactive, type Component } from 'vue'
import { key, mount } from '../../scripts/test/mount'
import Table from './Table.vue'

test('Enter on a focused clickable row runs row-click once, prevents its default and ignores its repeats; Enter on its checkbox is the checkbox\'s', () => {
  const opened: unknown[] = []
  const view = mount(Table as Component, () => ({
    columns: [{ key: 'name', label: 'Name' }], rows: [{ id: 'a', name: 'Alder Media' }], rowKey: 'id', selectable: true,
    onRowClick: (row: unknown) => opened.push(row),
  }))
  const row = view.root.querySelector<HTMLElement>('.ui-table__row')!
  row.focus()
  const press = key(row, 'Enter')
  expect([opened.length, press.defaultPrevented]).toEqual([1, true])
  const held = key(row, 'Enter', { repeat: true })
  expect([opened.length, held.defaultPrevented]).toEqual([1, true])
  const box = row.querySelector<HTMLInputElement>('.ui-table__select input')!
  box.focus()
  const onBox = key(box, 'Enter')
  expect([opened.length, onBox.defaultPrevented]).toEqual([1, false])
  view.unmount()
})

test('rows may slide after an insert, not on the first load or a new page; a first selection ends it', async () => {
  const row = (id: string) => ({ id, name: `Customer ${id}` })
  const state = reactive({ rows: [] as { id: string; name: string }[], selected: [] as string[] })
  const view = mount(Table as Component, () => ({
    columns: [{ key: 'name', label: 'Name' }], rows: state.rows, rowKey: 'id', selectable: true, selected: state.selected,
  }))
  const table = view.root.querySelector<HTMLElement>('.ui-table')!
  const shown = () => [...table.querySelectorAll('.ui-table__row')].map(line => line.querySelector('td[data-label]')!.textContent)
  state.rows = ['a', 'b', 'c'].map(row)
  await nextTick()
  expect(table.dataset.moves).toBeUndefined()

  state.rows = ['new', 'a', 'b', 'c'].map(row)
  await nextTick()
  expect(table.dataset.moves).toBe('true')
  expect(table.querySelector('.ui-table__row')!.classList.contains('ui-table-enter-active')).toBe(true)
  state.selected = ['a']
  await nextTick()
  expect(table.dataset.moves).toBeUndefined()

  state.rows = ['new', 'b', 'c'].map(row)
  await nextTick()
  expect(table.dataset.moves).toBe('true')
  state.rows = ['x', 'y', 'z'].map(row)
  await nextTick()
  expect(table.dataset.moves).toBeUndefined()
  expect(shown()).toEqual(['Customer x', 'Customer y', 'Customer z'])
  // Vue's transition work is off for a swap: its leave lays the page out once per removed row.
  expect(table.querySelector('.ui-table__row')!.classList.contains('ui-table-enter-active')).toBe(false)
  view.unmount()
})

test('other columns after a live change move no row: the flag is gone', async () => {
  const state = reactive({ rows: ['a', 'b', 'c'].map(id => ({ id })), columns: [{ key: 'id', label: 'Id' }] })
  const view = mount(Table as Component, () => ({ columns: state.columns, rows: state.rows, rowKey: 'id' }))
  const table = view.root.querySelector<HTMLElement>('.ui-table')!
  state.rows = [{ id: 'new' }, ...state.rows]
  await nextTick()
  expect(table.dataset.moves).toBe('true')
  state.columns = [...state.columns, { key: 'note', label: 'Note' }]
  await nextTick()
  expect(table.dataset.moves).toBeUndefined()
  view.unmount()
})

test('a change that starts above the screen swaps at once, one further down slides', async () => {
  const state = reactive({ rows: ['a', 'b', 'c', 'd'].map(id => ({ id })) })
  const view = mount(Table as Component, () => ({ columns: [{ key: 'id', label: 'Id' }], rows: state.rows, rowKey: 'id' }))
  const table = view.root.querySelector<HTMLElement>('.ui-table')!
  // The first two rows are scrolled off the top.
  for (const [index, row] of [...table.querySelectorAll('.ui-table__row')].entries()) {
    row.getBoundingClientRect = () => ({ top: index * 40 - 90, bottom: index * 40 - 50, left: 0, width: 0, height: 40 }) as DOMRect
  }
  state.rows = state.rows.filter(row => row.id !== 'c')
  await nextTick()
  expect(table.dataset.moves).toBe('true')
  state.rows = [{ id: 'new' }, ...state.rows]
  await nextTick()
  expect(table.dataset.moves).toBeUndefined()
  view.unmount()
})

test('a removed row leaves in the same tick; a bulk delete that clears the selection swaps at once', async () => {
  const state = reactive({ rows: ['a', 'b', 'c', 'd'].map(id => ({ id })), selected: [] as string[] })
  // As a template with `:selected` before `:rows` is compiled: the props then arrive in that order.
  const columns = [{ key: 'id', label: 'Id' }]
  const page = () => createVNode(Table as Component, { selected: state.selected, rows: state.rows, columns, rowKey: 'id' }, null, 8, ['selected', 'rows'])
  const view = mount(page, () => ({}))
  const table = view.root.querySelector<HTMLElement>('.ui-table')!
  const shown = () => [...table.querySelectorAll('.ui-table__row')].map(line => line.textContent)
  state.rows = state.rows.filter(row => row.id !== 'b')
  await nextTick()
  expect(shown()).toEqual(['a', 'c', 'd'])
  expect(table.dataset.moves).toBe('true')

  state.selected = ['c']
  await nextTick()
  state.rows = state.rows.filter(row => row.id !== 'c')
  state.selected = []
  await nextTick()
  expect(shown()).toEqual(['a', 'd'])
  expect(table.dataset.moves).toBeUndefined()
  view.unmount()
})
