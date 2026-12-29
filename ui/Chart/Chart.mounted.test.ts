// Chart mounted (D69): the slider's reading by key, pointer and focus, a push under it, what is drawn
// for which numbers, and what stands there without any. Geometry in pixels is a browser's, not jsdom's.
import { afterEach, expect, test } from 'bun:test'
import { h, nextTick, shallowRef, type Component } from 'vue'
import { key, mount, type Mounted } from '../../scripts/test/mount'
import Chart from './Chart.vue'
import ChartMarks from './ChartMarks.vue'
import type { ChartSeries } from './chart'

let view: Mounted | undefined
afterEach(() => {
  view?.unmount()
  view = undefined
})

const days = (first: number, length: number) => Array.from({ length }, (_, index) => ({ key: `d${first + index}`, label: `Day ${first + index}` }))
const paid: ChartSeries = { key: 'paid', label: 'Paid', values: [4, null, 6] }
const open: ChartSeries = { key: 'open', label: 'Open', values: [1, 2, 0] }

function chart(start: Record<string, unknown> = {}) {
  const props = shallowRef<Record<string, unknown>>({ label: 'Orders per day', type: 'line', categories: days(1, 3), series: [paid, open], format: (value: number) => `${value} pcs`, ...start })
  view = mount(Chart as Component, () => props.value, start['reading'] ? { reading: ({ category }: { category: { label: string } }) => h('a', { href: '/orders' }, `Orders of ${category.label}`) } : {})
  const root = view.root
  const all = <T extends HTMLElement = HTMLElement>(selector: string) => [...root.querySelectorAll<T>(selector)]
  return {
    root, all,
    plot: root.querySelector<HTMLInputElement>('input[type="range"]')!,
    /** The line above the plot. */
    lead: () => root.querySelector('.ui-chart__lead')?.textContent?.replace(/\s+/g, ' ').trim(),
    list: () => all('.ui-chart__list li').map(item => item.textContent!.replace(/\s+/g, ' ').trim()),
    reading: () => root.querySelector('.ui-chart__cursor') !== null,
    /** Bottom and height of the bars per category, in percent. */
    bars: () => all('.ui-chart-marks__band').map(band => [...band.querySelectorAll<HTMLElement>('.ui-chart-marks__bar')].map(bar => { const height = parseFloat(bar.style.height); return [bar.style.top ? 100 - parseFloat(bar.style.top) - height : parseFloat(bar.style.bottom), height].map(Math.round) })),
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

test('the plot is one slider that says the category and every value, the latest known first', async () => {
  const { all, plot, lead, list, reading } = chart()
  expect(all('input[type="range"]')).toHaveLength(1)
  expect(plot.getAttribute('aria-label')).toBe('Orders per day')
  expect([plot.min, plot.value, plot.max]).toEqual(['1', '3', '3'])
  expect(text(plot)).toBe('Day 3: Paid 6 pcs, Open 0 pcs')
  // The answer stands there before anybody touches the plot.
  expect([lead(), list(), reading()]).toEqual(['Day 3', ['Paid 6 pcs', 'Open 0 pcs'], false])
  plot.focus()
  const event = key(plot, 'ArrowLeft')
  await nextTick()
  expect(event.defaultPrevented).toBe(true)
  expect(text(plot)).toBe('Day 2: Paid No value, Open 2 pcs')
  expect([lead(), list(), reading()]).toEqual(['Day 2', ['Paid No value', 'Open 2 pcs'], true])
  expect(key(plot, 'ArrowLeft', { altKey: true }).defaultPrevented).toBe(false)
})

test('what is put under the axis learns where the categories stand', () => {
  view = mount(Chart as Component, () => ({ label: 'Stock', type: 'bar', format: String, categories: ['a', 'b', 'c', 'd'].map(key => ({ key, label: key })), series: [{ key: 's', label: 'Stock', values: [1, 2, 3, 4] }] }), { under: ({ across }: { across: (index: number) => number }) => h('i', `${across(0)} ${across(3)}`) })
  expect(view.root.querySelector('.ui-chart__under')!.textContent).toBe('12.5 87.5')
})

test('the reading rests where the first series ends, not where a plan does', () => {
  const { lead } = chart({ series: [{ ...paid, values: [4, 5, null] }, { ...open, dashed: true }] })
  expect(lead()).toBe('Day 2')
})

test('blur ends the reading and keeps its place, Escape gives it up; the first Escape is the chart\'s own', async () => {
  const picked: string[] = []
  const { plot, reading, lead } = chart({ picked: null, 'onUpdate:picked': (key: string) => picked.push(key) })
  plot.focus()
  key(plot, 'Home')
  await nextTick()
  expect(key(plot, 'Escape').defaultPrevented).toBe(true)
  await nextTick()
  expect([reading(), lead()]).toEqual([false, 'Day 3'])
  expect(text(plot)).toStartWith('Day 3')
  expect(key(plot, 'Escape').defaultPrevented).toBe(false)
  // Enter takes what is shown, not the day that was left.
  key(plot, 'Enter')
  expect(picked).toEqual(['d3'])
  key(plot, 'ArrowLeft')
  await nextTick()
  expect([reading(), lead()]).toEqual([true, 'Day 2'])
  plot.blur()
  await nextTick()
  expect(reading()).toBe(false)
  plot.focus()
  await nextTick()
  expect([reading(), lead()]).toEqual([true, 'Day 2'])
})

test('a screen reader moves it without a key, and a form around it hears nothing of that', async () => {
  const { root, plot, lead } = chart()
  const heard: string[] = []
  for (const type of ['input', 'change']) root.addEventListener(type, () => heard.push(type))
  plot.value = '1'
  plot.dispatchEvent(new Event('input', { bubbles: true }))
  plot.dispatchEvent(new Event('change', { bubbles: true }))
  await nextTick()
  expect([lead(), heard, plot.form]).toEqual(['Day 1', [], null])
})

test('the mouse reads the nearest point of a line and the band of a bar, and ends it by leaving unless the plot has the focus', async () => {
  const { plot, lead, reading, set } = chart()
  await point(plot, 'pointermove', 70)
  expect(lead()).toBe('Day 1')
  await point(plot, 'pointermove', 80)
  expect(lead()).toBe('Day 2')
  await set({ type: 'bar' })
  await point(plot, 'pointermove', 99)
  expect(lead()).toBe('Day 1')
  await point(plot, 'pointermove', 299.9)
  expect(lead()).toBe('Day 3')
  await point(plot, 'pointerleave', 400)
  expect(reading()).toBe(false)
  plot.focus()
  await point(plot, 'pointermove', 10)
  await point(plot, 'pointerleave', -10)
  expect([reading(), lead()]).toEqual([true, 'Day 1'])
})

test('a finger keeps the reading when it lifts, without the ring of the keyboard; a scroll that starts on the plot ends it', async () => {
  const { plot, lead, reading } = chart()
  await point(plot, 'pointerdown', 10, 'touch')
  await point(plot, 'pointerup', 10, 'touch')
  await point(plot, 'pointerleave', 10, 'touch')
  expect([lead(), document.activeElement === plot, plot.hasAttribute('data-touched')]).toEqual(['Day 1', true, true])
  key(plot, 'ArrowRight')
  await nextTick()
  expect(plot.hasAttribute('data-touched')).toBe(false)
  await point(plot, 'pointercancel', 10, 'touch')
  expect(reading()).toBe(false)
})

test('a push that moves the window keeps the category being read', async () => {
  const { plot, set } = chart()
  plot.focus()
  key(plot, 'ArrowLeft')
  await set({ categories: days(2, 3), series: [{ ...paid, values: [5, 6, 7] }] })
  expect(text(plot)).toBe('Day 2: Paid 5 pcs')
  expect(plot.value).toBe('1')
})

test('a day that leaves the window leaves the reading at that end, not at the latest day', async () => {
  const { plot, set } = chart({ series: [open] })
  plot.focus()
  key(plot, 'Home')
  await nextTick()
  await set({ categories: days(2, 3) })
  expect(text(plot)).toStartWith('Day 2')
  // Fewer categories than the place that was read: the last one there is.
  key(plot, 'End')
  await nextTick()
  await set({ categories: days(10, 2) })
  expect(text(plot)).toStartWith('Day 11')
})

test('a chart that goes, or whose data goes, while it is read gives Escape back', async () => {
  const { plot, set } = chart()
  await point(plot, 'pointermove', 120)
  await set({ series: [] })
  expect(key(document.body, 'Escape').defaultPrevented).toBe(false)
  view!.unmount()
  const next = chart()
  await point(next.plot, 'pointermove', 120)
  expect(next.reading()).toBe(true)
  view!.unmount()
  expect(key(document.body, 'Escape').defaultPrevented).toBe(false)
})

test('a loss hangs from the zero line, and what is below zero may take a tone of its own', () => {
  const { bars, all, plot } = chart({ type: 'bar', series: [{ ...paid, values: [40, -20, 60], below: 'danger' }] })
  // The scale runs from -20 to 60: zero stands at a quarter.
  expect(bars()).toEqual([[[25, 50]], [[0, 25]], [[25, 75]]])
  expect(all('.ui-chart-marks__bar').map(bar => [bar.dataset['tone'], bar.hasAttribute('data-under')])).toEqual([['main', false], ['danger', true], ['main', false]])
  expect(all('.ui-chart__y span').map(tick => tick.textContent)).toEqual(['-20 pcs', '0 pcs', '20 pcs', '40 pcs', '60 pcs'])
  expect(all('.ui-chart__grid[data-zero]').map(line => line.style.bottom)).toEqual(['25%'])
  expect(text(plot)).toBe('Day 3: Paid 60 pcs')
})

test('on its way through 0 a bar is a shortage until it is a surplus', () => {
  const at = (place: number) => {
    view?.unmount()
    view = mount(ChartMarks as Component, () => ({ categories: days(1, 1), series: [{ ...paid, values: [1], draw: 'bar', tone: 'main', below: 'danger' }], places: new Map([['paid\nd1', place]]), zero: 50, across: () => 50 }))
    const bar = view.root.querySelector<HTMLElement>('.ui-chart-marks__bar')!
    return [bar.dataset['tone'], bar.dataset['under'] !== undefined, bar.style.height]
  }
  expect([at(30), at(60)]).toEqual([['danger', true, '20%'], ['main', false, '10%']])
})

test('a stack that lacks a part is open at the top, one that is whole is not', () => {
  const { all } = chart({ type: 'bar', series: [{ ...paid, values: [4, 4, 4] }, { ...open, values: [2, null, 2] }] })
  expect(all('.ui-chart-marks__band').map(band => band.querySelector('.ui-chart-marks__open') !== null)).toEqual([false, true, false])
})

test('bars that say their values have a line above them all the same when a link stands in it', () => {
  const { root, lead } = chart({ type: 'bar', series: [paid], values: true, reading: true })
  expect(root.querySelector('a')).not.toBeNull()
  expect(lead()).toBe('6 pcs Day 3 Orders of Day 3')
})

test('the total and the day that takes its place both keep their room, and only one is said', async () => {
  const { all, plot } = chart({ series: [paid], rest: { value: '15 pcs', label: 'in three days' } })
  const both = () => all('.ui-chart__lead').map(line => [line.textContent!.replace(/\s+/g, ' ').trim(), line.getAttribute('aria-hidden')])
  expect(both()).toEqual([['15 pcs in three days', null], ['6 pcs Day 3', 'true']])
  plot.focus()
  await nextTick()
  expect(both()).toEqual([['6 pcs Day 3', null], ['15 pcs in three days', 'true']])
})

test('a small loss is held at the zero line, so its least height never reaches into the profit', () => {
  const { all } = chart({ type: 'bar', series: [{ ...paid, values: [-1, 900, 0] }] })
  const [loss, profit] = all('.ui-chart-marks__bar')
  expect([loss!.style.top !== '', loss!.style.bottom, profit!.style.top]).toEqual([true, '', ''])
})

test('bars stack to the total of the category, say it, and skip 0 and missing values', () => {
  const { bars, list, plot, root } = chart({ type: 'bar', whole: true })
  expect(bars()).toEqual([[[0, 67], [67, 17]], [[0, 33]], [[0, 100]]])
  expect(list()).toEqual(['Paid 6 pcs', 'Open 0 pcs', 'Total 6 pcs'])
  expect(text(plot)).toBe('Day 3: Paid 6 pcs, Open 0 pcs, Total 6 pcs')
  expect([...root.querySelectorAll('tbody tr')][0]!.lastElementChild!.textContent).toBe('5 pcs')
  // The labels, the reading and the pointer count from the left, also on a page that reads from the right.
  expect(root.querySelector('.ui-chart__frame')).not.toBeNull()
})

test('a part that is missing makes the total incomplete, not smaller', async () => {
  const { root, plot, list } = chart({ type: 'bar' })
  plot.focus()
  key(plot, 'ArrowLeft')
  await nextTick()
  expect(list()).toEqual(['Paid No value', 'Open 2 pcs', 'Total Incomplete'])
  expect(text(plot)).toBe('Day 2: Paid No value, Open 2 pcs, Total Incomplete')
  expect(root.querySelectorAll('tbody tr')[1]!.lastElementChild!.textContent).toBe('Incomplete')
})

test('before a series begins and after it ends it says nothing, and a forecast nothing where it leaves its line', async () => {
  const { root, plot, lead, list, set } = chart({ categories: days(1, 4), series: [{ key: 'done', label: 'Done', values: [4, 9, null, null] }, { key: 'pace', label: 'At this pace', values: [null, 9, 12, 16], dashed: true }] })
  expect([lead(), list()]).toEqual(['Day 2', ['Done 9 pcs', 'At this pace']])
  expect(text(plot)).toBe('Day 2: Done 9 pcs')
  plot.focus()
  key(plot, 'End')
  await nextTick()
  expect(list()).toEqual(['Done', 'At this pace 16 pcs'])
  expect(text(plot)).toBe('Day 4: At this pace 16 pcs')
  expect([...root.querySelectorAll('tbody tr')].map(row => [...row.querySelectorAll('td')].map(cell => cell.textContent))).toEqual([['4 pcs', ''], ['9 pcs', ''], ['', '12 pcs'], ['', '16 pcs']])
  // It leaves the line where the last full day ended, and the line goes on with today beside it.
  await set({ series: [{ key: 'done', label: 'Done', values: [4, 9, 9, null], tone: 1 }, { key: 'pace', label: 'At this pace', values: [null, 9, 12, 16], tone: 1, dashed: true }] })
  expect([...root.querySelectorAll('tbody tr')].map(row => row.querySelectorAll('td')[1]!.textContent)).toEqual(['', '', '12 pcs', '16 pcs'])
})

test('one series says how far it is from the line it is held against', async () => {
  const { plot, lead, list, set } = chart({ series: [{ ...paid, values: [4, 5, 6] }, { key: 'before', label: '2025', values: [1, 8, 6], compare: 'line' }] })
  expect([lead(), list()]).toEqual(['6 pcs Day 3', ['Paid', '2025 6 pcs']])
  plot.focus()
  key(plot, 'ArrowLeft')
  await nextTick()
  expect([lead(), list()]).toEqual(['5 pcs Day 2, -3 pcs against 2025', ['Paid', '2025 8 pcs']])
  key(plot, 'ArrowLeft')
  await nextTick()
  expect(lead()).toBe('4 pcs Day 1, +3 pcs against 2025')
  await set({ rest: { value: '15 pcs', label: 'Three days' } })
  plot.blur()
  await nextTick()
  expect(lead()).toBe('15 pcs Three days')
})

test('side by side each bar says its own value', () => {
  const { all } = chart({ type: 'bar', grouped: true, values: true })
  const said = all('.ui-chart-marks__value')
  expect(said.map(each => each.textContent)).toEqual(['4 pcs', '1 pcs', '2 pcs', '6 pcs', '0 pcs'])
  expect(new Set(said.map(each => each.style.left)).size).toBe(5)
  expect(said.filter(each => each.hasAttribute('data-key')).map(each => each.textContent)).toEqual(['6 pcs'])
})

test('side by side there is no total, and each series stands on the line', async () => {
  const { bars, list, set } = chart({ type: 'bar', grouped: true })
  expect(bars()[0]!.map(([foot]) => foot)).toEqual([0, 0])
  expect(list()).not.toContain('Total 6 pcs')
  await set({ grouped: false })
  expect(list()).toContain('Total 6 pcs')
})

test('a draft shows what stands as an outline, only where it would change', async () => {
  const { all, bars, list, set } = chart({ type: 'bar', series: [{ ...open, values: [3, -2, 4] }] })
  await set({ series: [{ ...open, values: [3, 5, 4] }, { key: 'now', label: 'As it stands', values: [3, -2, 4], compare: 'outline' }] })
  expect(all('.ui-chart-marks__outline')).toHaveLength(1)
  expect(all('.ui-chart-marks__outline')[0]!.hasAttribute('data-under')).toBe(true)
  expect(bars().map(band => band.length)).toEqual([1, 1, 1])
  // It is no part of a sum.
  expect(list()).toEqual(['Open', 'As it stands 4 pcs'])
})

test('a comparison that is still to come has its room above the plot, and is no part of anything', async () => {
  const now = { key: 'now', label: 'As it stands', compare: 'outline' as const }
  const { all, bars, set, root } = chart({ type: 'bar', series: [{ ...open, values: [3, 5, 4] }, { ...now, values: [] }] })
  const room = () => all('.ui-chart__list li').filter(line => line.hasAttribute('data-waits')).map(line => [line.textContent.trim(), line.getAttribute('aria-hidden')])
  expect(room()).toEqual([['Open', 'true'], ['As it stands', 'true']])
  expect(bars().map(band => band.length)).toEqual([1, 1, 1])
  expect([root.querySelector('table')!.textContent, root.querySelector('input')!.getAttribute('aria-valuetext')].join()).not.toContain('As it stands')
  await set({ series: [{ ...open, values: [3, 5, 4] }, { ...now, values: [3, -2, 4] }] })
  expect([room(), root.querySelector('table')!.textContent.includes('As it stands')]).toEqual([[], true])
})

test('up to four lines carry their name at their end and no value, which would be that of another day; more stand in the list alone', async () => {
  const { all, set } = chart()
  expect(all('.ui-chart__end').map(end => end.textContent!.replace(/\s+/g, ' ').trim())).toEqual(['Paid', 'Open'])
  expect(all('.ui-chart__end')[0]!.style.top).toContain('min(0%')
  await set({ series: Array.from({ length: 5 }, (_, index) => ({ key: `s${index}`, label: `S${index}`, values: [1, 2, index] })) })
  expect(all('.ui-chart__end')).toHaveLength(0)
  expect(all('.ui-chart__list li')).toHaveLength(5)
})

test('five and more names can be pressed: that one is followed and the others step back', async () => {
  const lines = Array.from({ length: 5 }, (_, index) => ({ key: `s${index}`, label: `S${index}`, values: [1, 2, index] }))
  const { all, set } = chart({ series: lines })
  await new Promise(resolve => setTimeout(resolve, 5))
  const names = () => all<HTMLButtonElement>('.ui-chart__list button')
  const back = () => all('.ui-chart-marks__line').map(line => line.hasAttribute('data-back'))
  const pressed = () => names().map(name => name.getAttribute('aria-pressed') === 'true').indexOf(true)
  expect([names().length, pressed(), back()]).toEqual([5, -1, [false, false, false, false, false]])
  names()[2]!.click()
  await nextTick()
  expect([pressed(), back()]).toEqual([2, [true, true, false, true, true]])
  // Near another name the pointer shows that one, and the pressed one comes back.
  names()[0]!.dispatchEvent(new PointerEvent('pointerenter'))
  await nextTick()
  expect([pressed(), back().indexOf(false)]).toEqual([2, 0])
  names()[0]!.dispatchEvent(new PointerEvent('pointerleave'))
  names()[2]!.click()
  await nextTick()
  expect([pressed(), back().includes(true)]).toEqual([-1, false])
  // A series that a filter took away is not followed any more.
  names()[2]!.click()
  await set({ series: [...lines.filter(line => line.key !== 's2'), { ...lines[0]!, key: 's9' }] })
  expect(back().includes(true)).toBe(false)
  await set({ series: lines.slice(0, 4) })
  expect(names()).toHaveLength(0)
})

test('marks: a day by name, in the reading too, and a level that the scale makes room for', async () => {
  const { root, all, plot, list, set } = chart({ type: 'bar', series: [open], marks: [{ at: 'd2', label: 'Today' }, { value: 9, label: 'Limit' }] })
  expect(root.querySelector('.ui-chart__moment')?.textContent).toBe('Today')
  expect(list()).toEqual(['Limit 9 pcs'])
  expect(all('.ui-chart__y span').at(-1)!.textContent).toBe('10 pcs')
  // Without eyes the level is known at every day, too.
  expect(root.querySelector(`#${CSS.escape(plot.getAttribute('aria-describedby')!)}`)!.textContent).toBe('Limit 9 pcs')
  plot.focus()
  key(plot, 'ArrowLeft')
  await nextTick()
  expect(text(plot)).toBe('Day 2: Open 2 pcs, Today')
  await set({ marks: [{ at: 'd9', label: 'Not in the window' }] })
  expect(root.querySelector('.ui-chart__moment')).toBeNull()
})

test('picking: a press, Enter and the table choose a category; without v-model:picked nothing is chosen', async () => {
  const chosen: string[] = []
  const { plot, all, root, set, lead } = chart({ type: 'bar', series: [open], picked: null, 'onUpdate:picked': (each: string) => chosen.push(each) })
  await point(plot, 'pointermove', 10)
  plot.click()
  plot.focus()
  key(plot, 'End')
  expect(key(plot, 'Enter').defaultPrevented).toBe(true)
  root.querySelectorAll<HTMLButtonElement>('tbody button')[1]!.click()
  expect(chosen).toEqual(['d1', 'd3', 'd2'])
  await set({ picked: 'd2' })
  plot.blur()
  await nextTick()
  expect(lead()).toBe('2 pcs Day 2')
  expect(all('.ui-chart-marks__band').map(band => band.hasAttribute('data-quiet'))).toEqual([true, false, true])
  expect(all('.ui-chart-marks__band').map(band => band.hasAttribute('data-mark'))).toEqual([false, true, false])
  expect(root.querySelector('tbody button[aria-pressed="true"]')?.textContent).toBe('Day 2')
  // On its way from the bar to a link beside the figures the pointer crosses others: the figures stay those of the chosen one.
  plot.focus()
  await point(plot, 'pointermove', 10)
  expect(lead()).toBe('1 pcs Day 1')
  await point(plot, 'pointerleave', -10)
  expect(lead()).toBe('2 pcs Day 2')
  plot.blur()
  await set({ picked: undefined })
  expect(root.querySelector('tbody button')).toBeNull()
  key(plot, 'Enter')
  expect(chosen).toHaveLength(3)
})

test('a picked point of a line stays marked while nobody reads, a picked bar has its own colour', async () => {
  const { plot, reading, set, all } = chart({ picked: 'd2' })
  expect([reading(), all('.ui-chart__cursor')[0]!.style.left]).toEqual([true, '50%'])
  plot.focus()
  key(plot, 'Home')
  await nextTick()
  expect(all('.ui-chart__cursor')[0]!.style.left).not.toBe('50%')
  plot.blur()
  await set({ picked: null })
  expect(reading()).toBe(false)
  await set({ picked: 'd2', type: 'bar' })
  expect(reading()).toBe(false)
})

// Chrome keeps the click of a finger on a slider to itself, Safari sends it.
test('picking with a finger: a tap chooses once, with or without a click after it, and one that slides only reads', async () => {
  const chosen: string[] = []
  const { plot, lead } = chart({ type: 'bar', series: [open], picked: 'd3', 'onUpdate:picked': (each: string) => chosen.push(each) })
  const lift = async (from: number, to: number) => { for (const [type, at] of [['pointerdown', from], ['pointermove', to], ['pointerup', to], ['pointerleave', to]] as const) await point(plot, type, at, 'touch') }
  await lift(10, 12)
  expect(chosen).toEqual(['d1'])
  plot.click()
  expect(chosen).toEqual(['d1'])
  await lift(10, 150)
  expect([chosen, lead()]).toEqual([['d1'], '2 pcs Day 2'])
})

test('rest: the total leads until somebody reads', async () => {
  const { plot, lead } = chart({ series: [open], size: 'figure', rest: { value: '3 pcs', label: 'Three days' } })
  expect(lead()).toBe('3 pcs Three days')
  await point(plot, 'pointermove', 10)
  expect(lead()).toBe('1 pcs Day 1')
  await point(plot, 'pointerleave', -10)
  expect(lead()).toBe('3 pcs Three days')
})

test('what stands beside a value has its room while the total leads, so the plot stays where it is under the pointer', async () => {
  const { plot, all } = chart({ series: [open], size: 'figure', rest: { value: '3 pcs', label: 'Three days' }, reading: true })
  const lines = () => all('.ui-chart__lead').map(line => [line.hasAttribute('data-instead'), line.querySelector('a')?.textContent])
  expect(lines()).toEqual([[false, undefined], [true, 'Orders of Day 3']])
  await point(plot, 'pointermove', 10)
  expect(lines()).toEqual([[false, 'Orders of Day 1'], [true, undefined]])
})

test('values: each bar says its own, and the axis and the line above go', () => {
  const { all, root } = chart({ type: 'bar', values: true, series: [{ ...open, values: [1, -2, 5] }] })
  expect(all('.ui-chart-marks__value').map(value => [value.textContent, value.hasAttribute('data-under')])).toEqual([['1 pcs', false], ['-2 pcs', true], ['5 pcs', false]])
  expect(all('.ui-chart__y span')).toHaveLength(0)
  expect(root.querySelector('.ui-chart__reading')).toBeNull()
})

// Twelve results in a narrow chart named 873 and -859 and left out -1,625 and -2,805: each asked for its own width only.
test('values: with tickFormat the bars are short, the table and the ear have the whole number', () => {
  const { all, root } = chart({ type: 'bar', values: true, series: [{ ...open, values: [1.25, 2.5, 5.75] }], tickFormat: (value: number) => String(Math.round(value)) })
  expect(all('.ui-chart-marks__value').map(value => value.textContent!.trim())).toEqual(['1', '3', '6'])
  expect(root.querySelector('input[type="range"]')!.getAttribute('aria-valuetext')).toContain('5.75 pcs')
})

test('values: they fit together or not at all, and then the highest, the lowest below zero and the last still stand', async () => {
  const { all, set } = chart({ type: 'bar', values: true, categories: days(1, 7), series: [{ ...paid, values: [8, -8, 27, 52, -28, -1, 34] }] })
  const texts = () => all('.ui-chart-marks__value')
  expect(new Set(texts().map(({ style }) => style.getPropertyValue('--ui-chart-chars')))).toEqual(new Set(['7']))
  const stay = () => texts().filter((value) => value.hasAttribute('data-key')).map((value) => value.textContent)
  expect(stay()).toEqual(['52 pcs', '-28 pcs', '34 pcs'])
  await set({ series: [{ ...paid, values: [8, 9, 27, 52, 51, 34, null] }] })
  expect(stay()).toEqual(['52 pcs'])
  await set({ series: [{ ...paid, values: [-3, -9, -7, -8, -5, -6, -4] }] })
  expect(stay()).toEqual(['-3 pcs', '-4 pcs'])
})

test('the table holds the same numbers and is named after the chart', async () => {
  const { root, set } = chart({ by: 'Day of June' })
  expect(root.querySelector('summary')?.textContent?.trim()).toBe('Values as a table: Orders per day')
  const rows = () => [...root.querySelectorAll('tr')].map(row => [...row.children].map(cell => cell.textContent))
  expect(rows()).toEqual([['Day of June', 'Paid', 'Open'], ['Day 1', '4 pcs', '1 pcs'], ['Day 2', 'No value', '2 pcs'], ['Day 3', '6 pcs', '0 pcs']])
  await set({ by: undefined })
  expect(rows()[0]![0]).toBe('Category')
})

test('the last value of a comparison has a dot when it stands alone, or it would not be there', () => {
  const { all } = chart({ series: [{ ...paid, values: [4, 5, 6] }, { key: 'before', label: '2025', values: [1, null, 6], compare: 'line' }] })
  expect(all('.ui-chart-marks__dot[data-tone="quiet"]')).toHaveLength(2)
})

test('a click holds what is read while there is a link beside it, and the focus may go to that link', async () => {
  const { root, plot, lead, reading } = chart({ type: 'bar', series: [paid], reading: true })
  await point(plot, 'pointermove', 50)
  await point(plot, 'pointerdown', 50)
  await point(plot, 'pointerup', 50)
  await point(plot, 'pointermove', 250)
  await point(plot, 'pointerleave', 250)
  expect([reading(), lead()]).toEqual([true, '4 pcs Day 1 Orders of Day 1'])
  const link = root.querySelector('a')!
  link.focus()
  await nextTick()
  expect([reading(), root.querySelector('a')!.textContent]).toEqual([true, 'Orders of Day 1'])
  link.blur()
  await nextTick()
  expect([reading(), lead()]).toEqual([false, '6 pcs Day 3 Orders of Day 3'])
})

test('a gap draws no line: lone values and the last value get a dot', () => {
  const { all, list } = chart({ series: [paid] })
  expect(all('polyline')).toHaveLength(0)
  expect(all('.ui-chart-marks__dot').map(dot => dot.style.bottom)).toEqual(['66.6667%', '100%'])
  expect(list()).toEqual([])
})

test('what ends below zero has that tone at its name too', async () => {
  const { all, plot } = chart({ series: [{ ...open, values: [10, 4, -10], tone: 'main', below: 'danger' }, paid] })
  const tones = (selector: string) => all(`${selector} .ui-chart__key`).map(mark => mark.dataset['tone'])
  expect([tones('.ui-chart__ends'), tones('.ui-chart__list')]).toEqual([['2', 'danger'], ['danger', '2']])
  await point(plot, 'pointermove', 10)
  // The name at the line stands where it ends, the one above the plot beside the value that is read.
  expect([tones('.ui-chart__ends'), tones('.ui-chart__list')]).toEqual([['2', 'danger'], ['main', '2']])
})

test('steps hold a value over its whole day, an area reaches down to the line', () => {
  const { all, root } = chart({ type: 'step', series: [{ ...open, values: [1, 2, 0] }, { ...paid, values: [2, 2, 2], draw: 'area' }] })
  expect(all('polyline')[0]!.getAttribute('points')).toBe('0,50 33.333,50 33.333,0 66.667,0 66.667,100 100,100')
  expect(root.querySelector('polygon')?.getAttribute('points')).toBe('16.667,100 16.667,0 50,0 83.333,0 83.333,100')
})

test('a line that goes under zero is drawn in two tones, each on its side', () => {
  const { all } = chart({ series: [{ ...open, values: [10, -10, 10], below: 'danger' }] })
  expect(all('.ui-chart-marks__line').map(slice => [slice.dataset['tone'], slice.style.top, slice.style.height])).toEqual([['main', '0%', '50%'], ['danger', '50%', '50%']])
})

test('new numbers are there at once where nothing can move', async () => {
  const { bars, set } = chart({ type: 'bar', series: [{ ...open, values: [2, 1, 4] }] })
  await set({ series: [{ ...open, values: [4, 1, 2] }] })
  expect(bars().map(([bar]) => bar![1])).toEqual([100, 25, 50])
})

test('the axes take tickFormat, whole and the short labels, the plot its height', () => {
  const { all, root } = chart({
    type: 'bar', whole: true, height: '9rem', tickFormat: (value: number, top: boolean) => `${value}${top ? 'k' : ''}`,
    categories: days(1, 2).map(day => ({ ...day, short: day.key })), series: [{ ...open, values: [1, 2] }],
  })
  expect(all('.ui-chart__y span').map(tick => tick.textContent)).toEqual(['0', '1', '2k'])
  expect(all('.ui-chart__x [data-at~="sm"]').map(label => label.textContent)).toEqual(['d1', 'd2'])
  expect(root.querySelector<HTMLElement>('.ui-chart')!.style.getPropertyValue('--ui-chart-h')).toBe('9rem')
})

test('the last day of a line ends with the plot, also where the names at the lines have no room', async () => {
  const { all, set } = chart({ type: 'line', categories: days(1, 5), series: [{ ...open, values: [1, 2, 3, 2, 1] }] })
  const last = (): (string | null)[] => all('.ui-chart__x span').map(label => label.getAttribute('data-last')).filter(each => each !== null)
  expect(last()).toEqual([''])
  await set({ series: [{ ...open, values: [1, 2, 3, 2, 1] }, { ...paid, values: [0, 1, 1, 0, 2] }] })
  // Chart.css turns this one where the names are hidden.
  expect(last()).toEqual(['named'])
  // A step has a band: its label stands under the middle of it as long as it is no wider.
  await set({ type: 'step' })
  expect(last()).toEqual([])
  await set({ categories: days(1, 28), series: [{ ...open, values: Array(28).fill(1) }] })
  expect(last()).toEqual([''])
})

test('no data: a placeholder while loading, then the empty text; data while loading stays', async () => {
  const { root, set } = chart({ categories: [], series: [], loading: true })
  expect(root.querySelector('.ui-chart__instead.ui-skeleton')).not.toBeNull()
  expect(root.querySelector('.ui-chart')!.getAttribute('aria-busy')).toBe('true')
  expect(root.querySelector('.ui-chart')!.hasAttribute('data-state')).toBe(false)
  await set({ loading: false, categories: days(1, 2), series: [{ ...paid, values: [null, null] }] })
  expect(root.querySelector('input[type="range"]')).toBeNull()
  expect(root.querySelector('.ui-chart__none')?.textContent).toBe('No data to show yet')
  await set({ loading: true, series: [{ ...paid, values: [0, 0] }] })
  expect(root.querySelector('input[type="range"]')).not.toBeNull()
  expect(root.querySelector('.ui-chart')!.getAttribute('data-state')).toBe('refreshing')
})

test('a failed read is not an empty one: it says so and offers another try, the numbers it had stay', async () => {
  let tries = 0
  const { root, set } = chart({ categories: [], series: [], error: 'The figures could not be loaded.', onRetry: () => { tries += 1 } })
  expect(root.querySelector('[role="alert"]')?.textContent).toBe('The figures could not be loaded.')
  // Vue drops an event as old as its listener, and a person is never that fast.
  const retry = async () => { await new Promise(resolve => setTimeout(resolve, 5)); root.querySelector<HTMLButtonElement>('[data-action="retry"]')!.click() }
  await retry()
  await set({ categories: days(1, 3), series: [paid] })
  expect(root.querySelector('input[type="range"]')).not.toBeNull()
  await retry()
  expect(tries).toBe(2)
})

test('Retry is busy while it tries again, and the focus goes on to the plot when it leaves', async () => {
  const { root, set } = chart({ categories: [], series: [], error: 'The figures could not be loaded.' })
  const retry = root.querySelector<HTMLButtonElement>('[data-action="retry"]')!
  retry.focus()
  await set({ loading: true })
  expect([document.activeElement === retry, retry.getAttribute('aria-busy')]).toEqual([true, 'true'])
  await set({ loading: false, error: undefined, categories: days(1, 3), series: [paid] })
  await nextTick()
  expect(document.activeElement?.getAttribute('type')).toBe('range')
})

test('a page that drops the error at once keeps the focus in the chart, not on the page', async () => {
  const { root, set } = chart({ categories: [], series: [], error: 'The figures could not be loaded.' })
  root.querySelector<HTMLButtonElement>('[data-action="retry"]')!.focus()
  await set({ error: undefined, loading: true })
  await nextTick()
  expect(document.activeElement).toBe(root.querySelector('.ui-chart'))
})

test('a gap is the distance between two series at a category, in words, and goes when there is none', async () => {
  const scope: ChartSeries = { key: 'scope', label: 'Planned', values: [8, 8, 8], draw: 'step' }
  const pace: ChartSeries = { key: 'pace', label: 'At this pace', values: [null, 4, 6] }
  const gap = { at: 'd3', from: 'pace', to: 'scope', label: '2 days stay open' }
  const { root, plot, set } = chart({ series: [pace, scope], gap })
  const bracket = () => root.querySelector<HTMLElement>('.ui-chart__gap')
  expect(bracket()?.textContent).toBe('2 days stay open')
  expect([bracket()!.style.bottom, bracket()!.style.height].map(parseFloat)).toEqual([75, 25])
  expect(text(plot)).toBe('Day 3: At this pace 6 pcs, Planned 8 pcs, 2 days stay open')
  key(plot, 'ArrowLeft')
  await nextTick()
  expect(text(plot)).not.toContain('stay open')
  await set({ series: [{ ...pace, values: [null, 4, 8] }, scope] })
  expect(bracket()).toBeNull()
  // A category without one of the values has no distance.
  await set({ series: [pace, scope], gap: { ...gap, at: 'd1' } })
  expect(bracket()).toBeNull()
})
