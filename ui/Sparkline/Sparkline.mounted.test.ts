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
  expect(draw([3])).toMatchObject({ lines: [], dots: [['100%', '50%']] })
  expect(draw([]).root).toBeNull()
  expect(draw([null, null]).root).toBeNull()
})

test('zero puts the ground at 0 and draws it; values on both sides of it draw it by themselves', () => {
  const grounds = () => [...view!.root.querySelectorAll('.ui-sparkline__zero')].map(line => line.getAttribute('y1'))
  expect(draw([10, 20], { zero: true }).lines).toEqual(['0,50 100,8'])
  expect(grounds()).toEqual(['92'])
  draw([10, 20])
  expect(grounds()).toEqual([])
  draw([10, -10])
  expect(grounds()).toEqual(['50'])
})

test('one range for a column: the same value stands at the same height in each', () => {
  expect(draw([10, 20], { range: [0, 40] }).lines).toEqual(['0,71 100,50'])
  expect(draw([20, 40], { range: [0, 40] }).lines).toEqual(['0,50 100,8'])
})

test('bars stand on 0, hang from it below, skip 0, and only the latest has the colour', () => {
  draw([4, 0, -4, 2], { type: 'bar' })
  const bars = [...view!.root.querySelectorAll<SVGElement>('rect')]
  expect(bars.map(bar => [bar.getAttribute('y'), bar.getAttribute('height'), bar.dataset['tone']])).toEqual([['0', '50', 'quiet'], ['50', '50', 'quiet'], ['25', '25', 'main']])
  expect(view!.root.querySelectorAll('.ui-sparkline__dot')).toHaveLength(0)
})

test('while loading it keeps its place and says nothing', () => {
  const { root } = draw([], { loading: true })
  expect(root!.classList.contains('ui-skeleton')).toBe(true)
  expect(root!.hasAttribute('role')).toBe(false)
})
