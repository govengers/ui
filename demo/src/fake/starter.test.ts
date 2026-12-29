// The starter world adds up: every figure is counted once from the orders and once from the other
// side, over the very reads the pages use, on a working morning, on a Sunday and on the first of a month.

import { describe, expect, test } from 'bun:test'
import { addDays, differenceInCalendarDays, format, parseISO, startOfMonth, subMonths } from 'date-fns'
import { createLivePair, type ListResponse } from '../api/runtime'
import { calls, cancelJob, deleteCustomer, getCustomerFacets, getCustomers, getCustomersItem, getCustomersSum, getMe, getOrders, getOrdersItem, getOrdersPerMonth, getOrdersSum, getOrdersWaiting, getRevenueByCustomer, getRevenueYear, getSales, getSettings, live, updateCustomer, type Customer, type Order, type OrdersCondition } from './api'
import { createClock } from './clock'
import { createFakeEngine } from './engine'
import { company, left, newcomers, onHold, regulars } from './people'
import { starter } from './starter'

function world(at: string) {
  const clock = createClock(() => Date.parse(at))
  clock.pause()
  const engine = createFakeEngine(starter, { latency: 0, clock })
  const pair = createLivePair({ identity: () => 'test', client: { baseURL: 'http://fake/api/v1', fetch: engine.fetch }, connection: { url: 'ws://fake', WebSocket: engine.WebSocket } })
  return { engine, pair, client: pair.client, now: clock.now() }
}

const dayOf = (moment: Date | string): string => format(moment, 'yyyy-MM-dd')
const cents = (value: number): number => Math.round(value * 100)
const sum = <Item>(items: readonly Item[], value: (item: Item) => number): number => items.reduce((total, item) => total + cents(value(item)), 0) / 100

async function all<Item>(page: (offset: number) => Promise<ListResponse<Item>>): Promise<Item[]> {
  const items: Item[] = []
  for (;;) {
    const answer = await page(items.length)
    items.push(...answer.items)
    if (items.length >= answer.total) return items
  }
}

describe.each(['2027-01-14T09:40', '2026-11-01T18:20', '2027-02-28T07:55'])('the starter world on %s', (at) => {
  const { engine, pair, client, now } = world(at)
  const orders = () => all<Order>((offset) => getOrders(client, { limit: 100, offset }))
  const customers = () => all<Customer>((offset) => getCustomers(client, { limit: 100, offset }))

  test('revenue: the customers, the orders and the months say the same', async () => {
    const [everyOrder, everyCustomer, months] = [await orders(), await customers(), await getOrdersPerMonth(client)]
    const earned = everyOrder.filter((order) => order.status === 'paid' || order.status === 'shipped')
    const total = sum(earned, (order) => order.total)
    expect(total).toBeGreaterThan(200_000)
    expect(sum(everyCustomer, (customer) => customer.revenue)).toBe(total)
    expect(sum(months, (month) => month.revenue)).toBe(total)
    for (const customer of everyCustomer) expect([customer.name, customer.revenue]).toEqual([customer.name, sum(earned.filter((order) => order.customerId === customer.id), (order) => order.total)])
    expect(months).toHaveLength(13)
    expect(months.every((month, index) => index === 12 || month.revenue > 5000)).toBe(true)
    expect(months.reduce((count, month) => count + month.orders, 0)).toBe(everyOrder.length)
  })

  test('what was ordered in twelve weeks is the sum of its weeks, and each week the sum of the orders its link shows', async () => {
    const [sales, everyOrder] = [await getSales(client), await orders()]
    const of = (from: string, to: string) => everyOrder.filter(({ status, createdAt }) => status !== 'draft' && status !== 'cancelled' && dayOf(createdAt) >= from && dayOf(createdAt) <= to)
    expect(sales.weeks).toHaveLength(12)
    expect(sales.weeks.at(-1)!.to).toBe(dayOf(new Date(now)))
    for (const { from, to, orders: count, total } of sales.weeks) {
      expect(dayOf(addDays(parseISO(from), 6))).toBe(to)
      expect([from, count, total]).toEqual([from, of(from, to).length, sum(of(from, to), (order) => order.total)])
    }
    const first = parseISO(sales.weeks[0]!.from)
    const inTwelve = of(dayOf(first), sales.weeks.at(-1)!.to)
    expect([sales.orders, sales.total]).toEqual([inTwelve.length, sum(inTwelve, (order) => order.total)])
    expect(sales.before).toBe(sum(of(dayOf(addDays(first, -84)), dayOf(addDays(first, -1))), (order) => order.total))
  })

  test('an order is the sum of its lines, with VAT per rate, and none outside Germany', async () => {
    for (const { id, total, vat, country, lines: hidden } of (await orders()).slice(0, 60)) {
      expect(hidden).toBeUndefined() // a list leaves the lines out
      const { lines = [] } = await getOrdersItem(client, { id })
      expect(lines.length).toBeGreaterThan(0)
      expect(total).toBe(sum(lines, (line) => line.quantity * line.price))
      const rate = (percent: number) => cents(sum(lines.filter((line) => line.vat === percent), (line) => line.quantity * line.price)) * percent / 100
      expect(cents(vat)).toBe(Math.round(rate(7)) + Math.round(rate(19)))
      if (country !== 'DE') expect(vat).toBe(0)
    }
  })

  test('dates follow the status and nothing lies in the future', async () => {
    const iso = new Date(now).toISOString()
    for (const order of await orders()) {
      const { status, createdAt, confirmedAt, dueAt, paidAt, shippedAt, cancelledAt, late } = order
      const done = [createdAt, confirmedAt, paidAt, shippedAt, cancelledAt].filter((moment) => moment !== null)
      expect(done.every((moment) => moment <= iso)).toBe(true)
      expect([...done].sort()).toEqual(done)
      expect({ order: order.number, confirmed: confirmedAt !== null, due: dueAt !== null, paid: paidAt !== null, shipped: shippedAt !== null, cancelled: cancelledAt !== null, reason: order.reason !== '' })
        .toEqual({ order: order.number, confirmed: status !== 'draft', due: status !== 'draft', paid: status === 'paid' || status === 'shipped', shipped: status === 'shipped', cancelled: status === 'cancelled', reason: status === 'cancelled' })
      expect(late).toBe(status === 'open' && dueAt! < iso)
    }
  })

  test('what waits is what the open orders are worth, late ones included', async () => {
    const open = (await getOrders(client, { filter: { where: { field: 'status', op: 'eq', value: 'open' } } })).items
    const late = (await getOrders(client, { filter: { where: { field: 'late', op: 'eq', value: true } } })).items
    expect(await getOrdersWaiting(client)).toEqual({ orders: open.length, total: sum(open, (order) => order.total), late: late.length, lateTotal: sum(late, (order) => order.total), at: expect.any(String) })
    expect(open.length).toBeGreaterThan(late.length)
    expect(late.length).toBeGreaterThanOrEqual(onHold.length)
  })

  test('the foot of the customers is the sum of all of them, and of those a filter leaves', async () => {
    const everybody = await customers()
    const of = (list: readonly Customer[]) => ({ customers: list.length, waiting: sum(list, (customer) => customer.waiting), revenue: sum(list, (customer) => customer.revenue) })
    expect(await getCustomersSum(client)).toEqual(of(everybody))
    expect((await getCustomersSum(client)).waiting).toBe((await getOrdersWaiting(client)).total)
    const churned = everybody.filter((customer) => customer.status === 'churned')
    expect(await getCustomersSum(client, { filter: { where: { field: 'status', op: 'eq', value: 'churned' } } })).toEqual(of(churned))
  })

  test('the year is the sum of its months and of its customers, and every link opens the orders its figure is made of', async () => {
    const [year, by, months] = [await getRevenueYear(client), await getRevenueByCustomer(client, { limit: 6 }), await getOrdersPerMonth(client)]
    /** The filter of `/orders?status=paid,shipped&t=<from>..<to>`. */
    const behind = (from: string, to: string, more: OrdersCondition[] = []) => getOrdersSum(client, { filter: { where: { and: [
      { field: 'status', op: 'in', value: ['paid', 'shipped'] }, { field: 'createdAt', op: 'gte', value: parseISO(from).toISOString() }, { field: 'createdAt', op: 'lt', value: addDays(parseISO(to), 1).toISOString() }, ...more,
    ] } } })
    expect(await behind(year.from, year.to)).toMatchObject({ orders: year.orders, total: year.total })
    expect([sum(year.months, (month) => month.revenue), sum(year.months, (month) => month.orders)]).toEqual([year.total, year.orders])
    expect([...year.months, year.running].map((month) => [month.from.slice(0, 7), month.revenue])).toEqual(months.map((month) => [month.month, month.revenue]))
    for (const month of [...year.months, year.running]) expect(await behind(month.from, month.to)).toMatchObject({ orders: month.orders, total: month.revenue })
    // A month that is not over is held against as many days of another one.
    expect(months.at(-1)!.soFar).toBe(months.at(-1)!.orders)
    const then = subMonths(now, 1)
    expect(months.at(-2)!.soFar).toBe((await getOrdersSum(client, { filter: { where: { and: [{ field: 'createdAt', op: 'gte', value: startOfMonth(then).toISOString() }, { field: 'createdAt', op: 'lte', value: then.toISOString() }] } } })).orders)
    expect(year.before).not.toBeNull()
    expect(year.before).toBe(sum(year.months, (month) => month.before!))
    expect(year.running.before).toBe(year.months[0]!.revenue)
    expect([by.from, by.to, by.total]).toEqual([year.from, year.to, year.total])
    expect(by.largest).toHaveLength(6)
    for (const { id, orders: count, revenue } of by.largest) expect(await behind(by.from, by.to, [{ field: 'customerId', op: 'eq', value: id }])).toMatchObject({ orders: count, total: revenue })
    const everybody = (await getRevenueByCustomer(client, { limit: 100 })).largest
    expect(everybody).toHaveLength(by.customers)
    expect(sum(everybody, (customer) => customer.revenue)).toBe(by.total)
  })

  test('every customer is there for a reason', async () => {
    const [everyOrder, everyCustomer] = [await orders(), await customers()]
    expect(everyCustomer).toHaveLength(90)
    expect(new Set(everyCustomer.map((customer) => customer.name)).size).toBe(90)
    for (const customer of everyCustomer) {
      const own = everyOrder.filter((order) => order.customerId === customer.id)
      const placed = own.filter((order) => order.status !== 'draft' && order.status !== 'cancelled')
      expect(own.every((order) => order.createdAt > customer.createdAt)).toBe(true)
      expect(customer.lastOrderAt).toBe(placed.map((order) => order.createdAt).sort().at(-1) ?? null)
      if (own.length === 0) expect(newcomers.map(({ name }) => name)).toContain(customer.name)
      if (customer.status === 'onHold') expect(own.some((order) => order.late)).toBe(true)
      if (customer.status === 'churned') expect(now - Date.parse(customer.lastOrderAt!)).toBeGreaterThan(80 * 86_400_000)
      expect(`${customer.note}${customer.reason}` === '').toBe(![...newcomers, ...onHold, ...left].some(({ name }) => name === customer.name))
    }
    const [first] = (await getCustomers(client, { sort: ['-revenue'], limit: 1 })).items
    expect(regulars.map(({ name }) => name)).toContain(first!.name)
    const ofRegulars = everyCustomer.filter((customer) => regulars.some(({ name }) => name === customer.name))
    expect(sum(ofRegulars, (customer) => customer.revenue)).toBeGreaterThan(sum(everyCustomer, (customer) => customer.revenue) / 2)
  })

  test('what one customer owes and brought in is what their own orders say', async () => {
    const everyOrder = await orders()
    for (const customer of await customers()) {
      const own = everyOrder.filter((order) => order.customerId === customer.id)
      const open = own.filter((order) => order.status === 'open')
      expect([customer.name, customer.waiting, customer.overdue, customer.late]).toEqual([customer.name, sum(open, (order) => order.total), sum(open.filter((order) => order.late), (order) => order.total), open.some((order) => order.late)])
      expect(customer.activeAt).toBe(customer.lastOrderAt ?? customer.createdAt)
      const figures = await client.read(live.customerFigures, { id: customer.id })
      expect(figures).toMatchObject({ revenue: customer.revenue, waiting: customer.waiting, waitingOrders: open.length })
      expect([figures.lateDays > 0, customer.lateDays]).toEqual([customer.late, figures.lateDays])
      // In days of the calendar, as every list of orders counts them.
      const longest = open.filter((order) => order.late).map((order) => order.dueAt!).sort()[0]
      if (longest !== undefined) expect([customer.name, figures.lateDays]).toEqual([customer.name, Math.max(1, differenceInCalendarDays(engine.context.clock.now(), parseISO(longest)))])
      expect(figures.months).toHaveLength(13)
      expect(sum(figures.months, (month) => month.revenue)).toBe(customer.revenue)
      expect(figures.recent + figures.before).toBeLessThanOrEqual(customer.revenue + 0.01)
    }
  })

  test('a history starts with the day the customer was added and holds what every order went through', async () => {
    const iso = new Date(now).toISOString()
    for (const customer of await customers()) {
      const { items, total } = await client.read(live.customerHistory, { id: customer.id, limit: '500' })
      expect(items).toHaveLength(total)
      expect(items.every(({ at }) => at <= iso)).toBe(true)
      expect(items.map(({ at }) => at)).toEqual(items.map(({ at }) => at).sort().reverse())
      expect(items.at(-1)).toMatchObject({ kind: 'added', at: customer.createdAt })
      expect(items.some(({ changes }) => changes.some(({ field, to }) => field === 'status' && to === customer.status))).toBe(customer.status !== 'active')
    }
    expect((await client.read(live.customerHistory, { id: 'cus-001', limit: '3' })).items).toHaveLength(3)
  })

  test('the facet counts of the list are its rows, and the company and the signed-in person are one', async () => {
    const facets = await getCustomerFacets(client)
    expect(facets.status.reduce((count, facet) => count + facet.count, 0)).toBe((await getCustomers(client, { limit: 1 })).total)
    expect((await getSettings(client)).companyName).toBe(company.name)
    expect((await getMe(client)).name).toBe('Ada Winterfeld')
    engine.signIn('usr-3')
    expect((await getMe(client)).name).toBe('Mirela Popescu')
    engine.signIn('usr-1')
  })

  test('a notification names a record that exists', async () => {
    const page = await pair.connection.query(live.notifications, {})
    for (const { route, kind, createdAt } of page.items) {
      const [, list, id] = route?.split('/') ?? []
      // The bell and the record say the same time.
      if (kind === 'payment') expect(createdAt).toBe((await getOrdersItem(client, { id: id! })).paidAt!)
      if (list === 'orders') expect((await getOrdersItem(client, { id: id! })).id).toBe(id!)
      if (list === 'customers') expect((await customers()).some((customer) => customer.id === id)).toBe(true)
    }
    pair.end()
  })
})

test('the news of a job is of the moment it ended, and says why', () => {
  const { engine, pair } = world('2027-01-14T09:40')
  const { notifications, jobs } = engine.store.tables
  for (const kind of ['import', 'export']) expect(notifications.find((news) => news.kind === kind)!.createdAt).toBe(jobs.find((job) => job.kind === kind)!.finishedAt!)
  expect(notifications.find((news) => news.kind === 'import')!.body!.toLowerCase()).toContain(jobs.find((job) => job.kind === 'import')!.error)
  pair.end()
})

test('a job that runs again took as long as this run, not since the night', async () => {
  const { pair, client, engine } = world('2027-01-14T09:40')
  await client.call(calls.retryJob, { id: 'job-2' }, undefined)
  const job = () => engine.store.tables.jobs.find(({ id }) => id === 'job-2')!
  engine.context.clock.set(engine.context.clock.now() + 30_000)
  expect(job().status).toBe('succeeded')
  expect(Date.parse(job().finishedAt!) - Date.parse(job().startedAt!)).toBeLessThan(60_000)
  pair.end()
})

test('what waits for a person is settled by what is done to the record, not by reading it', async () => {
  const { engine, pair, client } = world('2027-01-14T09:40')
  const open = () => engine.store.tables.notifications.filter((notification) => notification.open)
  const [ship, release] = open().map(({ route }) => route!.split('/').at(-1)!)
  expect(open()).toHaveLength(2)
  await updateCustomer(client, { id: release! }, { note: 'Called back.' })
  expect(open()).toHaveLength(2)
  await updateCustomer(client, { id: release! }, { status: 'active' })
  expect(open().map(({ route }) => route)).toEqual([`/orders/${ship}`])
  await client.call(calls.shipOrders, {}, { ids: [ship!] })
  expect(open()).toEqual([])
  pair.end()
})

test('an order that leaves by itself is not asked for any more, either', () => {
  const { engine, pair } = world('2027-01-14T09:40')
  const asked = engine.store.tables.notifications.find(({ open, route }) => open && route!.startsWith('/orders/'))!
  const order = () => engine.store.tables.orders.find(({ id }) => asked.route!.endsWith(id))!
  for (let day = 0; day < 400 && order().status !== 'shipped'; day++) engine.store.tick()
  expect([order().status, asked.id, engine.store.tables.notifications.find(({ id }) => id === asked.id)!.open]).toEqual(['shipped', asked.id, false])
  pair.end()
})

test('an inbox is of one person: whoever signs in after them reads and marks nothing of theirs', async () => {
  const { pair, client, engine } = world('2027-01-14T09:40')
  const [first] = engine.store.tables.notifications.filter(({ readAt }) => readAt === null)
  expect(await client.read(live.notificationCount, {})).toMatchObject({ unread: 3, needsYou: 2 })
  engine.signIn('usr-3')
  expect(await client.read(live.notificationCount, {})).toEqual({ unread: 0, needsYou: 0 })
  expect((await client.read(live.needs, {})).items.some(({ act }) => act === 'answer')).toBe(false)
  await client.call(calls.markAllNotificationsRead, {}, undefined)
  await expect(client.call(calls.markNotificationRead, { id: first!.id }, undefined)).rejects.toMatchObject({ status: 404 })
  engine.signIn('usr-1')
  expect(await client.read(live.notificationCount, {})).toMatchObject({ unread: 3, needsYou: 2 })
  pair.end()
})

test('a question about somebody who is deleted goes with them', async () => {
  const { pair, client, engine } = world('2027-01-14T09:40')
  const asked = engine.store.tables.notifications.filter(({ open }) => open)
  const release = asked.find(({ route }) => route?.startsWith('/customers/'))!
  await deleteCustomer(client, { id: release.route!.split('/').at(-1)! })
  const ship = asked.find(({ route }) => route?.startsWith('/orders/'))!
  await deleteCustomer(client, { id: engine.store.tables.orders.find(({ id }) => ship.route!.endsWith(id))!.customerId })
  expect((await client.read(live.notificationCount, {})).needsYou).toBe(0)
  pair.end()
})

test('two keys that were made one after the other can be told apart by how they begin', async () => {
  const { pair, client } = world('2027-01-14T09:40')
  const make = () => client.call(calls.createApiKey, {}, { name: 'Till', scopes: ['orders:read'], expiresAt: null })
  const [one, other] = [await make(), await make()]
  expect(one.prefix).not.toBe(other.prefix)
  pair.end()
})

test('nothing is shipped to somebody on hold: the server says who and why, and nobody is asked to', async () => {
  const { pair, client, engine } = world('2027-01-14T09:40')
  const order = engine.store.tables.orders.find(({ status }) => status === 'paid')!
  const { name } = engine.store.tables.customers.find(({ id }) => id === order.customerId)!
  const asked = async () => (await client.read(live.needs, {})).items.some(({ record, act }) => record === order.id && act === 'ship')
  expect([await asked(), (await client.read(live['orders.item'], { id: order.id })).held]).toEqual([true, false])
  await updateCustomer(client, { id: order.customerId }, { status: 'onHold', reason: 'Disputes an invoice.' })
  expect([await asked(), (await client.read(live['orders.item'], { id: order.id })).held]).toEqual([false, true])
  await expect(client.call(calls.shipOrders, {}, { ids: [order.id] })).rejects.toMatchObject({ status: 409, message: expect.stringContaining(`${name} is on hold`), fields: { customerId: name } })
  await updateCustomer(client, { id: order.customerId }, { status: 'active' })
  await client.call(calls.shipOrders, {}, { ids: [order.id] })
  expect(engine.store.tables.orders.find(({ id }) => id === order.id)!.status).toBe('shipped')
  pair.end()
})

test('an order keeps the VAT of where it was placed, wherever the customer goes', async () => {
  const { pair, client, engine } = world('2027-01-14T09:40')
  const { id } = engine.store.tables.orders.find(({ customerId, status }) => customerId === 'cus-006' && status !== 'draft')!
  const before = await client.read(live['orders.item'], { id })
  expect(before.vat).toBeGreaterThan(0)
  await updateCustomer(client, { id: 'cus-006' }, { country: 'US' })
  expect(await client.read(live['orders.item'], { id })).toMatchObject({ country: 'DE', vat: before.vat })
  pair.end()
})

test('a change and a note stay in the history, a status with its reason, and an undo takes the line back', async () => {
  const { pair, client } = world('2027-01-14T09:40')
  const newest = async () => (await client.read(live.customerHistory, { id: 'cus-006', limit: '1' })).items[0]
  await updateCustomer(client, { id: 'cus-006' }, { city: 'Bremen' })
  expect(await newest()).toMatchObject({ kind: 'changed', by: 'Ada Winterfeld', changes: [{ field: 'city', from: 'Hamburg', to: 'Bremen' }], text: '' })
  const { undo: token } = await updateCustomer(client, { id: 'cus-006' }, { status: 'onHold', reason: 'The transfer came back.' })
  expect(await newest()).toMatchObject({ changes: [{ field: 'status', from: 'active', to: 'onHold' }], text: 'The transfer came back.' })
  await client.call(calls.undo, {}, { undo: token })
  expect(await newest()).toMatchObject({ changes: [{ field: 'city', from: 'Hamburg', to: 'Bremen' }] })
  // The reason goes with the status, the note about the customer stays.
  await updateCustomer(client, { id: 'cus-006' }, { note: 'Parks in the yard.' })
  await updateCustomer(client, { id: 'cus-006' }, { status: 'onHold', reason: 'The transfer came back.' })
  await updateCustomer(client, { id: 'cus-006' }, { status: 'active' })
  expect(await getCustomersItem(client, { id: 'cus-006' })).toMatchObject({ note: 'Parks in the yard.', reason: '' })
  expect((await getCustomersItem(client, { id: 'cus-006' })).status).toBe('active')
  await client.call(calls.addCustomerNote, { id: 'cus-006' }, { text: ' Called back. ' })
  expect(await newest()).toMatchObject({ kind: 'noted', text: 'Called back.' })
  const [late] = (await getOrders(client, { filter: { where: { and: [{ field: 'customerId', op: 'eq', value: 'cus-006' }, { field: 'late', op: 'eq', value: true }] } } })).items
  await client.call(calls.payOrders, {}, { ids: [late!.id] })
  expect(await client.read(live.customerFigures, { id: 'cus-006' })).toMatchObject({ lateDays: 0 })
  await deleteCustomer(client, { id: 'cus-006' })
  await expect(client.read(live.customerHistory, { id: 'cus-006' })).rejects.toThrow()
  pair.end()
})

test('the price list names an article once, with its price', async () => {
  const { pair, client } = world('2027-01-14T09:40')
  const list = await client.read(live.articles, {})
  expect(new Set(list.map(({ article }) => article)).size).toBe(list.length)
  expect(list.find(({ article }) => article === 'ES-1000')).toEqual({ article: 'ES-1000', name: 'Espresso Nero, 1 kg', price: 19.4, vat: 7 })
  pair.end()
})

test('a report goes through, also one about an error that is named', async () => {
  const { pair, client } = world('2027-01-14T09:40')
  expect(await client.call(calls.createFeedback, {}, { type: 'bug', text: 'It does not save', about: 'The customer was not saved', severity: 'high', environment: null, entries: [], screenshot: null })).toMatchObject({ id: expect.any(String) })
  pair.end()
})

test('two worlds of one kind do not mix up their running jobs', async () => {
  const one = createFakeEngine(starter, { latency: 5 })
  const two = createFakeEngine(starter, { latency: 5 })
  const pair = createLivePair({ identity: () => 'test', client: { baseURL: 'http://fake/api/v1', fetch: one.fetch }, connection: { url: 'ws://fake', WebSocket: one.WebSocket } })
  await cancelJob(pair.client, { id: 'job-3' })
  await new Promise((resolve) => setTimeout(resolve, 60))
  expect(one.store.tables.jobs.find((job) => job.id === 'job-3')?.status).toBe('cancelled')
  expect(two.store.tables.jobs.find((job) => job.id === 'job-3')?.status).not.toBe('cancelled')
  pair.end()
})
