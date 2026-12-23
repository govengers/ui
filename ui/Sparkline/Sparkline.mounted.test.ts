// Sparkline mounted (D69): what it draws for gaps, equal values, one value and none.
import { afterEach, expect, test } from 'bun:test'
import type { Component } from 'vue'
import { mount, type Mounted } from '../../scripts/test/mount'
import Sparkline from './Sparkline.vue'

let view: Mounted | undefined
afterEach(() => {
  view?.unmount()
  view = undefined
})

function draw(values: (number | null)[], more: Record<string, unknown> = {}) {
  view?.unmount()
  view = mount(Sparkline as Component, () => ({ values, label: 'Orders per day over a week, 5 today', ...more }))
  const root = view.root.querySelector<HTMLElement>('.ui-sparkline')
  return {
    root,
    lines: [...view.root.querySelectorAll('polyline')].map(line => line.getAttribute('points')),
    dots: [...view.root.querySelectorAll<HTMLElement>('.ui-sparkline__dot')].map(dot => [dot.style.left, dot.style.top]),
  }
}

test('one named image with a dot on the last value, nothing to focus', () => {
  const { root, lines, dots } = draw([10, 20, 15])
  expect(root!.getAttribute('role')).toBe('img')
  expect(root!.getAttribute('aria-label')).toBe('Orders per day over a week, 5 today')
  expect(root!.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
  expect(root!.querySelector('[tabindex], [aria-label]')).toBeNull()
  expect(lines).toEqual(['0,92 50,8 100,50'])
  expect(dots).toEqual([['100%', '50%']])
})

test('a gap breaks the line, a lone value and the last known one get a dot', () => {
  const { lines, dots } = draw([10, 20, null, 15, null])
  expect(lines).toEqual(['0,92 25,8'])
  expect(dots).toEqual([['75%', '50%']])
  const lone = draw([10, null, 20, 10])
  expect(lone.dots).toEqual([['0%', '92%'], ['100%', '92%']])
  expect([...lone.root!.querySelectorAll('.ui-sparkline__dot')].map(dot => dot.hasAttribute('data-last'))).toEqual([false, true])
})

test('equal values draw through the middle, one value only the dot, none nothing', () => {
  expect(draw([3, 3]).lines).toEqual(['0,50 100,50'])
  expect(draw([3])).toMatchObject({ lines: [], dots: [['50%', '50%']] })
  expect(draw([]).root).toBeNull()
  expect(draw([null, null]).root).toBeNull()
})

test('zero puts the ground at 0', () => {
  expect(draw([10, 20], { zero: true }).lines).toEqual(['0,50 100,8'])
})
