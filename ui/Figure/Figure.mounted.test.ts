// Figure mounted: by how much the person changed it shows for a moment and is said once. That a push
// stays quiet is tested with ui/changed.ts: here a call another test left open would count as an act.
import { expect, jest, test } from 'bun:test'
import { nextTick, reactive, type Component } from 'vue'
import { mount } from '../../scripts/test/mount'
import { own } from '../changed'
import Figure from './Figure.vue'

function show(given: Record<string, unknown>) {
  const props = reactive<Record<string, unknown>>({ label: 'Ledger', ...given })
  const { root } = mount(Figure as Component, () => ({ ...props }))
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

test('compared in words, judged only when told which way is good', () => {
  const before = { value: 200, label: 'in October' }
  expect([show({ value: 250, compare: before }).text('compared'), show({ value: 250, compare: before }).judged()]).toEqual(['50 more than in October', undefined])
  expect([show({ value: 150, compare: before, relative: true, better: 'less' }).text('compared'), show({ value: 150, compare: before, better: 'less' }).judged()]).toEqual(['25% less than in October', 'good'])
  expect(show({ value: 250, compare: before, better: 'less' }).judged()).toBe('bad')
  expect([show({ value: 200, compare: before, better: 'more' }).text('compared'), show({ value: 200, compare: before, better: 'more' }).judged()]).toEqual(['The same as in October', undefined])
  expect(show({ value: 5, compare: { value: 0, label: 'in October' }, relative: true }).text('compared')).toBe('5 more than in October')
})

test('no value is said, never a zero', () => {
  expect(show({ value: null }).text('missing')).toBe('Not known yet')
  expect(show({ value: null, missing: 'Only the management sees this' }).text('missing')).toBe('Only the management sees this')
  const waiting = show({ value: 12, loading: true })
  expect([waiting.text('value'), waiting.root.querySelector('[aria-busy="true"]') !== null]).toEqual([undefined, true])
  expect(show({ value: 0 }).text('value')).toBe('0')
})
