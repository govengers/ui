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
