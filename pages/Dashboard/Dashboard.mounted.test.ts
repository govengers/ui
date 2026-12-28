// Dashboard mounted (D69): the revenue comes from the aggregated read, so more orders than a list
// page holds still count, and a failed read says so in its tile and shows no chart under the one Banner (D117).
import { afterEach, expect, test } from 'bun:test'
import { nextTick, type Component } from 'vue'
import { mount, settle, type Mounted } from '../../scripts/test/mount'
import { Refusal } from '../../demo/src/fake/query'
import Dashboard from './Dashboard.vue'

let view: Mounted | undefined
afterEach(() => {
  view?.unmount()
  view = undefined
})

const revenue = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('.ui-status-tile')].find(tile => tile.textContent?.includes('Revenue'))!

test('the revenue counts every order, with its course in the tile and one chart on the page', async () => {
  view = mount(Dashboard as Component)
  await nextTick()
  const { orders } = view.engine.store.tables
  // By the engine's clock: another test in this process may have put the page on the day of its own world.
  const today = view.engine.context.now()
  orders.splice(0)
  for (let index = 0; index < 150; index++) {
    view.engine.store.insert('orders', {
      id: `o-${index}`, customerId: 'cus-001', number: `N-${index}`, status: 'paid', lines: [{ article: 'A-1', name: 'Something', quantity: 1, price: 10, vat: 7 }],
      createdAt: today, dueAt: null, paidAt: null, shippedAt: null, cancelledAt: null, reason: '',
    })
  }
  await settle(8)
  expect(revenue(view.root).querySelector('.ui-figure__value')?.textContent).toBe('€1,500.00')
  expect(revenue(view.root).querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('Revenue per day over the last 30 days, €1,500.00 today')
  const plots = view.root.querySelectorAll('[role="slider"]')
  expect(plots).toHaveLength(1)
  expect(plots[0]!.getAttribute('aria-label')).toBe('Orders per day, last 30 days')
  expect(plots[0]!.getAttribute('aria-valuemax')).toBe('30')
  expect(plots[0]!.getAttribute('aria-valuetext')).toEndWith(': Orders 150')
})

test('a failed read of the days says so in the tile, shows no chart, and Retry brings both back', async () => {
  view = mount(Dashboard as Component)
  const { orders } = view.engine.store.tables
  // Only the aggregated read walks the table itself; the lists filter it.
  Object.defineProperty(orders, Symbol.iterator, { configurable: true, value: () => { throw new Refusal('internal') } })
  await settle(8)
  expect(revenue(view.root).querySelector('.ui-figure__missing')?.textContent).toBe('This could not be loaded')
  expect(revenue(view.root).querySelector('[role="img"]')).toBeNull()
  expect(view.root.querySelector('.ui-chart')).toBeNull()
  Reflect.deleteProperty(orders, Symbol.iterator)
  const banner = view.root.querySelector<HTMLElement>('.ui-banner')!
  expect(banner.textContent).toContain('Some figures could not be loaded.')
  banner.querySelector('button')!.click()
  await settle(8)
  expect(view.root.querySelector('.ui-chart [role="slider"]')).not.toBeNull()
  expect(revenue(view.root).querySelector('.ui-figure__value')?.textContent).toStartWith('€')
})

test('what failed is never told as "nothing there"', async () => {
  view = mount(Dashboard as Component)
  view.engine.show('error')
  await settle(8)
  const cards = [...view.root.querySelectorAll<HTMLElement>('section.ui-card')]
  expect(cards).toHaveLength(3)
  for (const card of cards) expect(card.textContent).toContain('This could not be loaded')
  expect(view.root.textContent).not.toMatch(/No orders yet|No jobs running/)
  expect([...view.root.querySelectorAll('button')].filter(button => button.textContent?.trim() === 'Retry')).toHaveLength(1)
})
