// CellGrid mounted: every cell says its state, one tab stop that the arrow keys move, opening, filtering,
// a search, and the strip for a table.
import { expect, test } from 'bun:test'
import { reactive, type Component } from 'vue'
import { key, mount, settle } from '../../scripts/test/mount'
import CellGrid, { type Cell, type CellGroup, type CellState } from './CellGrid.vue'

const states: CellState[] = [{ key: 'broken', label: 'Newly wrong', icon: 'arrow-down', tone: 'danger' }, { key: 'right', label: 'Right as before' }]
const cell = (name: string, state?: string, level?: number): Cell => ({ key: name, label: `Case ${name}`, text: name, state, level })
const groups: CellGroup[] = [{ key: 'refunds', label: 'Refunds', cells: [cell('1', 'right'), cell('2', 'broken'), cell('3')] }, { key: 'rack', columns: 2, across: ['1', '2'], down: ['A'], cells: [null, cell('4', 'right')] }]
function show(given: Record<string, unknown> = {}, slots = {}) {
  const props: Record<string, unknown> = reactive({ label: 'Cases', groups, states, ...given })
  for (const model of ['modelValue', 'state']) if (model in given) props[`onUpdate:${model}`] = (chosen: unknown) => { props[model] = chosen }
  const { root } = mount(CellGrid as Component, () => ({ ...props }), slots)
  const all = () => [...root.querySelectorAll<HTMLElement>('[data-key]')]
  return { root, props, all, at: (name: string) => root.querySelector<HTMLElement>(`[data-key="${name}"]`)!, stops: () => all().filter(each => each.tabIndex === 0).map(each => each.dataset['key']), reading: () => root.querySelector('.ui-cell-grid__foot')!.textContent!.trim() }
}

test('every cell says its name and its state, one without a state is not taken for the normal case', () => {
  const { root, all } = show()
  expect(all().map(each => each.getAttribute('aria-label'))).toEqual(['Case 1, Right as before', 'Case 2, Newly wrong', 'Case 3, Not known yet', 'Case 4, Right as before'])
  expect([...root.querySelectorAll('li')].map(each => each.textContent!.replace(/\s+/g, ' ').trim())).toEqual(['Newly wrong 1', 'Right as before 2', 'Not known yet 1'])
  expect([...root.querySelectorAll('[role=rowgroup]')].map(each => each.getAttribute('aria-label'))).toEqual(['Refunds', null])
  expect([...root.querySelectorAll('[role=columnheader], [role=rowheader]')].map(each => each.textContent)).toEqual(['1', '2', 'A'])
  expect(root.querySelector('button')).toBeNull()
})

test('how full: empty, a share, and what is too much', () => {
  const { all } = show({ states: [], groups: [{ key: 'bins', cells: [cell('a', undefined, 0), cell('b', undefined, 0.45), cell('c', undefined, 1.2)] }] })
  expect(all().map(each => each.getAttribute('aria-label'))).toEqual(['Case a, empty', 'Case b, 45% full', 'Case c, 20% over'])
  expect(all().map(each => each.querySelector('.ui-cell-grid__level') !== null)).toEqual([false, true, true])
})

test('one tab stop; the arrow keys move it, and the line below reads the cell', async () => {
  const { at, stops, reading } = show()
  await settle()
  expect([stops(), reading()]).toEqual([['1'], ''])
  at('1').focus()
  key(at('1'), 'ArrowRight')
  await settle()
  expect([document.activeElement, stops(), reading()]).toEqual([at('2'), ['2'], 'Case 2Newly wrong'])
  key(at('2'), 'PageDown')
  await settle()
  expect([document.activeElement, stops()]).toEqual([at('4'), ['4']])
  key(at('4'), 'Home', { ctrlKey: true })
  await settle()
  expect(document.activeElement).toBe(at('1'))
})

test('with v-model a press opens a cell, and the open cell is the tab stop', async () => {
  const { at, props, stops, reading } = show({ modelValue: '2' })
  await settle()
  expect([at('2').tagName, at('2').getAttribute('aria-selected'), stops(), reading()]).toEqual(['BUTTON', 'true', ['2'], 'Case 2Newly wrong'])
  at('4').click()
  await settle()
  expect([props['modelValue'], at('4').getAttribute('aria-selected'), at('2').getAttribute('aria-selected')]).toEqual(['4', 'true', 'false'])
})

test('with v-model:state the legend filters, also by what is not known', async () => {
  const { root, props, all } = show({ state: null })
  await settle()
  const entries = [...root.querySelectorAll<HTMLButtonElement>('li button')]
  const off = () => all().filter(each => 'off' in each.dataset).map(each => each.dataset['key'])
  entries[0]!.click()
  await settle()
  expect([props['state'], entries[0]!.getAttribute('aria-pressed'), off()]).toEqual(['broken', 'true', ['1', '3', '4']])
  entries[2]!.click()
  await settle()
  expect([props['state'], off()]).toEqual(['', ['1', '2', '4']])
  entries[2]!.click()
  await settle()
  expect([props['state'], off()]).toEqual([null, []])
})

test('what a search found is marked and counted; nothing found is said too', async () => {
  const { root, props, all } = show({ found: ['2', '4'] })
  const marked = () => all().filter(each => 'found' in each.dataset).map(each => each.dataset['key'])
  const status = () => root.querySelector('[role=status]')!.textContent
  expect([marked(), status()]).toEqual([['2', '4'], '2 of 4 found'])
  props['found'] = []
  await settle()
  expect([marked(), status()]).toEqual([[], '0 of 4 found'])
  props['found'] = null
  await settle()
  expect(status()).toBe('')
})

test('for a table: one picture with its counts as its name', () => {
  const { root } = show({ show: 'cells' })
  expect([root.querySelector('[role=img]')!.getAttribute('aria-label'), root.querySelectorAll('.ui-cell-strip__mark').length]).toEqual(['Cases: Newly wrong 1, Right as before 2, Not known yet 1', 4])
})

test('loading has its places, nothing says so, an error can be tried again', async () => {
  let tries = 0
  const { root, props } = show({ groups: [], loading: true, loadingCells: 6, onRetry: () => { tries += 1 } }, { empty: () => 'No cases yet.' })
  expect([root.querySelector('[aria-busy=true]') !== null, root.querySelectorAll('.ui-cell-grid__waiting span').length]).toEqual([true, 6])
  props['loading'] = false
  await settle()
  expect(root.textContent!.trim()).toBe('No cases yet.')
  props['error'] = 'The server did not answer.'
  await settle()
  root.querySelector('button')!.click()
  expect([root.querySelector('[role=alert]')!.textContent!.includes('The server did not answer.'), tries]).toEqual([true, 1])
})

test('a place that is empty has a state of its own, said once; the legend shows which state holds something', () => {
  const holds: CellState[] = [{ key: 'stock', label: 'Can be taken' }, { key: 'free', label: 'Free place' }]
  const bins: CellGroup[] = [{ key: 'bins', cells: [cell('a', 'stock', 0.4), cell('b', 'stock', 0), cell('c', 'free', 0)] }]
  const { root, all } = show({ states: holds, groups: bins })
  // An emptied bin of a state that also holds something still says that it is empty.
  expect(all().map(each => each.getAttribute('aria-label'))).toEqual(['Case a, 40% full, Can be taken', 'Case b, empty, Can be taken', 'Case c, Free place'])
  expect(all().map(each => 'vacant' in each.dataset)).toEqual([false, true, true])
  expect([...root.querySelectorAll('.ui-cell-grid__key')].map(each => each.querySelector('i') !== null)).toEqual([true, false])
})

test('a failed refresh takes no cell away; after Retry the focus stays in the piece', async () => {
  const { root, props, all } = show({ error: 'Not updated since 08:52.' })
  await settle()
  expect([all().length, root.querySelector('[role=alert]')!.textContent!.includes('Not updated since 08:52.')]).toEqual([4, true])
  root.querySelector('button')!.focus()
  props['error'] = undefined
  await settle()
  expect([root.querySelector('button'), document.activeElement]).toEqual([null, root.querySelector('.ui-cell-grid')])
})
