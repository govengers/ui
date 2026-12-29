// Dashboard mounted (D69): every figure is the sum of what its link shows, a bar offers the orders of its
// week, what waits stands in lines with links, and a failed read is told once and never as "nothing there".
import { afterEach, expect, test } from 'bun:test'
import { nextTick, type Component } from 'vue'
import type { OrderStatus } from '../../demo/src/fake/data'
import { Refusal } from '../../demo/src/fake/query'
import { starter } from '../../demo/src/fake/starter'
import { mount, settle, type Mounted } from '../../scripts/test/mount'
import Dashboard from './Dashboard.vue'

let view: Mounted | undefined
afterEach(() => {
  view?.unmount()
  view = undefined
})

const text = (node: Element | null | undefined): string => (node?.textContent ?? '').replace(/\s+/g, ' ').trim()
const all = (selector: string): HTMLElement[] => [...view!.root.querySelectorAll<HTMLElement>(selector)]
const card = (title: string): HTMLElement | undefined => all('section.ui-card').find(each => text(each.querySelector('h2')) === title)
const euro = (value: number): string => new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(value)
const links = (scope: ParentNode): [string, string][] => [...scope.querySelectorAll('a')].map(link => [text(link), decodeURIComponent(link.getAttribute('href')!)])

/** The page on tables that hold exactly these orders, each worth 10 euros and `ago` days old. */
async function open(...orders: { ago?: number; status?: OrderStatus; due?: number }[]): Promise<void> {
  view = mount(Dashboard as Component)
  const { store, context } = view.engine
  for (const order of [...store.tables.orders]) store.remove('orders', order.id)
  const day = (ago: number): string => new Date(context.clock.now() - ago * 86_400_000).toISOString()
  orders.forEach(({ ago = 0, status = 'shipped', due = -5 }, index) => store.insert('orders', {
    id: `o-${index}`, customerId: 'cus-001', number: `N-${index}`, status, lines: [{ article: 'A-1', name: 'Something', quantity: 1, price: 10, vat: 7 }],
    createdAt: day(ago), confirmedAt: status === 'draft' ? null : day(ago), dueAt: status === 'draft' ? null : day(due), paidAt: null, shippedAt: null, cancelledAt: null, reason: '', country: 'DE',
  }))
  await settle(8)
}

test('the figure adds up twelve weeks, whatever a list page holds, and its link asks for the same orders', async () => {
  await open(...Array.from({ length: 150 }, (_, index) => ({ ago: index % 84 })), { ago: 85 }, { ago: 3, status: 'draft' }, { ago: 3, status: 'cancelled' })
  const sales = card('Orders placed')!
  expect(text(sales.querySelector('.ui-figure__value'))).toBe('€1,500')
  const [whole, week] = links(sales.querySelector('.dashboard__sales')!)
  expect(whole![0]).toBe('150 orders')
  expect(whole![1]).toMatch(/^\/orders\?status\.not=draft,cancelled&t=\d{4}-\d\d-\d\d\.\.\d{4}-\d\d-\d\d$/)
  // Days 0 to 6 hold two orders each, the first 66 days a second one.
  expect(week![0]).toStartWith('14 orders of ')
  const values = [...sales.querySelectorAll('tbody tr')].map(row => Number(text(row.querySelector('td')).replace(/\D/g, '')))
  expect(values).toHaveLength(12)
  expect(values.reduce((sum, value) => sum + value, 0)).toBe(1500)
})

test('the first twelve weeks of a shop are held against nothing', async () => {
  await open({ ago: 0 }, { ago: 30 })
  expect(card('Orders placed')!.querySelector('.ui-figure__compared')).toBeNull()
  view!.unmount()
  await open({ ago: 0 }, { ago: 100 })
  expect(text(card('Orders placed')!.querySelector('.ui-figure__compared'))).toBe('The same as in the 12 weeks before')
})

test('a press on a bar offers the orders of its week', async () => {
  await open({ ago: 0 }, { ago: 8 }, { ago: 9 })
  const week = () => links(card('Orders placed')!.querySelector('.ui-chart')!)[0]!
  expect(week()[0]).toStartWith('One order of ')
  const now = week()[1]
  const row = [...card('Orders placed')!.querySelectorAll<HTMLButtonElement>('tbody button')].at(-2)!
  row.click()
  await settle(2)
  expect(week()[0]).toStartWith('2 orders of ')
  expect(week()[1]).not.toBe(now)
  const [from, to] = week()[1].split('&t=')[1]!.split('..') as [string, string]
  expect((Date.parse(to) - Date.parse(from)) / 86_400_000).toBe(6)
})

test('what waits has a line with its number and leads to exactly these; what is 0 has none', async () => {
  await open({ status: 'open', due: 3 }, { status: 'open' }, { status: 'open' }, { status: 'draft' })
  view!.engine.store.tables.customers.forEach(({ id }) => view!.engine.store.update('customers', id, { status: id === 'cus-002' ? 'onHold' : 'active' }))
  await settle(8)
  expect(links(card('Waiting for you')!)).toEqual([
    [`3 orders wait for payment One past its due date, ${euro(10)}`, '/orders?tab=open'],
    ['1 draft to confirm', '/orders?tab=draft'],
    ['1 customer is on hold', '/customers?tab=onHold'],
  ])
  view!.engine.store.update('customers', 'cus-002', { status: 'active' })
  for (const order of [...view!.engine.store.tables.orders]) view!.engine.store.update('orders', order.id, { status: 'shipped' })
  await settle(8)
  expect(text(card('Waiting for you'))).toContain('Nothing waits for you')
})

test('before the first order there is one sentence with a way on, and not four empty cards', async () => {
  await open()
  expect(all('section.ui-card')).toHaveLength(0)
  expect(text(view!.root.querySelector('.ui-empty-state'))).toContain('No orders yet')
  view!.engine.store.insert('orders', { id: 'o-1', customerId: 'cus-001', number: 'N-1', status: 'draft', lines: [], createdAt: view!.engine.context.now(), confirmedAt: null, dueAt: null, paidAt: null, shippedAt: null, cancelledAt: null, reason: '', country: 'DE' })
  await settle(8)
  expect(card('Newest orders')).toBeDefined()
})

test('when nothing comes, the page says so once, never as "nothing there", and Retry brings everything back', async () => {
  view = mount(Dashboard as Component)
  view.engine.show('error')
  await settle(8)
  expect([all('.ui-banner').length, all('section.ui-card').length, text(view.root).match(/could not be loaded/g)?.length]).toEqual([0, 0, 1])
  expect(text(view.root)).not.toMatch(/No orders|Nothing waits/)
  view.engine.show('normal')
  await settle(2)
  const again = all('button').filter(button => text(button) === 'Retry')
  expect(again).toHaveLength(1)
  again[0]!.focus()
  again[0]!.click()
  await nextTick()
  expect([again[0]!.isConnected, again[0]!.getAttribute('aria-busy')]).toEqual([true, 'true'])
  await settle(8)
  expect(text(card('Orders placed')!.querySelector('.ui-figure__value'))).toStartWith('€')
  expect(view.root.querySelector('.ui-chart input[type="range"]')).not.toBeNull()
  expect(view.root.contains(document.activeElement)).toBe(true)
})

test('one part that failed is told in a Banner and in its card, and the others stand', async () => {
  const { sales } = starter.handlers.reads
  starter.handlers.reads['sales'] = () => { throw new Refusal('internal') }
  try {
    view = mount(Dashboard as Component)
    await settle(8)
  } finally { starter.handlers.reads['sales'] = sales! }
  expect(all('.ui-banner')).toHaveLength(1)
  expect(text(card('Orders placed'))).toContain('This could not be loaded')
  expect(view.root.querySelector('.ui-chart')).toBeNull()
  expect(card('Newest orders')!.querySelectorAll('tbody tr')).toHaveLength(6)
  view.root.querySelector<HTMLButtonElement>('.ui-banner button')!.click()
  await settle(8)
  expect(view.root.querySelector('.ui-banner')).toBeNull()
  expect(text(card('Orders placed')!.querySelector('.ui-figure__value'))).toStartWith('€')
})
