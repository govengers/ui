// Distribution mounted: every bar says itself, what is open stands in its bin, late or beyond the axis
// is said, and as a filter the bars are one tab stop.
import { expect, test } from 'bun:test'
import { reactive, type Component } from 'vue'
import { key, mount, settle } from '../../scripts/test/mount'
import Distribution, { type Bin, type OpenItem } from './Distribution.vue'

const bins: Bin[] = [5, 17, 0, 2].map((count, index) => ({ key: `d${index + 1}`, to: index + 1, label: `${index + 1} days`, short: String(index + 1), count }))
const item = (label: string, value: number): OpenItem => ({ key: label, label, value, to: `/${label}` })
function show(given: Record<string, unknown> = {}) {
  const props: Record<string, unknown> = reactive({ label: 'Days until done', axis: 'Days', counted: 'Finished', openLabel: 'Open now', bins, ...given })
  if ('modelValue' in given) props['onUpdate:modelValue'] = (chosen: unknown) => { props['modelValue'] = chosen }
  const { root } = mount(Distribution as Component, () => ({ ...props }))
  const columns = () => [...root.querySelectorAll('.ui-distribution__column')]
  return { root, props, columns, bars: () => [...root.querySelectorAll<HTMLButtonElement>('button.ui-distribution__bin')], sentences: () => columns().map(column => column.querySelector('.ui-visually-hidden')!.textContent) }
}
const names = (column: Element) => [...column.querySelectorAll('.ui-distribution__item')].map(each => each.textContent!.trim())

test('every bar says its count and what is open there', () => {
  const { root, columns, sentences } = show({ open: [item('A-1', 2), item('A-2', 1.5)] })
  expect(sentences()).toEqual(['1 days: Finished 5', '2 days: Finished 17, Open now 2', '3 days: Finished 0', '4 days: Finished 2'])
  expect(names(columns()[1]!)).toEqual(['A-1', 'A-2'])
  expect([...root.querySelectorAll('a')].map(link => link.getAttribute('href'))).toEqual(['/A-1', '/A-2'])
  expect(root.querySelector('button')).toBeNull()
})

test('as a count a bar says how many are open there, late when one of them is, and the sentence stays the same', () => {
  const { root, columns, sentences } = show({ openAs: 'count', marks: [{ value: 3, label: '85 of 100' }], open: [item('late', 4), ...[1, 2, 3, 4].map(each => item(`N-${each}`, 1))] })
  expect(columns().map(names)).toEqual([['4'], [], [], ['1']])
  expect(columns()[3]!.querySelector('[data-late]')).not.toBeNull()
  expect([sentences()[0], root.querySelector('a, button')]).toEqual(['1 days: Finished 5, Open now 4', null])
})

test('what is past the last line says so; five in one bin are three and a number', () => {
  const { columns } = show({ marks: [{ value: 3, label: '85 of 100' }, { value: 2, label: 'Half' }], open: [item('late', 4), item('due', 3), ...[1, 2, 3, 4, 5].map(each => item(`N-${each}`, 1))] })
  expect(names(columns()[3]!)).toEqual(['late, past the line "85 of 100"'])
  expect(names(columns()[2]!)).toEqual(['due'])
  expect(names(columns()[0]!)).toEqual(['N-1', 'N-2', 'N-3', '2 more'])
})

test('beyond the axis is said and not put into the last bin', () => {
  const { root, columns } = show({ marks: [{ value: 9, label: 'Never' }], open: [item('older', 30), item('old', 7), item('odd', Number.NaN), { ...item('lost', 0), value: null }, item('early', -1)] })
  expect([columns().flatMap(names), root.querySelector('.ui-distribution__mark')]).toEqual([[], null])
  // The oldest one is what somebody looks for: it is a link and late like the others.
  const said = [...root.querySelectorAll('.ui-distribution__apart')].map(each => [each.firstChild!.textContent!.trim(), ...names(each)])
  expect(said).toEqual([['Open now beyond the axis:', 'older (30), past the line "Never"', 'old (7)', 'early (-1)'], ['Open now, value not known:', 'odd', 'lost']])
  expect([...root.querySelectorAll('.ui-distribution__apart a')].map(link => link.getAttribute('href'))).toEqual(['/older', '/old', '/early', '/odd', '/lost'])
})

test('the last one that is done leaves too: its list stays, and is none', async () => {
  const { root, props, columns } = show({ open: [item('A-1', 2)] })
  const list = columns()[1]!.querySelector('ul')
  expect([list!.getAttribute('role'), list!.getAttribute('aria-label')]).toEqual(['list', 'Open now'])
  props['open'] = []
  await settle()
  expect([columns()[1]!.querySelector('ul') === list, list!.getAttribute('role'), list!.getAttribute('aria-label')]).toEqual([true, 'presentation', null])
  expect(root.querySelector('[role="list"][aria-label="Open now"]')).toBeNull()
})

test('where counts or the name of a line have no room beside each other, the bars lie in a narrow place', () => {
  const lies = (given: Record<string, unknown>) => show({ openLabel: '', ...given }).root.querySelector<HTMLElement>('.ui-distribution')!.dataset['lies']
  const many = Array.from({ length: 12 }, (_, index) => ({ key: `${index}`, to: index, label: `${index}`, count: 12840 }))
  expect([lies({}), lies({ modelValue: null }), lies({ bins: many }), lies({ marks: [{ value: 2, label: '85 von 100 Rechnungen wurden innerhalb von 2 Tagen bezahlt' }] })]).toEqual([undefined, 'true', 'true', 'true'])
  // A line through a bar moves the counts beside it: twelve narrow bars have no room for that, a line at the end of one needs none.
  const twelve = many.map(bin => ({ ...bin, count: 17 }))
  expect([lies({ bins: twelve, marks: [{ value: 2, label: 'Half' }] }), lies({ bins: twelve, marks: [{ value: 2.5, label: 'Half' }] }), lies({ marks: [{ value: 2.5, label: 'Half' }] })]).toEqual([undefined, 'true', undefined])
})

test('as a filter: one tab stop, arrows move it, a press chooses and lets go', async () => {
  const { props, bars } = show({ modelValue: null })
  const stops = () => bars().map(bar => bar.tabIndex).join()
  expect(stops()).toBe('0,-1,-1,-1')
  bars()[0]!.focus()
  key(bars()[0]!, 'ArrowRight')
  await settle()
  expect([document.activeElement, stops()]).toEqual([bars()[1]!, '-1,0,-1,-1'])
  bars()[1]!.click()
  await settle()
  expect([props['modelValue'], bars()[1]!.getAttribute('aria-pressed')]).toEqual(['d2', 'true'])
  // Lying bars stand below each other.
  key(bars()[1]!, 'ArrowDown')
  expect(document.activeElement).toBe(bars()[2]!)
  key(bars()[2]!, 'ArrowUp')
  expect(document.activeElement).toBe(bars()[1]!)
  key(bars()[1]!, 'End')
  await settle()
  expect(document.activeElement).toBe(bars()[3]!)
  bars()[1]!.click()
  await settle()
  expect(props['modelValue']).toBeNull()
})

test('a bin that goes takes the tab stop with it to the first', async () => {
  const { props, bars } = show({ modelValue: null })
  bars()[3]!.focus()
  await settle()
  props['bins'] = bins.slice(0, 2)
  await settle()
  expect(bars().map(bar => bar.tabIndex)).toEqual([0, -1])
})

test('the names that had no room come with a press on their number', async () => {
  const { root, columns } = show({ open: [1, 2, 3, 4, 5].map(each => item(`N-${each}`, 1)) })
  await settle()
  const more = [...root.querySelectorAll('button')].find(button => button.textContent === '2 more')!
  more.focus()
  more.click()
  await settle()
  await new Promise(resolve => setTimeout(resolve, 0))
  expect(names(columns()[0]!).filter(name => name !== '2 more')).toEqual(['N-1', 'N-2', 'N-3', 'N-4', 'N-5'])
  // The number that was pressed is on its way out: the keyboard goes on at the first of the names that came.
  expect(document.activeElement!.textContent).toBe('N-4')
})

test('a count that is not known is said, and takes nothing from the others', () => {
  const { root, sentences } = show({ bins: [bins[0], { ...bins[1], count: null }, { ...bins[2], count: -1 }, bins[3]] })
  expect(sentences()).toEqual(['1 days: Finished 5', '2 days: Finished Not known yet', '3 days: Finished Not known yet', '4 days: Finished 2'])
  expect([...root.querySelectorAll<HTMLElement>('.ui-distribution__bar')].map(bar => bar.style.getPropertyValue('--up'))).toEqual(['100%', '0%', '0%', '40%'])
  expect(root.querySelectorAll('.ui-distribution__room[data-unknown]')).toHaveLength(2)
})

test('a line beyond the axis is said: what is judged by it can be read', () => {
  const { root, columns } = show({ marks: [{ value: 2, label: 'Half within 2 days' }, { value: 12, label: '85 of 100 within 12 days' }], open: [item('due', 3.5)] })
  expect([root.querySelectorAll('.ui-distribution__mark').length, root.textContent!.includes('Beyond the axis: 85 of 100 within 12 days'), names(columns()[3]!)]).toEqual([1, true, ['due']])
})

test('between lying bars a line stands at the end that is nearer, two at one end below each other', () => {
  const { root } = show({ marks: [{ value: 0.2, label: 'a' }, { value: 2, label: 'b' }, { value: 2.4, label: 'c' }, { value: 2.6, label: 'd' }] })
  expect([...root.querySelectorAll<HTMLElement>('.ui-distribution__mark')].map(line => ['--after', '--below'].map(name => line.style.getPropertyValue(name)).join())).toEqual(['0,0', '2,0', '2,1', '3,0'])
})

test('a failed refresh takes no bar away; after Retry the focus stays in the piece', async () => {
  const { root, props, columns } = show({ error: 'Not updated since 08:52.' })
  await settle()
  expect([columns().length, root.querySelector('[role="alert"]')!.textContent!.includes('Not updated since 08:52.')]).toEqual([4, true])
  root.querySelector('button')!.focus()
  Object.assign(props, { error: undefined })
  await settle()
  expect([root.querySelector('button'), document.activeElement]).toEqual([null, root.querySelector('.ui-distribution')])
})
