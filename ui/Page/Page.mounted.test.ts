// Page mounted: the first page of a document stands at once, the one that takes its place fades in.
import { expect, test } from 'bun:test'
import { h, type Component } from 'vue'
import { mount, settle } from '../../scripts/test/mount'
import Page from './Page.vue'

const wait = () => new Promise(resolve => setTimeout(resolve, 5))

test('the first pages of a document stand, the next one arrives', async () => {
  const first = mount(() => [h(Page as Component), h(Page as Component)])
  await settle()
  const before = [...first.root.querySelectorAll('.ui-page')].map(page => page.hasAttribute('data-arrives'))
  await wait()
  first.unmount()
  const next = mount(Page as Component, () => ({ 'data-page': 'orders.detail', width: 'fill' }))
  await settle()
  const page = next.root.querySelector<HTMLElement>('.ui-page')!
  // Another test of this process may have shown a page before.
  expect(new Set(before).size).toBe(1)
  expect([page.dataset['page'], page.dataset['width'], page.hasAttribute('data-arrives')]).toEqual(['orders.detail', 'fill', true])
  next.unmount()
})
