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

test('what is past the last line says so; five in one bin are three and a number', () => {
  const { columns } = show({ marks: [{ value: 3, label: '85 of 100' }, { value: 2, label: 'Half' }], open: [item('late', 4), item('due', 3), ...[1, 2, 3, 4, 5].map(each => item(`N-${each}`, 1))] })
  expect(names(columns()[3]!)).toEqual(['late, past the line "85 of 100"'])
  expect(names(columns()[2]!)).toEqual(['due'])
  expect(names(columns()[0]!)).toEqual(['N-1', 'N-2', 'N-3', '2 more'])
})

test('beyond the axis is said and not put into the last bin', () => {
  const { root, columns } = show({ marks: [{ value: 9, label: 'Never' }], open: [item('old', 30)] })
  expect([columns().flatMap(names), root.querySelector('.ui-distribution__mark'), root.textContent!.includes('Open now beyond the axis: old')]).toEqual([[], null, true])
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

/** Four bars, 30 px each: a finger is wider than one of them. */
function finger(root: HTMLElement) {
  const plot = root.querySelector<HTMLElement>('ol')!
  plot.getBoundingClientRect = () => ({ left: 100, right: 220, width: 120 }) as DOMRect
  return (type: string, x: number, pointerType = 'touch') => plot.querySelector('.ui-distribution__bin')!.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, pointerType }))
}

test('a finger that lands beside its bar slides there; letting go chooses, sliding chooses nothing yet', async () => {
  const { root, props, bars } = show({ modelValue: null })
  const touch = finger(root)
  const lit = () => bars().findIndex(bar => 'chosen' in bar.dataset)
  touch('pointerdown', 105)
  await settle()
  expect([lit(), props['modelValue']]).toEqual([0, null])
  touch('pointermove', 175)
  await settle()
  expect([lit(), props['modelValue']]).toEqual([2, null])
  touch('pointermove', 400) // Beyond the last one is the last one.
  touch('pointerup', 400)
  bars()[0]!.click() // Some browsers send one to where the finger came down.
  await settle()
  expect([lit(), props['modelValue'], bars().map(bar => bar.tabIndex).join()]).toEqual([3, 'd4', '-1,-1,-1,0'])
})

test('a finger that scrolls the page, and a mouse that is dragged, choose nothing', async () => {
  const { root, props } = show({ modelValue: null })
  const touch = finger(root)
  touch('pointerdown', 105)
  touch('pointermove', 175)
  touch('pointercancel', 175)
  touch('pointerup', 175)
  touch('pointerdown', 105, 'mouse')
  touch('pointermove', 175, 'mouse')
  touch('pointerup', 175, 'mouse')
  await settle()
  expect(props['modelValue']).toBeNull()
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
