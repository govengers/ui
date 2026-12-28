// Figure mounted: by how much the person changed it shows for a moment and is said once.
import { expect, jest, test } from 'bun:test'
import { h, nextTick, reactive, type Component } from 'vue'
import { mount } from '../../scripts/test/mount'
import { disown, own } from '../changed'
import Figure from './Figure.vue'

function show(given: Record<string, unknown>, slots: Record<string, () => unknown> = {}) {
  const props = reactive<Record<string, unknown>>({ label: 'Ledger', ...given })
  const { root } = mount(Figure as Component, () => ({ ...props }), slots)
  const text = (part: string) => root.querySelector(`.ui-figure__${part}`)?.textContent?.replace(/\s+/g, ' ').trim()
  return { props, root, text, said: () => root.querySelector('[role="status"]')?.textContent, judged: () => root.querySelector<HTMLElement>('.ui-figure__compared')?.dataset['judged'] }
}

test('the own change: the number at once, the difference for a moment, said once', async () => {
  jest.useFakeTimers()
  try {
    const { props, text, said } = show({ value: 100, note: 'In all' })
    own(() => { props['value'] = 340.5 })
    await nextTick()
    await nextTick()
    expect([text('value'), text('change'), said()]).toEqual(['340.5', '+240.5', 'Ledger: 340.5 (+240.5)'])
    jest.advanceTimersByTime(1600)
    await nextTick()
    await nextTick()
    expect([text('change'), said()]).toEqual([undefined, 'Ledger: 340.5 (+240.5)'])
    own(() => { props['value'] = 40.5 })
    await nextTick()
    await nextTick()
    expect(text('change')).toBe('-300')
    // Somebody else changes it later: what was said is about a number that is gone.
    jest.advanceTimersByTime(1600)
    // Of a test that ran before in this process a call may still be open: with it nothing is somebody else's.
    disown()
    props['value'] = 12
    await nextTick()
    await nextTick()
    expect([text('value'), said()]).toEqual(['12', ''])
    props['value'] = 40.5
    await nextTick()
    await nextTick()
    expect([text('value'), said()]).toEqual(['40.5', ''])
    // The same number under another name is not what was said either.
    own(() => { props['value'] = 50 })
    await nextTick()
    await nextTick()
    expect(said()).toBe('Ledger: 50 (+9.5)')
    props['label'] = 'On the account'
    await nextTick()
    await nextTick()
    expect(said()).toBe('')
  } finally { jest.useRealTimers() }
})

test('a first answer and `still` show no difference', async () => {
  for (const [given, change] of [[{ value: null }, (props: Record<string, unknown>) => own(() => { props['value'] = 340 })], [{ value: 100, still: true }, (props: Record<string, unknown>) => own(() => { props['value'] = 340 })]] as const) {
    const { props, text, said } = show(given)
    change(props)
    await nextTick()
    await nextTick()
    expect([text('value'), text('change'), said() ?? '']).toEqual(['340', undefined, ''])
  }
})

test('what a number is compared with comes with the number, and only the person\'s own change is swapped in', async () => {
  const { props, root } = show({ value: null, loading: true })
  Object.assign(props, { value: 120, loading: false, compare: { value: 100, label: 'in October' } })
  await nextTick()
  await nextTick()
  const line = root.querySelector('.ui-figure__compared')!
  expect(line.textContent).toContain('in October')
  expect(line.className).not.toContain('ui-swap')
})

test('compared in words, judged only when told which way is good', () => {
  const before = { value: 200, label: 'in October' }
  expect([show({ value: 250, compare: before }).text('compared'), show({ value: 250, compare: before }).judged()]).toEqual(['50 more than in October', undefined])
  expect([show({ value: 150, compare: before, relative: true, better: 'less' }).text('compared'), show({ value: 150, compare: before, better: 'less' }).judged()]).toEqual(['25% less than in October', 'good'])
  expect(show({ value: 250, compare: before, better: 'less' }).judged()).toBe('bad')
  expect([show({ value: 200, compare: before, better: 'more' }).text('compared'), show({ value: 200, compare: before, better: 'more' }).judged()]).toEqual(['The same as in October', undefined])
  expect(show({ value: 5, compare: { value: 0, label: 'in October' }, relative: true }).text('compared')).toBe('5 more than in October')
})

test('things are fewer, an amount is less', () => {
  const compare = { value: 5, label: 'in October' }
  const said = (given: Record<string, unknown>) => show({ value: 3, compare, ...given }).text('compared')
  expect([said({}), said({ unit: 'kg' }), said({ format: (value: number) => `€${value}` }), said({ value: 2.5 }), said({ relative: true })])
    .toEqual(['2 fewer than in October', '2 less than in October', '€2 less than in October', '2.5 less than in October', '40% less than in October'])
})

test('the note keeps its room while the difference stands in its place', async () => {
  const { props, root, text } = show({ value: 100, note: 'Wages and rent leave on 4 January.' })
  own(() => { props['value'] = 90 })
  await nextTick()
  await nextTick()
  expect([text('change'), text('rest'), 'away' in root.querySelector<HTMLElement>('.ui-figure__rest')!.dataset]).toEqual(['-10', 'Wages and rent leave on 4 January.', true])
})

test('a note can lead on: what stands in the slot has the place and the manners of the note', async () => {
  const { props, root, text } = show({ value: 100, still: true, noteTone: 'danger' }, { note: () => h('a', { href: '#late' }, '2 orders, the oldest 7 days late') })
  expect(root.querySelector('.ui-figure__rest a')?.textContent).toBe('2 orders, the oldest 7 days late')
  expect(root.querySelector<HTMLElement>('.ui-figure__rest')!.dataset['tone']).toBe('danger')
  Object.assign(props, { compare: { value: 90, label: 'in October' } })
  await nextTick()
  await nextTick()
  expect([root.querySelector('.ui-figure__rest a'), text('compared')]).toEqual([null, '10 more than in October'])
})

test('a little more is not "0% more", and what is written as nothing is no difference', () => {
  const euro = (value: number) => value.toFixed(2)
  expect(show({ value: 100.01, compare: { value: 100, label: 'in October' }, relative: true }).text('compared')).toBe('<0.1% more than in October')
  const same = show({ value: 0.1 + 0.2, compare: { value: 0.3, label: 'in October' }, format: euro, better: 'more' })
  expect([same.text('compared'), same.judged()]).toEqual(['The same as in October', undefined])
})

test('a number that is none is not known, and nothing is compared with one', () => {
  expect(show({ value: Number.NaN, compare: { value: 100, label: 'in October' } }).text('missing')).toBe('Not known yet')
  const { text } = show({ value: 5, compare: { value: Number.NaN, label: 'in October' }, note: 'Since 1 December' })
  expect([text('value'), text('compared'), text('rest')]).toEqual(['5', undefined, 'Since 1 December'])
})

test('no value is said, never a zero', () => {
  expect(show({ value: null }).text('missing')).toBe('Not known yet')
  expect(show({ value: null, missing: 'Only the management sees this' }).text('missing')).toBe('Only the management sees this')
  const waiting = show({ value: 12, loading: true })
  expect([waiting.text('value'), waiting.root.querySelector('[aria-busy="true"]') !== null]).toEqual([undefined, true])
  expect(show({ value: 0 }).text('value')).toBe('0')
})
