// Dashboard mounted (D69): every figure is the sum of what its link shows, a bar offers the orders of its
// week, what waits stands in lines with links, and a failed read is told once and never as "nothing there".
import { afterEach, expect, spyOn, test } from 'bun:test'
import { nextTick, type Component } from 'vue'
import type { OrderStatus } from '../../demo/src/fake/data'
import { Refusal } from '../../demo/src/fake/query'
import { starter } from '../../demo/src/fake/starter'
import { mount, settle, type Mounted } from '../../scripts/test/mount'
import Dashboard from './Dashboard.vue'
import WaitingList from './WaitingList.vue'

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
  const [whole, week] = links(sales.querySelector('.placed')!)
  expect(whole![0]).toBe('150 orders')
  expect(whole![1]).toMatch(/^\/orders\?status\.not=draft,cancelled&t=\d{4}-\d\d-\d\d\.\.\d{4}-\d\d-\d\d$/)
  // Days 0 to 6 hold two orders each, the first 66 days a second one.
  expect(week![0]).toStartWith('14 orders of ')
  const values = [...sales.querySelectorAll('tbody tr')].map(row => Number(text(row.querySelector('td')).replace(/\D/g, '')))
  expect(values).toHaveLength(12)
  expect(values.reduce((sum, value) => sum + value, 0)).toBe(150_000)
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
  expect(links(card('Waiting for you')!).map(([name, to]) => [name, to.replace(/\.\.(\d{4}-\d\d-\d\dT\d\d).*/, '..$1')])).toEqual([
    ['3 orders wait for payment', '/orders?tab=open'],
    // The one that is late alone, up to this minute, and not all three.
    [`One past its due date, ${euro(10)} net`, `/orders?tab=open&dueAt=..${new Date(view!.engine.context.clock.now()).toISOString().slice(0, 13)}`],
    ['1 draft to confirm', '/orders?tab=draft'],
    ['1 customer is on hold', '/customers?tab=onHold'],
  ])
  view!.engine.store.update('customers', 'cus-002', { status: 'active' })
  for (const order of [...view!.engine.store.tables.orders]) view!.engine.store.update('orders', order.id, { status: 'shipped' })
  await settle(8)
  // A job that failed waits, too.
  expect(text(card('Waiting for you'))).toStartWith('Waiting for youImport of the address list')
  for (const { id } of [...view!.engine.store.tables.jobs]) view!.engine.store.remove('jobs', id)
  await settle(8)
  expect(text(card('Waiting for you'))).toContain('Nothing waits for you')
})

test('before the first order there is one sentence with a way on, and of the cards only what waits or runs already', async () => {
  await open()
  expect(all('section.ui-card > * h2').map(text)).toEqual(['Waiting for you', 'In the background'])
  expect(text(card('Waiting for you'))).toMatch(/customers? (is|are) on hold.*Import of the address list/)
  const { store } = view!.engine
  for (const { id } of [...store.tables.jobs]) store.remove('jobs', id)
  for (const { id, status } of store.tables.customers) if (status === 'onHold') store.update('customers', id, { status: 'active' })
  await settle(8)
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

test('a count that does not come takes only its own line with it, and the others stay while it is asked for again', async () => {
  const { ordersWaiting } = starter.handlers.reads
  starter.handlers.reads['ordersWaiting'] = () => { throw new Refusal('internal') }
  try {
    view = mount(Dashboard as Component)
    await settle(8)
  } finally { starter.handlers.reads['ordersWaiting'] = ordersWaiting! }
  const known = links(card('Waiting for you')!).map(([name]) => name)
  expect(known).toHaveLength(3)
  expect(text(card('Waiting for you'))).toContain('This could not be loaded')
  view.root.querySelector<HTMLButtonElement>('.ui-banner button')!.click()
  await nextTick()
  expect(links(card('Waiting for you')!).map(([name]) => name)).toEqual(known)
  expect(card('Waiting for you')!.querySelectorAll('.waiting__shape')).toHaveLength(1)
  await settle(8)
  expect(links(card('Waiting for you')!)[0]![0]).toMatch(/orders wait for payment/)
})

test('a job that runs and one that failed stay in sight, however many went well since', async () => {
  view = mount(Dashboard as Component)
  const { store, context } = view.engine
  const [done] = store.tables.jobs.filter(({ status }) => status === 'succeeded')
  store.insert('jobs', { ...done!, id: 'job-long', kind: 'report', status: 'running', progress: 40, result: null, createdAt: new Date(context.clock.now() - 3_600_000).toISOString(), finishedAt: null })
  for (let index = 0; index < 8; index++) store.insert('jobs', { ...done!, id: `job-n${index}`, createdAt: context.now(), finishedAt: context.now() })
  await settle(8)
  expect(text(card('Waiting for you'))).toContain('The address service did not answer')
  expect(text(card('In the background'))).toMatch(/Report for the year.*40%/)
  expect(card('In the background')!.querySelectorAll('li')).toHaveLength(4)
})

test('no number of jobs in the queue hides one that failed, and those that have no room are counted', async () => {
  view = mount(Dashboard as Component)
  const { store, context } = view.engine
  const failed = store.tables.jobs.find(({ status }) => status === 'failed')!
  for (let index = 0; index < 30; index++) store.insert('jobs', { ...failed, id: `job-q${index}`, status: 'queued', error: '', errorClass: null, progress: null, createdAt: context.now(), finishedAt: null })
  await settle(8)
  const waits = () => [...card('Waiting for you')!.querySelectorAll('.dashboard__jobs > li')].map(text)
  expect(waits()).toHaveLength(1)
  expect(waits()[0]).toContain('The address service did not answer')
  for (let index = 0; index < 6; index++) store.insert('jobs', { ...failed, id: `job-f${index}`, createdAt: context.now(), finishedAt: context.now() })
  await settle(8)
  expect(waits()).toHaveLength(6)
  expect(waits().at(-1)).toBe('2 more have failed')
})

test('nobody says that nothing waits before it is known whether a job failed', async () => {
  view = mount(WaitingList as Component, () => ({ items: [], pending: true }))
  expect(text(view.root)).not.toContain('Nothing waits')
  expect(view.root.querySelector('.ui-skeleton')).not.toBeNull()
})

test('a line that a colleague works off hands its focus on to the next one', async () => {
  await open({ status: 'open' }, { status: 'draft' }, { status: 'paid' })
  const names = () => links(card('Waiting for you')!).map(([name]) => name)
  expect(names().slice(0, 3)).toEqual(['1 order waits for payment', '1 order is paid and can go out', '1 draft to confirm'])
  ;[...card('Waiting for you')!.querySelectorAll('a')].find(link => text(link).includes('can go out'))!.focus()
  const { store } = view!.engine
  store.update('orders', store.tables.orders.find(({ status }) => status === 'paid')!.id, { status: 'shipped' })
  await settle(8)
  await Bun.sleep(400)
  expect(names()).not.toContain('1 order is paid and can go out')
  expect(text(document.activeElement)).toBe('1 draft to confirm')
})

test('on a phone what waits comes before how things go', async () => {
  const real = globalThis.matchMedia
  const media = spyOn(globalThis, 'matchMedia').mockImplementation((query) => (query === '(max-width: 48rem)' ? { matches: true, addEventListener: () => {}, removeEventListener: () => {} } as unknown as MediaQueryList : real(query)))
  try { view = mount(Dashboard as Component) } finally { media.mockRestore() }
  await settle(8)
  expect(all('section.ui-card > * h2').map(text).slice(0, 2)).toEqual(['Waiting for you', 'Orders placed'])
})

test('two orders of one customer are two links with two names', async () => {
  await open({ ago: 1 }, { ago: 2 })
  const names = links(card('Newest orders')!.querySelector('tbody')!).map(([name]) => name)
  expect(names.map(name => name.replace(/^.*, /, ''))).toEqual(['N-0', 'N-1'])
})
