// Chart mounted (D69): the slider's reading by key, pointer and focus, a push under it, and what
// stands there without data. Geometry in pixels is a browser probe's, not jsdom's.
import { afterEach, expect, test } from 'bun:test'
import { nextTick, shallowRef, type Component } from 'vue'
import { key, mount, type Mounted } from '../../scripts/test/mount'
import Chart from './Chart.vue'
import type { ChartSeries } from './chart'

let view: Mounted | undefined
afterEach(() => {
  view?.unmount()
  view = undefined
})

const days = (first: number, length: number) => Array.from({ length }, (_, index) => ({ key: `d${first + index}`, label: `Day ${first + index}` }))
const paid: ChartSeries = { key: 'paid', label: 'Paid', tone: 1, values: [4, null, 6] }
const open: ChartSeries = { key: 'open', label: 'Open', tone: 2, values: [1, 2, 0] }

function chart(start: Record<string, unknown> = {}) {
  const props = shallowRef<Record<string, unknown>>({ label: 'Orders per day', type: 'line', categories: days(1, 3), series: [paid, open], format: (value: number) => `${value} pcs`, ...start })
  view = mount(Chart as Component, () => props.value)
  const root = view.root
  return {
    root,
    plot: root.querySelector<HTMLElement>('[role="slider"]')!,
    tip: () => root.querySelector('.ui-chart__tip'),
    set: async (patch: Record<string, unknown>) => { props.value = { ...props.value, ...patch }; await nextTick() },
  }
}
const text = (plot: Element) => plot.getAttribute('aria-valuetext')

/** jsdom lays nothing out: the plot is 300 px wide from x = 0. */
async function point(plot: HTMLElement, type: string, clientX: number, pointerType = 'mouse') {
  plot.getBoundingClientRect = () => ({ left: 0, width: 300 }) as DOMRect
  plot.dispatchEvent(new PointerEvent(type, { clientX, pointerType, bubbles: type !== 'pointerleave' }))
  await nextTick()
}

test('the plot is one slider that says the category and every value, the latest first', async () => {
  const { root, plot, tip } = chart()
  expect(root.querySelectorAll('[role="slider"]')).toHaveLength(1)
  expect(plot.getAttribute('aria-label')).toBe('Orders per day')
  expect([plot.getAttribute('aria-valuemin'), plot.getAttribute('aria-valuenow'), plot.getAttribute('aria-valuemax')]).toEqual(['1', '3', '3'])
  expect(text(plot)).toBe('Day 3: Paid 6 pcs, Open 0 pcs')
  expect(tip()).toBeNull()
  plot.focus()
  await nextTick()
  expect(tip()?.textContent).toContain('Day 3')
  const event = key(plot, 'ArrowLeft')
  await nextTick()
  expect(event.defaultPrevented).toBe(true)
  expect(text(plot)).toBe('Day 2: Paid No value, Open 2 pcs')
  expect(key(plot, 'ArrowLeft', { altKey: true }).defaultPrevented).toBe(false)
})

test('Escape and blur end the reading and keep its place; the first Escape is the chart\'s own', async () => {
  const { plot, tip } = chart()
  plot.focus()
  key(plot, 'Home')
  await nextTick()
  expect(key(plot, 'Escape').defaultPrevented).toBe(true)
  await nextTick()
  expect(tip()).toBeNull()
  expect(text(plot)).toStartWith('Day 1')
  expect(key(plot, 'Escape').defaultPrevented).toBe(false)
  key(plot, 'ArrowRight')
  await nextTick()
  expect(tip()?.textContent).toContain('Day 2')
  plot.blur()
  await nextTick()
  expect(tip()).toBeNull()
})

test('the mouse reads the nearest category and ends it by leaving, unless the plot has the focus', async () => {
  const { plot, tip } = chart()
  await point(plot, 'pointermove', 120)
  expect(tip()?.textContent).toContain('Day 2')
  await point(plot, 'pointermove', 299.9)
  expect(tip()?.textContent).toContain('Day 3')
  await point(plot, 'pointerleave', 400)
  expect(tip()).toBeNull()
  plot.focus()
  await point(plot, 'pointermove', 10)
  await point(plot, 'pointerleave', -10)
  expect(tip()?.textContent).toContain('Day 1')
})

test('a finger keeps the reading when it lifts, a scroll that starts on the plot ends it', async () => {
  const { plot, tip } = chart()
  await point(plot, 'pointerdown', 10, 'touch')
  await point(plot, 'pointerup', 10, 'touch')
  await point(plot, 'pointerleave', 10, 'touch')
  expect(tip()?.textContent).toContain('Day 1')
  expect(document.activeElement).toBe(plot)
  await point(plot, 'pointercancel', 10, 'touch')
  expect(tip()).toBeNull()
})

test('a push that moves the window keeps the category being read', async () => {
  const { plot, set } = chart()
  plot.focus()
  key(plot, 'ArrowLeft')
  await set({ categories: days(2, 3), series: [{ ...paid, values: [5, 6, 7] }] })
  expect(text(plot)).toBe('Day 2: Paid 5 pcs')
  expect(plot.getAttribute('aria-valuenow')).toBe('1')
})

test('a day that leaves the window leaves the reading at that end, not at the latest day', async () => {
  const { plot, set } = chart({ series: [open] })
  plot.focus()
  key(plot, 'Home')
  await nextTick()
  await set({ categories: days(2, 3) })
  expect(text(plot)).toStartWith('Day 2')
  await set({ categories: days(3, 3) })
  expect(text(plot)).toStartWith('Day 3')
  // Fewer categories than the place that was read: the last one there is.
  key(plot, 'End')
  await nextTick()
  await set({ categories: days(10, 2) })
  expect(text(plot)).toStartWith('Day 11')
})

test('a chart whose data goes while it is read gives Escape back', async () => {
  const { plot, set } = chart()
  await point(plot, 'pointermove', 120)
  await set({ series: [] })
  expect(key(document.body, 'Escape').defaultPrevented).toBe(false)
})

test('a chart that goes away while it is read leaves no Escape listener behind', async () => {
  const { plot, tip } = chart()
  await point(plot, 'pointermove', 120)
  expect(tip()).not.toBeNull()
  view!.unmount()
  expect(key(document.body, 'Escape').defaultPrevented).toBe(false)
})

test('the table holds the same numbers and is named after the chart', () => {
  const { root } = chart()
  expect(root.querySelector('summary')?.getAttribute('aria-label')).toBe('Values as a table: Orders per day')
  const rows = [...root.querySelectorAll('tr')].map(row => [...row.children].map(cell => cell.textContent))
  expect(rows).toEqual([['Category', 'Paid', 'Open'], ['Day 1', '4 pcs', '1 pcs'], ['Day 2', 'No value', '2 pcs'], ['Day 3', '6 pcs', '0 pcs']])
})

test('a gap draws no line: lone values and the last value get a dot', () => {
  const { root } = chart({ series: [paid] })
  expect(root.querySelectorAll('polyline')).toHaveLength(0)
  expect([...root.querySelectorAll<HTMLElement>('.ui-chart__dot')].map(dot => dot.style.bottom)).toEqual(['66.6667%', '100%'])
  expect(root.querySelector('.ui-chart__legend')).toBeNull()
})

test('the category being read marks its value on each line that has one', async () => {
  const { root, plot } = chart()
  const dots = () => root.querySelectorAll('.ui-chart__dot').length
  const atRest = dots()
  plot.focus()
  key(plot, 'Home')
  await nextTick()
  expect(dots()).toBe(atRest + 2)
  key(plot, 'ArrowRight')
  await nextTick()
  expect(dots()).toBe(atRest + 1)
})

test('the axes take tickFormat, whole and the short labels, the plot its height', () => {
  const { root, plot } = chart({
    type: 'bar', whole: true, height: '9rem', tickFormat: (value: number) => `${value}k`,
    categories: days(1, 2).map(day => ({ ...day, short: day.key })), series: [{ ...open, values: [1, 2] }],
  })
  expect([...root.querySelectorAll('.ui-chart__y span')].map(tick => tick.textContent)).toEqual(['0k', '1k', '2k'])
  expect([...root.querySelectorAll('.ui-chart__x [data-width="narrow"]')].map(label => label.textContent)).toEqual(['d1', 'd2'])
  expect(plot.style.height).toBe('9rem')
})

test('tones 4 to 6 are dashed lines unless told otherwise; bars never are', async () => {
  const series = [1, 4, 5].map(tone => ({ key: `s${tone}`, label: `S${tone}`, tone, values: [1, 2, 3], ...(tone === 5 ? { dashed: false } : {}) }))
  const { root, set } = chart({ series })
  const dashed = () => [...root.querySelectorAll('.ui-chart__legend .ui-chart__key')].map(entry => entry.hasAttribute('data-dashed'))
  expect(dashed()).toEqual([false, true, false])
  await set({ type: 'bar' })
  expect(dashed()).toEqual([false, false, false])
})

test('bars stack to the total of the category and skip 0 and missing values', () => {
  const { root } = chart({ type: 'bar', whole: true })
  const columns = [...root.querySelectorAll('.ui-chart__column')].map(column => [...column.querySelectorAll<HTMLElement>('.ui-chart__bar')].map(bar => Math.round(parseFloat(bar.style.height))))
  expect(columns).toEqual([[67, 17], [33], [100]])
  // The labels, the reading and the pointer count from the left, also on a page that reads from the right.
  expect(root.querySelector('.ui-chart__columns')?.getAttribute('dir')).toBe('ltr')
})

test('no data: a placeholder while loading, then the empty text or slot; data while loading stays', async () => {
  const { root, set } = chart({ categories: [], series: [], loading: true })
  expect(root.querySelector('.ui-skeleton')).not.toBeNull()
  expect(root.querySelector('.ui-chart')!.getAttribute('aria-busy')).toBe('true')
  expect(root.querySelector('.ui-chart')!.hasAttribute('data-state')).toBe(false)
  await set({ loading: false, categories: days(1, 2), series: [{ ...paid, values: [null, null] }] })
  expect(root.querySelector('[role="slider"]')).toBeNull()
  expect(root.querySelector('.ui-chart__empty')?.textContent).toBe('No data to show yet')
  await set({ loading: true, series: [{ ...paid, values: [0, 0] }] })
  expect(root.querySelector('[role="slider"]')).not.toBeNull()
  expect(root.querySelector('.ui-chart')!.getAttribute('data-state')).toBe('refreshing')
})
