// FigureDashboard mounted: the figures add up and lead to the orders they are made of, the month that
// runs is told and not drawn, each block tells its own failure and comes back with its own Retry, and
// a workspace with one order or none says so instead of showing noughts.
import { expect, test } from 'bun:test'
import { nextTick, type Component } from 'vue'
import { getOrders, getOrdersWaiting, getRevenueByCustomer, getRevenueYear } from '../../demo/src/fake/api'
import { createFakeEngine } from '../../demo/src/fake/engine'
import { Refusal } from '../../demo/src/fake/query'
import { starter } from '../../demo/src/fake/starter'
import { mount, settle } from '../../scripts/test/mount'
import { formatCurrency } from '../../ui/format'
import FigureDashboard from './FigureDashboard.vue'

const text = (node: Element | null | undefined) => node?.textContent?.replace(/\s+/g, ' ').trim()
const euro = (value: number, digits = 2) => formatCurrency(value, 'en', 'EUR', { minimumFractionDigits: digits, maximumFractionDigits: digits })
const amount = (node: Element | null | undefined) => Math.round(Number(text(node)!.replace(/[^\d.-]/g, '')) * 100)
const hrefs = (root: ParentNode) => [...root.querySelectorAll('a')].map(link => link.getAttribute('href'))
type View = ReturnType<typeof mount>
const clientOf = ({ pair }: View) => pair.value.client
/** The waiting orders, the largest customers. */
const columns = ({ root }: View) => [...root.querySelectorAll<HTMLElement>('.ui-card')] as [HTMLElement, HTMLElement]

test('the headline is what the server added up, held against the year before, and leads to its orders', async () => {
  const view = mount(FigureDashboard as Component)
  await settle(8)
  const year = await getRevenueYear(clientOf(view))
  const best = Math.max(...year.months.map(month => month.revenue))
  expect(text(view.root.querySelector('.ui-chart__figure'))).toBe(euro(year.total, 0))
  expect(text(view.root.querySelector('.ui-chart__lead'))).toContain(`${Math.round((year.total / year.before! - 1) * 1000) / 10}% more than in the twelve months before.`)
  expect(text(view.root.querySelector('.ui-chart__lead'))).toContain(`was the strongest month with ${euro(best, 0)}.`)
  const rows = [...view.root.querySelectorAll('.ui-chart tbody tr')].map(row => [...row.querySelectorAll('td')].map(cell => text(cell)))
  expect(rows).toEqual(year.months.map(month => [euro(month.revenue, 0), euro(month.before!, 0)]))
  const paid = view.root.querySelector<HTMLElement>('.ui-page-header a')!
  expect(text(paid)).toBe(`${year.orders} paid orders`)
  expect(decodeURIComponent(paid.getAttribute('href')!)).toBe(`/orders?status=paid,shipped&t=${year.from}..${year.to}`)
})

test('the month that runs is told with its own link, and is not in the line', async () => {
  const view = mount(FigureDashboard as Component)
  await settle(8)
  const { running, months } = await getRevenueYear(clientOf(view))
  const now = view.root.querySelector('.now')!
  expect(text(now)).toContain(euro(running.revenue, 0))
  expect(text(now)).toContain(euro(months[0]!.revenue, 0))
  expect(decodeURIComponent(hrefs(now)[0]!)).toBe(`/orders?status=paid,shipped&t=${running.from}..${running.to}`)
  expect(view.root.querySelector('input[type="range"]')!.getAttribute('max')).toBe('12')
})

test('both columns add up to their last line: the one longest late first, the largest customer first', async () => {
  const view = mount(FigureDashboard as Component)
  await settle(8)
  const client = clientOf(view)
  const [sums, by] = [await getOrdersWaiting(client), await getRevenueByCustomer(client, { limit: 6 })]
  const due = (await getOrders(client, { filter: { where: { field: 'status', op: 'eq', value: 'open' } }, sort: ['dueAt'], limit: 6 })).items
  const [waiting, largest] = columns(view)
  expect(hrefs(waiting)).toEqual([...due.map(order => `/orders/${order.id}`), '/orders?tab=open'])
  expect(text(waiting)).toContain(`${sums.late} orders are late, ${euro(sums.lateTotal)}`)
  expect(text(waiting)).toContain(`${sums.orders - 6} more orders`)
  const owed = [...waiting.querySelectorAll('.entry__amount')].map(amount)
  expect(owed.at(-1)).toBe(Math.round(sums.total * 100))
  expect(owed.slice(0, -1).reduce((sum, cents) => sum + cents, 0)).toBe(owed.at(-1)!)
  const brought = [...largest.querySelectorAll('.ui-bar-list__value')].map(amount)
  expect(brought).toHaveLength(8)
  expect(brought.at(-1)).toBe(Math.round((await getRevenueYear(client)).total * 100))
  expect(brought.slice(0, -1).reduce((sum, cents) => sum + cents, 0)).toBe(brought.at(-1)!)
  expect(brought.slice(0, 6)).toEqual(brought.slice(0, 6).sort((a, b) => b - a))
  expect(decodeURIComponent(hrefs(largest)[0]!)).toBe(`/orders?status=paid,shipped&t=${by.from}..${by.to}&customerId=${by.largest[0]!.id}`)
})

test('money that comes in moves the order out of the column and into the figures', async () => {
  const view = mount(FigureDashboard as Component)
  await settle(8)
  const [first] = view.engine.store.tables.orders.filter(order => order.status === 'open').sort((one, other) => one.dueAt!.localeCompare(other.dueAt!))
  view.engine.store.update('orders', first!.id, { status: 'paid', paidAt: new Date().toISOString() })
  await settle(8)
  const [waiting] = columns(view)
  expect(hrefs(waiting)).not.toContain(`/orders/${first!.id}`)
  expect(amount(waiting.querySelector('[data-all] .entry__amount'))).toBe(Math.round((await getOrdersWaiting(clientOf(view))).total * 100))
  expect(text(view.root.querySelector('.ui-chart__figure'))).toBe(euro((await getRevenueYear(clientOf(view))).total, 0))
})

test('one order waiting and one customer need no sum under them; without an order the page says what comes', async () => {
  const view = mount(FigureDashboard as Component)
  const { store } = view.engine
  const month = new Date(view.engine.store.tables.orders.at(-1)!.createdAt).getMonth()
  const kept = [store.tables.orders.find(order => order.status === 'shipped' && new Date(order.createdAt).getMonth() !== month), store.tables.orders.find(order => order.status === 'open')]
  for (const order of [...store.tables.orders]) if (!kept.includes(order)) store.remove('orders', order.id)
  await settle(8)
  const [waiting, largest] = columns(view)
  expect(waiting.querySelectorAll('.entry')).toHaveLength(1)
  expect(largest.querySelectorAll('.ui-bar-list__row')).toHaveLength(1)
  expect(text(view.root.querySelector('.ui-page-header a'))).toBe('1 paid order')
  // Nothing to be held against, and no contest among one month.
  expect(text(view.root.querySelector('.ui-chart__lead'))).not.toMatch(/twelve months|strongest/)
  for (const order of [...store.tables.orders]) store.remove('orders', order.id)
  await settle(8)
  expect(view.root.querySelector('.ui-chart')).toBeNull()
  expect(text(view.root)).toContain('No revenue yet')
  // It is said once.
  expect(columns(view)).toHaveLength(0)
  expect(text(view.root)).not.toMatch(/€0|0 paid/)
})

test('with orders, but none open, every order is paid', async () => {
  const view = mount(FigureDashboard as Component)
  for (const order of [...view.engine.store.tables.orders]) if (order.status === 'open') view.engine.store.remove('orders', order.id)
  await settle(8)
  expect(text(columns(view)[0])).toContain('Every order is paid')
  expect(text(columns(view)[0])).not.toContain('late')
})

const retries = (root: Element) => [...root.querySelectorAll<HTMLButtonElement>('button')].filter(button => text(button) === 'Retry' && !button.closest('[style*="display: none"]'))

test('when nothing comes at all the page says it once, and one Retry brings everything', async () => {
  const { root, engine } = mount(FigureDashboard as Component)
  engine.show('error')
  await settle(8)
  expect(retries(root)).toHaveLength(1)
  expect(root.querySelector('.ui-chart')).toBeNull()
  expect(text(root)).not.toMatch(/paid|Connection lost/)
  engine.show('normal')
  await settle(2)
  const [retry] = retries(root)
  retry!.focus()
  retry!.click()
  await settle(8)
  await nextTick()
  expect(root.querySelector('.ui-chart input[type="range"]')).not.toBeNull()
  expect(root.querySelectorAll('.entry').length).toBeGreaterThan(6)
  expect(root.querySelectorAll('.ui-bar-list__row')).toHaveLength(8)
  expect(retries(root)).toHaveLength(0)
  expect(root.contains(document.activeElement)).toBe(true)
  expect(document.activeElement).not.toBe(document.body)
})

test('a read that fails alone says so in the place of its block, and its own Retry brings it back', async () => {
  let refuse = true
  const { reads } = starter.handlers
  const read = reads['revenueYear']!
  const revenueYear: typeof read = (...given) => {
    if (refuse) throw new Refusal('internal')
    return read(...given)
  }
  const world = { ...starter, handlers: { ...starter.handlers, reads: { ...reads, revenueYear } } }
  const { root } = mount(FigureDashboard as Component, () => ({}), {}, createFakeEngine(world, { latency: 0 }))
  await settle(8)
  expect(retries(root)).toHaveLength(1)
  expect(root.querySelectorAll('.entry').length).toBeGreaterThan(6)
  refuse = false
  const retry = root.querySelector<HTMLButtonElement>('.ui-chart [data-action="retry"]')!
  retry.focus()
  retry.click()
  await settle(8)
  await nextTick()
  expect(root.querySelector('.ui-chart input[type="range"]')).not.toBeNull()
  expect(root.querySelector('.ui-chart')!.contains(document.activeElement)).toBe(true)
})
