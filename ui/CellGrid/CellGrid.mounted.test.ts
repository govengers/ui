// CellGrid mounted: every cell says its state, one tab stop that the arrow keys move, opening, filtering,
// a search, and the strip for a table.
import { expect, test } from 'bun:test'
import { nextTick, reactive, type Component } from 'vue'
import { key, mount, settle } from '../../scripts/test/mount'
import { TestResizeObserver } from '../../scripts/test/resize'
import CellGrid, { type Cell, type CellGroup, type CellState } from './CellGrid.vue'

const states: CellState[] = [{ key: 'broken', label: 'Newly wrong', icon: 'arrow-down', tone: 'danger' }, { key: 'right', label: 'Right as before' }]
const cell = (name: string, state?: string, level?: number): Cell => ({ key: name, label: `Case ${name}`, text: name, state, level })
const groups: CellGroup[] = [{ key: 'refunds', label: 'Refunds', cells: [cell('1', 'right'), cell('2', 'broken'), cell('3')] }, { key: 'rack', columns: 2, across: ['1', '2'], down: ['A'], cells: [null, cell('4', 'right')] }]
function show(given: Record<string, unknown> = {}, slots = {}) {
  const props: Record<string, unknown> = reactive({ label: 'Cases', groups, states, ...given })
  for (const model of ['modelValue', 'state']) if (model in given) props[`onUpdate:${model}`] = (chosen: unknown) => { props[model] = chosen }
  const { root } = mount(CellGrid as Component, () => ({ ...props }), slots)
  const all = () => [...root.querySelectorAll<HTMLElement>('[data-key]')]
  return { root, props, all, at: (name: string) => root.querySelector<HTMLElement>(`[data-key="${name}"]`)!, stops: () => all().filter(each => each.tabIndex === 0).map(each => each.dataset['key']), reading: () => root.querySelector('.ui-cell-grid__reading')?.textContent!.trim() ?? '', resting: () => [...root.querySelectorAll('.ui-cell-grid__rest:not([data-away]) li')].map(each => each.textContent!.trim()) }
}

test('every cell says its name and its state, one without a state is not taken for the normal case', () => {
  const { root, all } = show()
  expect(all().map(each => each.getAttribute('aria-label'))).toEqual(['Case 1, Right as before', 'Case 2, Newly wrong', 'Case 3, Not known yet', 'Case 4, Right as before'])
  expect([...root.querySelectorAll('.ui-cell-grid__legend li')].map(each => each.textContent!.replace(/\s+/g, ' ').trim())).toEqual(['Newly wrong 1', 'Right as before 2', 'Not known yet 1'])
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

test('at rest the line names what is wrong, or the few that are asked for; the keys go from one of these to the next', async () => {
  const many: CellGroup[] = [{ key: 'rows', cells: Array.from({ length: 40 }, (_, index) => cell(String(index + 1), [3, 12, 13, 30, 39].includes(index + 1) ? 'broken' : 'right')) }]
  const { at, props, resting, stops, reading } = show({ groups: many, state: null })
  await settle()
  expect(resting()).toEqual(['Newly wrong', 'Case 3', 'Case 12', 'Case 13', '2 more'])
  props['state'] = 'broken'
  await settle()
  expect([resting(), stops()]).toEqual([['Case 3', 'Case 12', 'Case 13', '2 more'], ['3']])
  at('3').focus()
  key(at('3'), 'ArrowRight')
  await settle()
  // While a cell speaks the names keep their room and are not seen.
  expect([document.activeElement, reading(), resting()]).toEqual([at('12'), 'Case 12Newly wrong', []])
  key(at('12'), 'End', { ctrlKey: true })
  expect(document.activeElement).toBe(at('39'))
  // Thirty-five names say nothing.
  props['state'] = 'right'
  ;(document.activeElement as HTMLElement).blur()
  await settle()
  expect(resting()).toEqual([])
})

test('the open cell speaks at rest, but not for a search that did not find it', async () => {
  const { props, reading, resting } = show({ modelValue: '4', found: null })
  await settle()
  expect([reading(), resting()]).toEqual(['Case 4Right as before', []])
  props['found'] = ['2']
  await settle()
  expect([reading(), resting()]).toEqual(['', ['Case 2']])
})

test('beside a list that names them the line keeps still at rest, and speaks for the pointer and the focus', async () => {
  const { at, root, reading, resting } = show({ modelValue: '4', names: false })
  await settle()
  expect([reading(), resting(), at('4').getAttribute('aria-selected')]).toEqual(['', [], 'true'])
  expect(root.querySelector('.ui-cell-grid__foot')).not.toBeNull()
  at('2').focus()
  await settle()
  expect(reading()).toBe('Case 2Newly wrong')
})

test('a state nobody has told the grid of is not known, also for its filter, which stays until it is taken off', async () => {
  const { root, props, all } = show({ state: '', groups: [{ key: 'one', cells: [cell('1', 'pending'), cell('2', 'right')] }] })
  const lit = () => all().filter(each => !('off' in each.dataset)).map(each => each.dataset['key'])
  const entry = () => [...root.querySelectorAll('.ui-cell-grid__legend button')].at(-1)!.textContent!.replace(/\s+/g, ' ').trim()
  await settle()
  expect([lit(), entry()]).toEqual([['1'], 'Not known yet 1'])
  props['groups'] = [{ key: 'one', cells: [cell('1', 'right'), cell('2', 'right')] }]
  await settle()
  expect([lit(), entry()]).toEqual([[], 'Not known yet 0'])
})

test('a search and a state are asked for together: the count, the names and the keys agree', async () => {
  const { root, props, all, resting, stops } = show({ state: 'right', found: ['2', '4'] })
  await settle()
  const said = () => [root.querySelector('.ui-cell-grid__found')!.textContent, all().filter(each => 'found' in each.dataset).map(each => each.dataset['key']), resting(), stops()]
  const [count, found, names, stop] = said()
  expect([found, stop]).toEqual([['4'], ['4']])
  expect([count, names]).toEqual([expect.stringMatching(/^1 of /), ['Case 4']])
  // Nothing fits both: no cell is a stop, so Tab and Enter do not open one that nobody asked for.
  props['found'] = ['2']
  await settle()
  expect(said()).toEqual([expect.stringMatching(/^0 of /), [], [], []])
})

test('a state that is no longer one filters nothing: no entry could take it off', async () => {
  const { props, all } = show({ state: 'broken' })
  const off = () => all().filter(each => 'off' in each.dataset).length
  await settle()
  expect(off()).toBeGreaterThan(0)
  props['states'] = [{ key: 'right', label: 'Right as before' }]
  await settle()
  expect(off()).toBe(0)
})

test('a press beside the cells opens nothing, also in a row that has a key of its own', async () => {
  const { root, props } = show({ modelValue: null })
  const row = document.createElement('div')
  row.dataset['key'] = 'order-42'
  root.replaceWith(row)
  row.append(root)
  await settle()
  root.querySelector<HTMLElement>('.ui-cell-grid__title')!.click()
  root.querySelector<HTMLElement>('[role=gridcell]:not([data-key])')!.click()
  await settle()
  expect(props['modelValue']).toBeNull()
})

test('nearly full is not full, a little too much is not nothing, and a number that is none is not drawn', () => {
  const { all } = show({ states: [], groups: [{ key: 'bins', cells: [cell('a', undefined, 0.999), cell('b', undefined, 1.004), cell('c', undefined, (0.1 + 0.2) / 0.3), cell('d', undefined, 0.001), cell('f', undefined, 4e-7), cell('g', undefined, 1 + 4e-7), cell('h', undefined, -0.2), cell('e', undefined, Number.NaN)] }] })
  expect(all().map(each => each.getAttribute('aria-label'))).toEqual(['Case a, >99% full', 'Case b, <1% over', 'Case c, 100% full', 'Case d, <1% full', 'Case f, <1% full', 'Case g, <1% over', 'Case h', 'Case e'])
  expect(all().at(-1)!.querySelector('.ui-cell-grid__level')).toBeNull()
})

test('a value that is changed in its object is drawn like one that comes in a new object', async () => {
  const own = reactive([{ key: 'one', cells: [cell('1', 'right')] }])
  const { at, root } = show({ groups: own })
  await settle()
  Object.assign(own[0]!.cells[0]!, { state: 'broken', text: '7' })
  await settle()
  expect([at('1').getAttribute('aria-label'), at('1').textContent, at('1').dataset['tone'], root.querySelector('.ui-cell-grid__legend b')!.textContent]).toEqual(['Case 1, Newly wrong', '7', 'danger', '1'])
})

test('without states "not known" filters nothing', async () => {
  const { root, all } = show({ states: [], state: '' })
  await settle()
  expect([all().filter(each => 'off' in each.dataset).length, root.querySelector('.ui-cell-grid__legend'), root.querySelector('.ui-cell-grid__rest')]).toEqual([0, null, null])
})

test('for a table: what could not be read is said, not an empty strip', async () => {
  const { root, props } = show({ show: 'cells', groups: [], error: 'The runs could not be read.' })
  expect(root.textContent!.trim()).toBe('The runs could not be read.')
  Object.assign(props, { error: undefined, loading: true })
  await settle()
  expect([root.textContent!.trim(), root.querySelector('[aria-busy=true] .ui-skeleton') !== null]).toEqual(['', true])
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
  // The same sign before the sentence as in a Table that could not be read.
  expect(root.querySelector('[role=alert] > p > svg')).not.toBeNull()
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

test('cells that go to another row because the page got narrower do not come in like new results', async () => {
  const { root, at } = show()
  const grid = root.querySelector<HTMLElement>('.ui-cell-grid')!
  /** Two frames later, on a loaded machine whenever that is. */
  const still = async () => { while (grid.dataset['ready'] !== 'true') await Bun.sleep(5) }
  await still()
  Object.defineProperty(at('1'), 'offsetWidth', { value: 40 })
  Object.defineProperty(grid, 'clientWidth', { value: 80 })
  TestResizeObserver.last!.report()
  await nextTick()
  expect([root.querySelectorAll('[role=rowgroup]')[0]!.querySelectorAll('[role=row]').length, grid.dataset['ready']]).toEqual([2, undefined])
  await still()
})

test('two lines where a cell has room for them, and what somebody drags on its element', async () => {
  const bins: CellGroup[] = [{ key: 'bins', cells: [{ key: 'a', label: 'A-03-2, lifting column', text: '12', note: 'AC-650' }, { key: 'b', label: 'A-03-3' }] }]
  const { root, props, all } = show({ states: [], groups: bins, size: 'lg', cellAttrs: ({ key }: Cell) => ({ 'data-drag-item': key }), target: 'b' })
  expect(all().map(each => [each.textContent!.trim(), each.dataset['dragItem'], 'target' in each.dataset])).toEqual([['12AC-650', 'a', false], ['', 'b', true]])
  props['target'] = undefined
  props['size'] = 'md'
  await settle()
  expect(all().map(each => [each.textContent!.trim(), 'target' in each.dataset])).toEqual([['12', false], ['', false]])
  expect(root.querySelector('[data-noted]')).toBeNull()
})

test('groups that belong together stand under one heading, said once and with every group; the keys go on across it', async () => {
  const rack = (name: string, part?: string): CellGroup => ({ key: name, label: `Aisle ${name}`, part, columns: 1, cells: [cell(name, 'right')] })
  const { root, at } = show({ groups: [rack('A', 'Hall'), rack('B', 'Hall'), rack('C', 'Yard'), rack('D')] })
  expect([...root.querySelectorAll('.ui-cell-grid__part')].map(each => [each.textContent, each.nextElementSibling!.getAttribute('aria-label')])).toEqual([['Hall', 'Hall, Aisle A'], ['Yard', 'Yard, Aisle C']])
  expect([...root.querySelectorAll('[role=rowgroup]')].map(each => each.getAttribute('aria-label'))).toEqual(['Hall, Aisle A', 'Hall, Aisle B', 'Yard, Aisle C', 'Aisle D'])
  at('B').focus()
  key(at('B'), 'ArrowRight')
  await settle()
  expect((document.activeElement as HTMLElement).dataset['key']).toBe('C')
})
