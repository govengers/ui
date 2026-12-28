// BrandPanel mounted: the words have a ground of their own, and the picture says nothing.
import { expect, test } from 'bun:test'
import { h, type Component } from 'vue'
import { mount } from '../../scripts/test/mount'
import BrandPanel from './BrandPanel.vue'

const show = (props: Record<string, unknown> = {}, slots = {}) => mount(BrandPanel as Component, () => props, slots).root.querySelector('.ui-brand-panel')!

test('the drawing stands beside the words, never behind them, and is not read', () => {
  const root = show({ name: 'Kranich', line: 'Every order, from quote to delivery.', note: 'Extension 12' })
  const [art, words] = [...root.children]
  expect(root.children).toHaveLength(2)
  expect(art!.getAttribute('aria-hidden')).toBe('true')
  expect(words!.contains(art!)).toBe(false)
  expect([...words!.children].map(part => part.textContent)).toEqual(['Kranich', 'Every order, from quote to delivery.', 'Extension 12'])
})

test('a picture takes the place of the drawing and has no name', () => {
  const root = show({ image: '/hall.webp' })
  expect(root.querySelector('img')!.getAttribute('alt')).toBe('')
  expect(root.querySelector('.ui-brand-panel__drawing')).toBeNull()
})

test('a logo stands for the name, and a plain one is only the ground for its slot', () => {
  expect(show({ name: 'Kranich' }, { logo: () => h('i', 'logo') }).textContent).toBe('logo')
  const plain = show({ plain: true, image: '/hall.webp' }, { default: () => h('i', 'chart') })
  expect(plain.children).toHaveLength(1)
  expect(plain.textContent).toBe('chart')
})

test('what leaves a tile of straight strokes comes in again on the other side: no seam', async () => {
  const css = await Bun.file(`${import.meta.dir}/../presets/paper.css`).text()
  const tile = /--ui-brand-pattern: ([^;]+);/.exec(css)![1]!
  const [width, height] = ['width', 'height'].map(side => Number(new RegExp(`${side}='(\\d+)'`).exec(tile)![1]!)) as [number, number]
  const strokes = [...tile.matchAll(/M(-?\d+) (-?\d+)L(-?\d+) (-?\d+)/g)].map(match => match.slice(1).map(Number) as [number, number, number, number])
  expect(strokes.length).toBeGreaterThan(4)
  const has = (x1: number, y1: number, x2: number, y2: number) => strokes.some(stroke => stroke.join() === [x1, y1, x2, y2].join())
  const cut = strokes.flatMap(([x1, y1, x2, y2]) => [
    ...(Math.min(y1, y2) < 0 && !has(x1, y1 + height, x2, y2 + height) ? [`${x1},${y1} at the top`] : []),
    ...(Math.max(y1, y2) > height && !has(x1, y1 - height, x2, y2 - height) ? [`${x1},${y1} at the foot`] : []),
    ...(Math.min(x1, x2) < 0 || Math.max(x1, x2) > width ? [`${x1},${y1} at a side`] : []),
  ])
  expect(cut).toEqual([])
})
