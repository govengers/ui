// ProgressRing mounted: the percentage is never a lie, the words are there once, and an arc that
// changes was there before.
import { expect, test } from 'bun:test'
import { nextTick, ref, type Component } from 'vue'
import { mount } from '../../scripts/test/mount'
import ProgressRing from './ProgressRing.vue'

const text = (node: Element | null | undefined) => node?.textContent?.replace(/\s+/g, ' ').trim()
const show = (props: Record<string, unknown>) => mount(ProgressRing as Component, () => ({ label: 'Tasks done', ...props })).root
const percent = (value: number | null) => text(show({ value }).querySelector('.ui-ring__percent'))
const arc = (root: HTMLElement) => root.querySelector<SVGElement>('.ui-ring__arc')?.style.strokeDasharray

test('something is never 0%, and not everything never 100%', () => {
  expect([0, 0.004, 0.0051, 0.72, 0.996, 1].map(percent)).toEqual(['0%', '<1%', '1%', '72%', '>99%', '100%'])
  // A little more than planned is not just as planned.
  expect([1.004, 1.0051].map(percent)).toEqual(['>100%', '101%'])
})

test('at 1rem what is missing is a gap one sees, and what is there more than a dot', () => {
  expect([18 / 19, 0.01, 0.5].map(value => arc(show({ value, size: 'sm' })))).toEqual(['92 200', '5 200', '50 200'])
})

test('more than everything is said, and the ring is full', () => {
  const root = show({ value: 1.24 })
  expect(text(root.querySelector('.ui-ring__percent'))).toBe('124%')
  expect(arc(root)).toBe('101 200')
})

test('not known, and nothing of nothing, are said and no zero', () => {
  for (const value of [null, 0 / 0, -0.1]) {
    const root = show({ value })
    expect(text(root)).toBe('Tasks doneNot known yet')
    expect(root.querySelector('.ui-ring__arc')).toBeNull()
  }
  expect(text(show({ value: null, missing: 'Only the management sees this' }).querySelector('.ui-ring__detail'))).toBe('Only the management sees this')
})

test('the amounts stand beside it; without room for its words it is an image that says them', () => {
  const root = show({ value: 0.75, detail: '9 of 12' })
  expect(text(root)).toBe('75%Tasks done9 of 12')
  expect(root.querySelector('[role="img"]')).toBeNull()
  const small = show({ value: 0.75, detail: '9 of 12', size: 'sm' })
  expect(text(small)).toBe('9 of 12')
  expect(small.querySelector('[role="img"]')!.getAttribute('aria-label')).toBe('Tasks done: 75%, 9 of 12')
  expect(text(show({ value: 0.75, size: 'sm' }))).toBe('75%')
  expect(show({ value: null, show: 'ring' }).querySelector('[role="img"]')!.getAttribute('aria-label')).toBe('Tasks done: Not known yet')
})

test('the arc is there at 0, so that it can grow from there', async () => {
  const value = ref(0)
  const { root } = mount(ProgressRing as Component, () => ({ label: 'Tasks done', value: value.value }))
  const before = root.querySelector('.ui-ring__arc')
  expect(before).not.toBeNull()
  value.value = 0.5
  await nextTick()
  expect(root.querySelector('.ui-ring__arc')).toBe(before)
  expect(arc(root)).toBe('50 200')
})

test('while loading it keeps its place and has no number; a share that is there stays while it is read again', () => {
  const root = show({ value: null, loading: true })
  expect(root.querySelector('[aria-busy="true"]')).not.toBeNull()
  expect([root.querySelector('.ui-ring__percent'), text(root.querySelector('.ui-ring__detail'))]).toEqual([null, undefined])
  const again = show({ value: 0.5, detail: '6 of 12', loading: true })
  expect(again.querySelector('[aria-busy="true"]')).not.toBeNull()
  expect([again.querySelector('.ui-skeleton'), text(again)]).toEqual([null, '50%Tasks done6 of 12'])
})
