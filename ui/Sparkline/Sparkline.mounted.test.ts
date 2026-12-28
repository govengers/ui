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

test('bars stand on 0 and hang from it below, and only the latest has the colour', () => {
  draw([4, 0, -4, 2], { type: 'bar' })
  const bars = [...view!.root.querySelectorAll<SVGElement>('rect')]
  expect(bars.map(bar => [bar.getAttribute('y'), bar.getAttribute('height'), bar.dataset['tone']])).toEqual([['0', '50', 'quiet'], ['50', '50', 'quiet'], ['25', '25', 'mark']])
  expect(view!.root.querySelectorAll('.ui-sparkline__dot')).toHaveLength(0)
})

test('a bar is as high as its share, a small one has a line at its end, and none that misses a target is drawn past it', () => {
  const bars = () => [...view!.root.querySelectorAll<SVGElement>('rect')].map(bar => [Number(bar.getAttribute('height')), bar.nextElementSibling?.classList.contains('ui-sparkline__small') ?? false])
  draw([1, 5, 100], { type: 'bar' })
  expect(bars()).toEqual([[1, true], [5, true], [100, false]])
  draw([1, 3, 5, 100], { type: 'bar', level: 3 })
  expect(bars()).toEqual([[1, false], [3, false], [5, true], [100, false]])
})

test('a range never cuts the foot off a bar', () => {
  draw([100, 200], { type: 'bar', range: [100, 200] })
  expect([...view!.root.querySelectorAll('rect')].map(bar => bar.getAttribute('height'))).toEqual(['50', '100'])
})

test('a day with nothing is a line on the ground, a missing day is not there, also when it is the latest', () => {
  draw([4, 0, null, 0], { type: 'bar' })
  const none = () => [...view!.root.querySelectorAll<SVGElement>('.ui-sparkline__none')].map(line => [line.getAttribute('y1'), line.dataset['tone']])
  expect(none()).toEqual([['100', 'quiet'], ['100', 'mark']])
  expect(view!.root.querySelectorAll('rect')).toHaveLength(1)
  draw([0, 0], { type: 'bar' })
  expect(none()).toHaveLength(2)
})

test('while loading it keeps its place and says nothing; a course that is there stays and keeps its name', () => {
  const { root } = draw([], { loading: true })
  expect(root!.querySelector('.ui-skeleton')).not.toBeNull()
  expect([root!.hasAttribute('role'), root!.hasAttribute('aria-label'), root!.getAttribute('aria-busy')]).toEqual([false, false, 'true'])
  const again = draw([10, 20, 15], { loading: true })
  expect(again.lines).toHaveLength(1)
  expect([again.root!.getAttribute('role'), again.root!.getAttribute('aria-busy'), again.root!.querySelector('.ui-skeleton')]).toEqual(['img', 'true', null])
})

test('bars reach from edge to edge, the text beside them stands on the same one', () => {
  draw([4, 1, 2], { type: 'bar' })
  const bars = [...view!.root.querySelectorAll<SVGElement>('rect')].map(bar => [Number(bar.getAttribute('x')), Number(bar.getAttribute('width'))] as const)
  expect(bars[0]![0]).toBe(0)
  expect(bars.at(-1)![0] + bars.at(-1)![1]).toBeCloseTo(100)
  // The only day there is stands at the end, where the latest always is.
  draw([4], { type: 'bar' })
  expect(Number(view!.root.querySelector('rect')!.getAttribute('x'))).toBeCloseTo(28)
})

test('the time it covers stands under its ends, also while it waits', () => {
  const ends = () => [...view!.root.querySelectorAll('.ui-sparkline__ends > span')].map(end => end.textContent)
  draw([1, 2], { ends: ['1 Dec', 'today'] })
  expect(ends()).toEqual(['1 Dec', 'today'])
  draw([], { ends: ['1 Dec', 'today'], loading: true })
  expect(ends()).toEqual(['1 Dec', 'today'])
  draw([1, 2])
  expect(ends()).toEqual([])
})
