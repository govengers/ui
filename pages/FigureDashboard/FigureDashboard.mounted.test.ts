// FigureDashboard mounted: the figures add up and lead to the orders they are made of, the month that
// runs is told and not drawn, each block tells its own failure and comes back with its own Retry, and
// a workspace with one order or none says so instead of showing noughts.
import { expect, spyOn, test } from 'bun:test'
import { defineComponent, h, nextTick, type Component } from 'vue'
import { useI18n } from 'vue-i18n'
import { getOrders, getOrdersWaiting, getRevenueByCustomer, getRevenueYear } from '../../demo/src/fake/api'
import { createFakeEngine } from '../../demo/src/fake/engine'
import { Refusal } from '../../demo/src/fake/query'
import { starter } from '../../demo/src/fake/starter'
import { key, mount, settle, type Mounted } from '../../scripts/test/mount'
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
  expect(text(view.root.querySelector('.ui-chart__figure'))).toBe(euro(year.total, 0))
  expect(text(view.root.querySelector('.ui-chart__lead'))).toContain(`${Math.round((year.total / year.before! - 1) * 1000) / 10}% more than in the twelve months before.`)
  const rows = [...view.root.querySelectorAll('.ui-chart tbody tr')].map(row => [...row.querySelectorAll('td')].map(cell => text(cell)))
  expect(rows).toEqual(year.months.map(month => [euro(month.revenue), euro(month.before!)]))
  const paid = view.root.querySelector<HTMLElement>('.ui-page-header a')!
  expect(text(paid)).toBe(`${year.orders} paid orders`)
  expect(decodeURIComponent(paid.getAttribute('href')!)).toBe(`/orders?status=paid,shipped&t=${year.from}..${year.to}`)
})

/** On the first of a month nothing would have been sold in it yet. */
const sellToday = ({ engine: { store } }: Mounted): void => { store.update('orders', store.tables.orders.find(order => order.status === 'shipped')!.id, { createdAt: new Date().toISOString() }) }

/** The world with one of its reads answered another way. */
const worldWith = (name: string, answer: (read: () => unknown) => unknown) => {
  const { reads } = starter.handlers
  const read = reads[name]!
  return createFakeEngine({ ...starter, handlers: { ...starter.handlers, reads: { ...reads, [name]: (...given: Parameters<typeof read>) => answer(() => read(...given)) } } }, { latency: 0 })
}

test('the sentence names the months that fell below the year before, the worst by its name, or says that none did', async () => {
  const says = async (short: Record<number, number>) => {
    const view = mount(FigureDashboard as Component, () => ({}), {}, worldWith('revenueYear', (read) => {
      const year = read() as Awaited<ReturnType<typeof getRevenueYear>>
      return { ...year, months: year.months.map((month, index) => ({ ...month, from: `2026-${String(index + 1).padStart(2, '0')}-01`, before: month.revenue + (short[index] ?? -100) })) }
    }))
    await settle(8)
    return text(view.root.querySelector('.ui-chart__lead'))
  }
  expect(await says({})).toEndWith('No month fell below the year before.')
  expect(await says({ 4: 730.85 })).toEndWith('Only May fell below the year before, by €731.')
  expect(await says({ 4: 730.85, 7: 1200 })).toEndWith('2 months fell below the year before, August the most, by €1,200.')
})

test('a month that is read has the way to its orders', async () => {
  const view = mount(FigureDashboard as Component)
  await settle(8)
  const { months } = await getRevenueYear(clientOf(view))
  // It is not seen yet: only its room is there.
  const month = () => view.root.querySelector<HTMLAnchorElement>('.ui-chart__lead:not([data-instead]) .month')
  expect(month()).toBeNull()
  const plot = view.root.querySelector<HTMLInputElement>('input[type="range"]')!
  plot.focus()
  key(plot, 'Home')
  await settle(4)
  const link = month()!
  expect(text(link)).toStartWith(`${months[0]!.orders} orders`)
  expect(decodeURIComponent(link.getAttribute('href')!)).toBe(`/orders?status=paid,shipped&t=${months[0]!.from}..${months[0]!.to}`)
})

test('in the first month the money that is there leads, and nothing says that there is none', async () => {
  const view = mount(FigureDashboard as Component)
  const { store } = view.engine
  const [sold] = store.tables.orders.filter(order => order.status === 'shipped')
  for (const order of [...store.tables.orders]) if (order !== sold) store.remove('orders', order.id)
  sellToday(view)
  await settle(8)
  const { running } = await getRevenueYear(clientOf(view))
  expect(running.revenue).toBeGreaterThan(0)
  expect(text(view.root.querySelector('.lead'))).toContain(`${euro(running.revenue, 0)} in `)
  expect(text(view.root)).not.toMatch(/No revenue|Nobody|share of the twelve/)
  expect(decodeURIComponent(hrefs(view.root.querySelector('.lead')!)[0]!)).toBe(`/orders?status=paid,shipped&t=${running.from}..${running.to}`)
})

test('before the first payment nobody hides that the open orders could not be read', async () => {
  let refuse = true
  const orders = starter.tables.orders!
  const view = mount(FigureDashboard as Component, () => ({}), {}, createFakeEngine({ ...starter, tables: { ...starter.tables, orders: { ...orders, item: (row) => { if (refuse) throw new Refusal('internal'); return orders.item!(row) } } } }, { latency: 0 }))
  const { store } = view.engine
  const owed = store.tables.orders.find(order => order.status === 'open')!
  for (const order of [...store.tables.orders]) if (order !== owed) store.remove('orders', order.id)
  await settle(8)
  expect(text(view.root)).toContain('No revenue yet')
  expect(retries(view.root)).toHaveLength(1)
  refuse = false
  retries(view.root)[0]!.click()
  await settle(8)
  expect(columns(view)[0].querySelectorAll('.entry')).toHaveLength(1)
})

test('a small difference is told in money, not as none', async () => {
  const says = async (less: number) => {
    const view = mount(FigureDashboard as Component, () => ({}), {}, worldWith('revenueYear', (read) => {
      const year = read() as Awaited<ReturnType<typeof getRevenueYear>>
      return { ...year, total: 282_990, before: 282_990 - less }
    }))
    await settle(8)
    return text(view.root.querySelector('.ui-chart__lead'))
  }
  expect(await says(100)).toContain('€100 more than in the twelve months before.')
  expect(await says(0.4)).toContain('€0.40 more than in the twelve months before.')
  expect(await says(0)).toContain('As much as in the twelve months before.')
})

test('a sum from before a failure is none', async () => {
  let refuse = true
  const view = mount(FigureDashboard as Component, () => ({}), {}, worldWith('ordersWaiting', (read) => { if (refuse) throw new Refusal('internal'); return read() }))
  await settle(8)
  const [waiting] = columns(view)
  const told = () => [waiting.querySelectorAll('.entry[data-all]').length, waiting.querySelectorAll('.late').length, waiting.querySelectorAll('.entry button').length]
  expect(told()).toEqual([0, 0, 1])
  refuse = false
  waiting.querySelector<HTMLButtonElement>('.entry button')!.click()
  await settle(8)
  expect(told()).toEqual([1, 1, 0])
  refuse = true
  view.engine.store.update('orders', view.engine.store.tables.orders.find(order => order.status === 'open')!.id, { status: 'paid', paidAt: new Date().toISOString() })
  await settle(8)
  expect(told()).toEqual([0, 0, 1])
})

test('rows that could not be read again say so, for somebody who has paid may still stand there', async () => {
  let refuse = false
  const orders = starter.tables.orders!
  const view = mount(FigureDashboard as Component, () => ({}), {}, createFakeEngine({ ...starter, tables: { ...starter.tables, orders: { ...orders, item: (row) => { if (refuse) throw new Refusal('internal'); return orders.item!(row) } } } }, { latency: 0 }))
  await settle(8)
  const waiting = columns(view)[0]!
  const says = (words: string) => text(waiting)!.includes(words)
  const rows = () => waiting.querySelectorAll('.entry:not([data-rest], [data-all])').length
  expect([rows(), says('may be from before')]).toEqual([6, false])
  refuse = true
  const { store } = view.engine
  const paid = store.tables.orders.filter(order => order.status === 'open').sort((one, other) => one.dueAt!.localeCompare(other.dueAt!))[0]!
  store.update('orders', paid.id, { status: 'paid', paidAt: new Date().toISOString() })
  await settle(8)
  // What is not listed would be reckoned from rows and a sum of two moments.
  expect([rows(), says('may be from before'), says('more')]).toEqual([6, true, false])
  refuse = false
  waiting.querySelector<HTMLButtonElement>('[data-rest] button')!.click()
  await settle(8)
  expect([rows(), says('may be from before'), says('more orders')]).toEqual([6, false, true])
  expect(hrefs(waiting)).not.toContain(`/orders/${paid.id}`)
})

test('what is owed is told also when everything else could not be loaded', async () => {
  const no = () => { throw new Refusal('internal') }
  const orders = starter.tables.orders!
  const view = mount(FigureDashboard as Component, () => ({}), {}, createFakeEngine({ ...starter, tables: { ...starter.tables, orders: { ...orders, item: no } }, handlers: { ...starter.handlers, reads: { ...starter.handlers.reads, revenueYear: no, revenueByCustomer: no } } }, { latency: 0 }))
  await settle(8)
  const { late, lateTotal } = await getOrdersWaiting(clientOf(view))
  expect(text(view.root.querySelector('.late'))).toBe(`${late} orders are late, ${euro(lateTotal)} net`)
})

test('that there is no revenue is not said while nobody knows', async () => {
  let refuse = false
  const view = mount(FigureDashboard as Component, () => ({}), {}, worldWith('revenueYear', (read) => { if (refuse) throw new Refusal('internal'); return read() }))
  const { store } = view.engine
  const paid = store.tables.orders.find(order => order.status === 'paid')!
  for (const order of [...store.tables.orders]) if (order.status !== 'open') store.remove('orders', order.id)
  await settle(8)
  expect(text(view.root)).toContain('No revenue yet')
  refuse = true
  store.insert('orders', paid)
  await settle(8)
  expect(text(view.root)).not.toContain('No revenue yet')
  expect(view.root.querySelector('.lead [role="alert"], .lead button')).not.toBeNull()
})

test('the order one stands on is paid by somebody else: the next one takes the focus', async () => {
  const view = mount(FigureDashboard as Component)
  await settle(8)
  const links = () => [...columns(view)[0].querySelectorAll<HTMLAnchorElement>('.entry__name a[href^="/orders/"]')]
  const [first, second] = links()
  const next = second!.getAttribute('href')
  first!.focus()
  view.engine.store.update('orders', first!.getAttribute('href')!.split('/').at(-1)!, { status: 'paid', paidAt: new Date().toISOString() })
  await settle(8)
  await Bun.sleep(400)
  expect(document.activeElement!.getAttribute('href')).toBe(next)
})

test('what is late leads to all that is late, also to those that are not among the six', async () => {
  const view = mount(FigureDashboard as Component)
  await settle(8)
  const { late, lateTotal } = await getOrdersWaiting(clientOf(view))
  const link = columns(view)[0].querySelector<HTMLAnchorElement>('.late')!
  expect(late).toBeGreaterThan(6)
  expect(text(link)).toBe(`${late} orders are late, ${euro(lateTotal)} net`)
  const { tab, dueAt } = Object.fromEntries(new URL(link.href, 'http://x').searchParams)
  expect(tab).toBe('open')
  const { total } = await getOrders(clientOf(view), { filter: { where: { and: [{ field: 'status', op: 'eq', value: 'open' }, { field: 'dueAt', op: 'lte', value: dueAt!.slice(2) }] } }, limit: 1 })
  expect(total).toBe(late)
})

test('the sum of the account keeps all its parts with other digits and the currency behind it', async () => {
  // There are no words in Arabic: vue-i18n says so for each of them.
  const warned = spyOn(console, 'warn').mockImplementation(() => {})
  for (const [locale, digits] of [['de', /^[\d.]+,\d\d\s€$/], ['ar-EG-u-nu-arab', /[\u0660-\u0669]/]] as const) {
    const view = mount(defineComponent({
      setup() {
        useI18n({ useScope: 'global' }).locale.value = locale
        return () => h(FigureDashboard as Component, { arrange: 'account' })
      },
    }))
    await settle(8)
    const { total } = await getRevenueYear(clientOf(view))
    const sum = view.root.querySelector('.account__sum')!.textContent!
    expect(sum).toBe(formatCurrency(total, locale, 'EUR'))
    expect(sum).toMatch(digits)
    view.unmount()
  }
  warned.mockRestore()
})

test('the month that runs is told with its own link, and is not in the line', async () => {
  const view = mount(FigureDashboard as Component)
  sellToday(view)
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
  expect(hrefs(waiting.querySelector('.entries')!)).toEqual([...due.map(order => `/orders/${order.id}`), '/orders?tab=open'])
  expect(text(waiting)).toContain(`${sums.late} orders are late, ${euro(sums.lateTotal)} net`)
  // Whoever calls the late ones reads that there are more of them than stand here, and what they owe.
  expect(sums.late).toBeGreaterThan(6)
  expect(text(waiting)).toContain(`${sums.late - 6} more are late`)
  expect(text(waiting)).toContain(`${sums.orders - sums.late} more orders`)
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
  // Not of the month that runs, nor of the same one a year ago, with which there would be a year before.
  const month = new Date().getMonth()
  const kept = [store.tables.orders.find(order => order.status === 'shipped' && new Date(order.createdAt).getMonth() !== month), store.tables.orders.find(order => order.status === 'open')]
  for (const order of [...store.tables.orders]) if (!kept.includes(order)) store.remove('orders', order.id)
  await settle(8)
  const [waiting, largest] = columns(view)
  expect(waiting.querySelectorAll('.entry')).toHaveLength(1)
  expect(largest.querySelectorAll('.ui-bar-list__row')).toHaveLength(1)
  expect(text(view.root.querySelector('.ui-page-header a'))).toBe('1 paid order')
  // Nothing to be held against, and no contest among one month.
  expect(text(view.root.querySelector('.ui-chart__lead'))).not.toMatch(/twelve months|strongest/)
  // Nothing was ever paid, but somebody has to pay: that stays in sight.
  store.remove('orders', kept[0]!.id)
  await settle(8)
  const hidden = () => view.root.querySelector('.columns')!.getAttribute('style')?.includes('display: none') ?? false
  expect(text(view.root)).toContain('No revenue yet')
  expect(columns(view)).toHaveLength(1)
  expect(columns(view)[0].querySelectorAll('.entry')).toHaveLength(1)
  expect(hidden()).toBe(false)
  store.remove('orders', kept[1]!.id)
  await settle(8)
  expect(view.root.querySelector('.ui-chart')).toBeNull()
  expect(text(view.root)).toContain('No revenue yet')
  // It is said once.
  expect(hidden()).toBe(true)
  expect(text(view.root)).not.toMatch(/€0|0 paid/)
})

test('with orders, but none open, none waits', async () => {
  const view = mount(FigureDashboard as Component)
  for (const order of [...view.engine.store.tables.orders]) if (order.status === 'open') view.engine.store.remove('orders', order.id)
  await settle(8)
  expect(text(columns(view)[0])).toContain('No order waits for its payment')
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

test('without its sums the orders that wait stay, and one Retry brings the sums', async () => {
  let refuse = true
  const { reads } = starter.handlers
  const read = reads['ordersWaiting']!
  const ordersWaiting: typeof read = (...given) => {
    if (refuse) throw new Refusal('internal')
    return read(...given)
  }
  const { root } = mount(FigureDashboard as Component, () => ({}), {}, createFakeEngine({ ...starter, handlers: { ...starter.handlers, reads: { ...reads, ordersWaiting } } }, { latency: 0 }))
  await settle(8)
  const waiting = root.querySelector<HTMLElement>('.columns > :first-child')!
  expect(waiting.querySelectorAll('.entry')).toHaveLength(7)
  expect(text(waiting)).toContain('The sum could not be loaded')
  refuse = false
  waiting.querySelector<HTMLButtonElement>('button')!.click()
  await settle(8)
  expect(text(waiting)).not.toContain('could not')
  expect(waiting.querySelector('[data-all]')).not.toBeNull()
})

const Account = defineComponent({ setup: () => () => h(FigureDashboard as Component, { arrange: 'account' }) })
const cells = (row: Element) => [...row.querySelectorAll('td, th')].map(cell => text(cell))

test('as an account: a line for each month, held against the year before, and the figure is their sum', async () => {
  const view = mount(Account)
  sellToday(view)
  // One month brings less than the year before: orders of it are cancelled until it does.
  const { store } = view.engine
  const second = async () => (await getRevenueYear(clientOf(view))).months[1]!
  const { from, to } = await second()
  for (const { id } of store.tables.orders.filter(({ createdAt }) => createdAt.slice(0, 10) >= from && createdAt.slice(0, 10) <= to)) {
    const { revenue, before } = await second()
    if (revenue < before!) break
    store.update('orders', id, { status: 'cancelled' })
  }
  await settle(8)
  const year = await getRevenueYear(clientOf(view))
  const change = (now: number, then: number) => formatCurrency((Math.round(now * 100) - Math.round(then * 100)) / 100, 'en', 'EUR', { signDisplay: 'exceptZero' })
  expect(view.root.querySelector('.ui-chart')).toBeNull()
  const rows = [...view.root.querySelectorAll('.account tbody tr')]
  // A phone has no column for the change: it stands behind the amount there, and nowhere else.
  expect(rows.map(row => cells(row).slice(1))).toEqual(year.months.map(month => [String(month.orders), euro(month.before!), change(month.revenue, month.before!), `${euro(month.revenue)}Change ${change(month.revenue, month.before!)}`]))
  // Whoever adds the column up comes to the figure under it.
  expect(year.months.reduce((sum, month) => sum + Math.round(month.revenue * 100), 0)).toBe(Math.round(year.total * 100))
  const foot = view.root.querySelector('.account tfoot tr, .account .ui-table__foot tr')!
  expect(cells(foot).slice(1)).toEqual([String(year.orders), euro(year.before!), change(year.total, year.before!), euro(year.total)])
  // On a phone the figure leads, for the sum stands under twelve lines.
  expect(text(view.root.querySelector('.account__lead'))).toBe(`${euro(year.total)}${change(year.total, year.before!)} on the year before`)
  expect(decodeURIComponent(hrefs(rows[0]!)[0]!)).toBe(`/orders?status=paid,shipped&t=${year.months[0]!.from}..${year.months[0]!.to}`)
  const less = [...year.months.map(month => change(month.revenue, month.before!)), change(year.total, year.before!)].filter(said => said.startsWith('-'))
  expect(less.length).toBeGreaterThan(0)
  expect([...view.root.querySelectorAll('.account [data-less]:not(small)')].map(cell => text(cell))).toEqual(less)
  // The month that runs is no line of it.
  expect(text(view.root.querySelector('.now'))).toContain(euro(year.running.revenue))
  expect(text(view.root.querySelector('.says'))).toContain('in the twelve months before.')
})

test('as an account: without a year before it has no column for one', async () => {
  const { reads } = starter.handlers
  const read = reads['revenueYear']!
  const revenueYear: typeof read = (...given) => {
    const year = read(...given) as Awaited<ReturnType<typeof getRevenueYear>>
    return { ...year, before: null, months: year.months.map(month => ({ ...month, before: null })) }
  }
  const { root } = mount(Account, () => ({}), {}, createFakeEngine({ ...starter, handlers: { ...starter.handlers, reads: { ...reads, revenueYear } } }, { latency: 0 }))
  await settle(8)
  expect(cells(root.querySelector('.account thead tr')!)).toEqual(['Month', 'Orders', 'Revenue'])
  expect(cells(root.querySelector('.account tbody tr')!)).toHaveLength(3)
  expect(text(root.querySelector('.says'))).not.toContain('twelve months before')
})

test('as an account: it fails alone with its own Retry, and with everything else only once', async () => {
  let refuse = true
  const { reads } = starter.handlers
  const read = reads['revenueYear']!
  const revenueYear: typeof read = (...given) => {
    if (refuse) throw new Refusal('internal')
    return read(...given)
  }
  const { root } = mount(Account, () => ({}), {}, createFakeEngine({ ...starter, handlers: { ...starter.handlers, reads: { ...reads, revenueYear } } }, { latency: 0 }))
  await settle(8)
  expect(retries(root)).toHaveLength(1)
  expect(root.querySelector('.account')!.contains(retries(root)[0]!)).toBe(true)
  refuse = false
  retries(root)[0]!.click()
  await settle(8)
  expect(root.querySelectorAll('.account tbody tr')).toHaveLength(12)
  const all = mount(Account)
  all.engine.show('error')
  await settle(8)
  expect(retries(all.root)).toHaveLength(1)
  expect(all.root.querySelector('.account')).toBeNull()
})
