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

test('what of a picture has to be seen is said by the page', () => {
  expect(show({ image: '/hall.webp', imageAt: '50% 75%' }).querySelector('img')!.style.objectPosition).toBe('50% 75%')
})

test('the name leads and the sentence is text under it; alone the sentence leads', () => {
  const both = show({ name: 'Kranich', line: 'Orders and roasts' })
  expect(both.querySelector('.ui-display')!.textContent).toBe('Kranich')
  expect(both.querySelectorAll('.ui-display')).toHaveLength(1)
  expect(show({ line: 'Closed until 2 January' }).querySelector('.ui-display')!.textContent).toBe('Closed until 2 January')
  expect(show({ line: 'Orders and roasts' }, { logo: () => h('i', 'logo') }).querySelector('.ui-brand-panel__line')!.classList.contains('ui-display')).toBe(false)
})

test('the name of a company with its legal form is a size smaller, a logo never', () => {
  const size = (props: object, slots = {}) => show(props as Record<string, unknown>, slots).querySelector('.ui-brand-panel__name')!.hasAttribute('data-long')
  expect(size({ name: 'Kranich Rösterei' })).toBe(false)
  expect(size({ name: 'Kranich Kaffeerösterei und Feinkosthandel' })).toBe(true)
  expect(size({ name: 'Kranich Kaffeerösterei und Feinkosthandel' }, { logo: () => h('i', 'logo') })).toBe(false)
})

test('a logo stands for the name, and a plain one is only the ground for its slot', () => {
  expect(show({ name: 'Kranich' }, { logo: () => h('i', 'logo') }).textContent).toBe('logo')
  const plain = show({ plain: true, image: '/hall.webp' }, { default: () => h('i', 'chart') })
  expect(plain.children).toHaveLength(1)
  expect(plain.textContent).toBe('chart')
})

test('a plank that leaves the tile comes in again on the other side in the same tone: no seam', async () => {
  const css = await Bun.file(`${import.meta.dir}/../presets/paper.css`).text()
  const tile = /--ui-brand-pattern: ([^;]+);/.exec(css)![1]!
  const [width, height] = ['width', 'height'].map(side => Number(new RegExp(`${side}='(\\d+)'`).exec(tile)![1]!)) as [number, number]
  const numbers = (text: string): number[] => (text.match(/-?(\d+\.?\d*|\.\d+)/g) ?? []).map(Number)
  const seams: string[] = []
  let planks = 0
  for (const [, tone, path] of tile.matchAll(/fill-opacity='([\d.]+)' d='([^']+)'/g)) {
    const boxes = [...path!.matchAll(/M([^l]+)l([^z]+)z/g)].map(([, from, steps]) => {
      const [x, y] = numbers(from!) as [number, number]
      const [ax, ay, bx, by] = numbers(steps!) as [number, number, number, number]
      return { x, y, left: Math.min(x, x + ax, x + bx, x + ax + bx), right: Math.max(x, x + ax, x + bx, x + ax + bx), top: Math.min(y, y + ay, y + by, y + ay + by), foot: Math.max(y, y + ay, y + by, y + ay + by), run: ax > 0 }
    })
    planks += boxes.length
    const has = (plank: (typeof boxes)[number], dx: number, dy: number) => boxes.some(other => other.run === plank.run && Math.abs(other.x - plank.x - dx) < 0.2 && Math.abs(other.y - plank.y - dy) < 0.2)
    for (const plank of boxes) {
      if (plank.left < -1 && !has(plank, width, 0)) seams.push(`${tone}: ${plank.x},${plank.y} at the left`)
      if (plank.right > width + 1 && !has(plank, -width, 0)) seams.push(`${tone}: ${plank.x},${plank.y} at the right`)
      if (plank.top < -1 && !has(plank, 0, height)) seams.push(`${tone}: ${plank.x},${plank.y} at the top`)
      if (plank.foot > height + 1 && !has(plank, 0, -height)) seams.push(`${tone}: ${plank.x},${plank.y} at the foot`)
    }
  }
  expect(planks).toBeGreaterThan(32)
  expect(seams).toEqual([])
})
