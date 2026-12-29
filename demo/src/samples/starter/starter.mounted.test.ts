// The starter application against its own tables: what stands on one page is worked out here a
// second time from the rows, and is the same on every other page that shows it.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import type { Order, Shown, Tables } from '../../fake/data'
import { settle, until } from '../../../../scripts/test/mount'
import { formatCurrency, formatDate } from '../../../../ui/format'
import { resolveTarget } from '../../../../ui/agent/types'
import { openSample, type OpenSample } from '../testing'
import { amounts } from './orders'

type Open = OpenSample<Tables, Shown>
const open = (path: string, options: Parameters<typeof openSample>[2] = {}): Promise<Open> => openSample<Tables, Shown>('starter', path, options)
const text = (root: ParentNode, selector: string): string => (root.querySelector(selector)?.textContent ?? '').replace(/\s+/g, ' ').trim()
const texts = (root: ParentNode, selector: string): string[] => [...root.querySelectorAll(selector)].map((element) => (element.textContent ?? '').replace(/\s+/g, ' ').trim())
const euro = (value: number): string => formatCurrency(value, 'en', 'EUR')
/** Added in cents, as the page must not depend on the order of the rows. */
const sum = (orders: readonly { lines?: { quantity: number; price: number }[] }[]): number => orders.reduce((all, order) => all + (order.lines ?? []).reduce((total, line) => total + line.quantity * Math.round(line.price * 100), 0), 0) / 100
const button = (root: ParentNode, name: string | RegExp): HTMLButtonElement => [...root.querySelectorAll('button')].find((each) => (typeof name === 'string' ? each.textContent?.trim() === name : name.test(each.getAttribute('aria-label') ?? each.textContent ?? '')))!
/** Vue drops an event of the millisecond its listener was attached in. */
async function press(element: HTMLElement | null | undefined): Promise<void> {
  expect(element).toBeTruthy()
  await new Promise((resolve) => setTimeout(resolve, 2))
  element!.click()
  await settle(8)
}

const write = async (scope: ParentNode, selector: string, value: string): Promise<void> => {
  const input = scope.querySelector<HTMLInputElement>(selector)!
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(2)
}

describe('the orders list', () => {
  test('counts and sums what is in the tables, in the tabs, at the foot and in the navigation', async () => {
    const { root, engine, go } = await open('/orders')
    const { orders } = engine.store.tables
    const count = (status?: string): number => orders.filter((order) => status === undefined || order.status === status).length
    expect(texts(root, '[data-page="orders.list"] nav a').map((tab) => Number(/\d+$/.exec(tab)![0]))).toEqual([count(), count('draft'), count('open'), count('paid'), count('shipped'), count('cancelled')])
    const waiting = orders.filter((order) => order.status === 'open')
    const late = waiting.filter((order) => new Date(order.dueAt!).getTime() < engine.context.clock.now())
    expect(late.length).toBeGreaterThan(0)
    // What waits for one of us: the number says it, and so does its name.
    expect(text(root, '.ui-app-shell__nav a[href="/orders"]')).toBe(`Orders${late.length}${late.length} late`)
    // How many are late is the number in the navigation. What is still to come in is said over every step; beside the orders that wait the foot has the amounts, and the head counts.
    const head = (): string | undefined => text(root, '.ui-page-header__subtitle')
    expect(head()).toBe(`${euro(sum(waiting))} net is still to come in, ${euro(sum(late))} of it is late (${late.length} orders).`)
    await go('/orders?tab=paid')
    expect(head()).toBe(`${euro(sum(waiting))} net is still to come in, ${euro(sum(late))} of it is late (${late.length} orders).`)
    await go('/orders?tab=open')
    expect(head()).toBe(`${late.length} orders are late.`)
    // Beside the net amounts what a transfer has: the VAT comes on top, and what is late of it counts the same way.
    const shown = engine.context.rows('orders').filter(({ status }) => status === 'open')
    const toPay = (rows: typeof shown): string => euro(rows.reduce((cents, { total, vat }) => cents + Math.round((total + vat) * 100), 0) / 100)
    expect(text(root, 'tfoot')).toEndWith(`${euro(sum(waiting))}${toPay(shown)}${toPay(shown.filter((order) => order.late))} of it late`)
  })

  test('the head speaks of the rows below it: a filter counts there, too', async () => {
    const { root, engine, go } = await open('/orders?tab=open')
    const waiting = engine.context.rows('orders').filter(({ status }) => status === 'open')
    const intime = waiting.find((order) => !order.late && !waiting.some((other) => other.late && other.customerId === order.customerId))!
    const late = waiting.find((order) => order.late && waiting.filter(({ customerId }) => customerId === order.customerId).length === 1)!
    const head = (): string => text(root, '.ui-page-header__subtitle')
    await go(`/orders?tab=open&customerId=${intime.customerId}`)
    expect(head()).toBe('No order is late.')
    await go(`/orders?tab=open&customerId=${late.customerId}`)
    expect(head()).toBe('One order is late.')
    // Over all steps the sentence and its link are about the same rows, too.
    await go(`/orders?customerId=${late.customerId}`)
    expect(head()).toBe(`${euro(late.total)} net is still to come in, ${euro(late.total)} of it is late (one order).`)
    expect(root.querySelector('.ui-page-header__subtitle a')!.getAttribute('href')).toBe(`/orders?customerId=${late.customerId}&tab=open`)
    await go('/orders?search=nobody-is-called-that')
    await until(() => head() === '')
    expect(head()).toBe('')
  })

  test('a sum of other rows does not stand under these', async () => {
    const { root, engine, go } = await open('/orders?tab=open')
    const waiting = engine.context.rows('orders').filter(({ status }) => status === 'open')
    const { customerId } = waiting.find((order) => waiting.filter((other) => other.customerId === order.customerId).length === 1)!
    const all = euro(waiting.reduce((cents, { total }) => cents + Math.round(total * 100), 0) / 100)
    expect(text(root, 'tfoot')).toContain(all)
    const rows = (): number => root.querySelectorAll('tbody [data-key]').length
    const seen: boolean[] = []
    const watching = new MutationObserver(() => seen.push(rows() > 1 === text(root, 'tfoot').includes(all)))
    watching.observe(root, { childList: true, characterData: true, subtree: true })
    await go(`/orders?tab=open&customerId=${customerId}`)
    await until(() => rows() === 1)
    await settle(4)
    watching.disconnect()
    expect(seen.length).toBeGreaterThan(0)
    expect(seen).not.toContain(false)
  })

  test('the ticked orders say what they come to with the VAT, as a transfer does', async () => {
    const { root, engine } = await open('/orders?tab=open')
    const picked = [...root.querySelectorAll<HTMLElement>('tbody tr')].slice(0, 2)
    for (const row of picked) {
      row.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click()
      await settle(4)
    }
    const gross = picked.reduce((cents, row) => { const { total, vat } = engine.context.shown('orders', row.dataset['key']!); return cents + Math.round((total + vat) * 100) }, 0) / 100
    expect(text(root, '.ui-table__bar')).toContain(`${euro(gross)} to pay`)
  })

  test('of the paid orders those of somebody on hold stay, and the others are shipped', async () => {
    const { root, engine, go } = await open('/')
    const held = engine.context.rows('orders').find((order) => order.held && order.status === 'open')!
    engine.store.update('orders', held.id, { status: 'paid', paidAt: engine.context.now() })
    const others = engine.context.rows('orders').filter((order) => order.status === 'paid' && !order.held)
    await go('/orders?tab=paid')
    root.querySelector<HTMLInputElement>('thead input[type="checkbox"]')!.click()
    await settle(4)
    expect(text(root, '.ui-table__bar')).toContain('One stays: its customer is on hold')
    await press(root.querySelector<HTMLElement>('.ui-page [data-action="shipOrders"]'))
    await settle(8)
    expect([others.map(({ id }) => engine.context.get('orders', id).status), engine.context.get('orders', held.id).status]).toEqual([others.map(() => 'shipped'), 'paid'])
    // Alone there is nothing to ship.
    expect(root.querySelector('.ui-page [data-action="shipOrders"]')!.matches(':disabled, [aria-disabled="true"]')).toBe(true)
  })

  test('an order that is held stays held when a search takes its row away', async () => {
    const { root, engine, go } = await open('/')
    const held = engine.context.rows('orders').find((order) => order.held && order.status === 'open')!
    engine.store.update('orders', held.id, { status: 'paid', paidAt: engine.context.now() })
    const others = engine.context.rows('orders').filter((order) => order.status === 'paid' && !order.held)
    await go('/orders?tab=paid')
    root.querySelector<HTMLInputElement>('thead input[type="checkbox"]')!.click()
    await settle(4)
    await go(`/orders?tab=paid&search=${others[0]!.number}`)
    await until(() => root.querySelectorAll('tbody tr').length === 1)
    expect(text(root, '.ui-table__bar')).toContain('One stays: its customer is on hold')
    await press(root.querySelector<HTMLElement>('.ui-page [data-action="shipOrders"]'))
    await settle(8)
    expect([others.map(({ id }) => engine.context.get('orders', id).status), engine.context.get('orders', held.id).status]).toEqual([others.map(() => 'shipped'), 'paid'])
  })

  test('nobody reads that everything is paid of orders that nobody was asked to pay', async () => {
    const { root, engine, go } = await open('/')
    const [draft, shipped] = (['draft', 'shipped'] as const).map((status) => engine.context.rows('orders').find((order) => order.status === status)!)
    await go(`/orders?search=${draft!.number}`)
    await until(() => root.querySelectorAll('tbody tr').length === 1)
    expect(text(root, '.ui-page-header__subtitle')).toBe('')
    await go(`/orders?search=${shipped!.number}`)
    await until(() => text(root, '.ui-page-header__subtitle') !== '')
    expect(text(root, '.ui-page-header__subtitle')).toBe('Everything is paid.')
  })

  test('the link of a row says whose order it is and which, also where only the name is seen', async () => {
    const { root, engine } = await open('/orders')
    const row = root.querySelector<HTMLElement>('tbody tr')!
    const { number, customerName } = engine.context.shown('orders', row.dataset['key']!)
    expect(row.querySelector('a')!.textContent!.trim()).toBe(`${customerName} ${number}`)
    expect(row.querySelector('a .told')!.textContent).toBe(number)
  })

  test('the rows name their customer until all of them are of the one that was chosen', async () => {
    const { root, engine, go } = await open('/orders')
    const names = (): string[] => texts(root, 'thead th')
    expect(names()).toContain('Customer')
    engine.show('slow')
    await go('/orders?customerId=cus-006')
    expect(new Set([...root.querySelectorAll<HTMLElement>('tbody tr')].map((row) => engine.context.get('orders', row.dataset['key']!).customerId)).size).toBeGreaterThan(1)
    expect(names()).toContain('Customer')
    engine.show('normal')
    await go('/orders?customerId=cus-007')
    await until(() => !names().includes('Customer'))
    expect(root.querySelectorAll('tbody tr').length).toBeGreaterThan(0)
  })

  test('what is ticked while others are being paid stays ticked', async () => {
    const { root, engine } = await open('/orders?tab=open')
    const boxes = (): HTMLInputElement[] => [...root.querySelectorAll<HTMLInputElement>('tbody input[type="checkbox"]')]
    const keys = [...root.querySelectorAll<HTMLElement>('tbody tr')].map((row) => row.dataset['key']!)
    const { number } = engine.context.get('orders', keys[0]!)
    boxes()[0]!.click()
    await settle(4)
    root.querySelector<HTMLElement>('.ui-page [data-action="payOrders"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))
    boxes()[1]!.click()
    await settle(12)
    expect(engine.context.get('orders', keys[0]!).status).toBe('paid')
    expect(engine.context.get('orders', keys[1]!).status).toBe('open')
    expect([...root.querySelectorAll<HTMLElement>('tbody tr')].filter((row) => row.querySelector<HTMLInputElement>('input[type="checkbox"]')!.checked).map((row) => row.dataset['key'])).toEqual([keys[1]!])
    expect([...document.querySelectorAll('.ui-toast')].map((each) => each.textContent).join()).toContain(`Order ${number} marked as paid`)
  })

  test('has no sum under all of them, for drafts, what was cancelled and what was paid come to nothing together; the sentence leads to those that wait', async () => {
    const { root } = await open('/orders')
    expect([text(root, 'tfoot').includes('€'), root.querySelector('.ui-page-header__subtitle a')!.getAttribute('href')]).toEqual([false, '/orders?tab=open'])
  })

  test('takes a new order: whose it is, what they had last time first and filled in, and on at its own page, where it is confirmed', async () => {
    const { root, engine, router } = await open('/orders?tab=paid')
    const { orders, customers } = engine.store.tables
    const count = orders.length
    const customer = customers.find((each) => each.name === 'Boulangerie Mirabelle')!
    const last = orders.filter((order) => order.customerId === customer.id).sort((one, other) => (one.createdAt < other.createdAt ? 1 : -1))[0]!
    await press(root.querySelector<HTMLElement>('.ui-page-header [data-action="createOrder"]'))
    const sheet = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1)!
    const field = sheet.querySelector<HTMLInputElement>('[name="customerId"]')!
    field.focus()
    field.value = 'mirab'
    field.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve, 400))
    await settle(8)
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await settle(12)
    expect(field.value).toBe(customer.name)
    const amounts = [...sheet.querySelectorAll<HTMLInputElement>('li input')].slice(0, last.lines.length + 1).map((input) => [input.name, input.value])
    expect(new Map(amounts.slice(0, -1) as [string, string][])).toEqual(new Map(last.lines.map(({ article, quantity }) => [article, String(quantity)])))
    expect(amounts.at(-1)![1]).toBe('')
    sheet.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    for (let rounds = 0; rounds < 40 && router.currentRoute.value.name !== 'orders.detail'; rounds++) await settle(4)
    await settle(8)
    expect(orders).toHaveLength(count + 1)
    expect(router.currentRoute.value.fullPath).toBe(`/orders/${orders.find((order) => order.customerId === customer.id && order.status === 'draft')!.id}`)
    expect(text(root, '.ui-page-header [data-variant="primary"]')).toBe('Confirm order')
  })

  test('a link from a customer shows that customer\'s orders, and they add up to the revenue on the customer\'s record', async () => {
    const { root, engine, go } = await open('/customers')
    const { orders } = engine.store.tables
    const customer = engine.context.rows('customers').find((each) => each.name === 'Kontor Deichgraben Coworking')!
    const own = orders.filter((order) => order.customerId === customer.id)
    await go(`/orders?customerId=${customer.id}`)
    // The name stands in the filter, not in every row.
    expect(root.querySelector('[data-facet="customerId"]')?.textContent).toContain(customer.name)
    expect(texts(root, 'thead th')).not.toContain('Customer')
    expect(texts(root, 'tbody th').map((number) => own.some((order) => order.number === number))).toEqual(Array.from({ length: Math.min(25, own.length) }, () => true))
    expect(texts(root, '[data-page="orders.list"] nav a')[0]).toEndWith(String(own.length))
    expect(customer.revenue).toBe(sum(own.filter((order) => order.status === 'paid' || order.status === 'shipped')))
  })

  test('and the list of customers hold as many as the sentence of the start page says that leads there', async () => {
    const { root, go } = await open('/', { look: 'soft' })
    const links = (): HTMLAnchorElement[] => [...root.querySelectorAll<HTMLAnchorElement>('main .says__so')]
    for (let rounds = 0; rounds < 40 && links().length < 5; rounds++) await settle(4) // the start page is loaded on its own
    const sentences = links().filter((link) => /^\d/.test(link.textContent!)).slice(0, 3).map((link) => ({ says: Number(/^\d+/.exec(link.textContent!)![0]), to: link.getAttribute('href')! }))
    expect(sentences.map(({ to }) => to)).toEqual(['/orders?tab=paid', '/orders?createdAt=thisMonth', '/customers?createdAt=thisMonth'])
    for (const { says, to } of sentences) {
      await go(to)
      const tab = (): string => text(root, '[data-page$=".list"] nav a[aria-current]')
      for (let rounds = 0; rounds < 40 && tab() === ''; rounds++) await settle(4)
      expect(`${to} ${/\d+$/.exec(tab())?.[0]}`).toBe(`${to} ${says}`)
    }
  })

  test('ends with the sum of every order in it, which is the figure of the start page whose link was followed', async () => {
    const { root, engine, go } = await open('/', { look: 'ledger' })
    for (let rounds = 0; rounds < 40 && root.querySelector('.ui-bar-list__row a') === null; rounds++) await settle(4) // the start page is loaded on its own
    const row = root.querySelector<HTMLElement>('.ui-bar-list__row')!
    const [link, figure] = [row.querySelector('a')!.getAttribute('href')!, text(row, '.ui-bar-list__value')]
    await go(link)
    expect(root.querySelectorAll('tbody tr').length).toBeGreaterThan(5)
    expect(text(root, 'tfoot')).toContain(figure)
    await go('/orders?tab=cancelled')
    for (let rounds = 0; rounds < 40 && root.querySelector('tfoot') === null; rounds++) await settle(4)
    const cancelled = engine.store.tables.orders.filter((order) => order.status === 'cancelled')
    expect(text(root, 'tfoot')).toContain(euro(sum(cancelled)))
  })

  test('has a period of a start page as its filter "Placed"', async () => {
    const { root, router, go } = await open('/')
    await go('/orders?t=thisMonth')
    expect(router.currentRoute.value.fullPath).toBe('/orders?createdAt=thisMonth')
    expect(root.querySelector('[data-facet="createdAt"]')?.textContent).toContain('Placed this month')
    // The way to the filter does not take the place of the page one came from.
    router.back()
    await settle(8)
    expect(router.currentRoute.value.path).toBe('/')
  })

  test('where the room is narrow a day goes without its year, but not one of last year\'s summer', async () => {
    const { root, go } = await open('/orders')
    expect(texts(root, 'tbody .short')[0]).toMatch(/^\d{1,2} [A-Z][a-z]{2}$/)
    await go('/orders?tab=shipped&sort=shippedAt')
    expect(texts(root, 'tbody .short')[0]).toMatch(/^\d{1,2} [A-Z][a-z]{2} \d{4}$/)
  })

  test('marks the chosen orders as paid, and takes it back', async () => {
    const { root, engine } = await open('/orders?tab=open')
    const waiting = (): number => engine.store.tables.orders.filter((order) => order.status === 'open').length
    const before = waiting()
    const late = engine.context.rows('orders').filter((order) => order.late).length
    // The one that is late the longest stands first.
    const oldest = engine.store.tables.orders.filter((order) => order.status === 'open').sort((left, right) => left.dueAt!.localeCompare(right.dueAt!))[0]!
    expect(text(root, 'tbody tr')).toContain(oldest.number)
    for (const box of [...root.querySelectorAll<HTMLInputElement>('tbody input[type="checkbox"]')].slice(0, 3)) await press(box)
    await press(root.querySelector<HTMLButtonElement>('[data-action="payOrders"]'))
    expect(waiting()).toBe(before - 3)
    expect(document.body.textContent).toContain('3 orders marked as paid')
    expect(text(root, '.ui-app-shell__nav a[href="/orders"] .ui-nav-entry__count')).toBe(String(late - 3))
    await press(button(document, 'Undo'))
    expect(waiting()).toBe(before)
    expect(text(root, 'tbody tr')).toContain(oldest.number)
    // The keys do it again, as one step.
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'y', code: 'KeyY', ctrlKey: true, bubbles: true, cancelable: true }))
    await settle(8)
    expect(waiting()).toBe(before - 3)
  })
})

describe('an order beside the list', () => {
  const own = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
  beforeAll(() => { Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => 1100 }) })
  afterAll(() => { Object.defineProperty(Element.prototype, 'clientWidth', own) })

  test('a press on a row shows it with its articles, and its next step is done there, once', async () => {
    const { root, engine, router } = await open('/orders?tab=open')
    const row = [...root.querySelectorAll<HTMLElement>('tbody tr')].find((each) => !engine.context.rows('orders').find(({ id }) => id === each.dataset['key'])!.held)!
    await press(row.querySelector<HTMLElement>('td:nth-of-type(3)'))
    const order = engine.context.get('orders', row.dataset['key']!)
    const beside = (): HTMLElement => root.querySelector<HTMLElement>('aside')!
    expect(router.currentRoute.value.query['item']).toBe(order.id)
    expect(text(beside(), 'h2')).toBe(`Order ${order.number}`)
    expect(texts(beside(), 'tbody tr')).toHaveLength(order.lines!.length)
    // The menus of the rows give their room to the names while it is open.
    expect(root.querySelector('tbody .ui-table__actions')).toBeNull()

    const pay = beside().querySelector<HTMLButtonElement>('[data-action="payOrders"]')
    await press(pay)
    expect(engine.context.get('orders', order.id).status).toBe('paid')
    // "Mark as shipped" stands there now: the second half of a double click is not meant for it.
    await press(beside().querySelector<HTMLButtonElement>('[data-action="shipOrders"]'))
    expect(engine.context.get('orders', order.id).status).toBe('paid')
  })
})

describe('the order record', () => {
  test('its lines, net, tax and gross are what the server adds up, for every order there is', async () => {
    const { engine } = await open('/')
    const context = engine.context
    for (const order of context.rows('orders')) {
      const { net, taxes, gross } = amounts(order.lines ?? [])
      expect(net).toBe(order.total)
      expect(Math.round(taxes.reduce((all, { tax }) => all + tax, 0) * 100) / 100).toBe(order.vat)
      expect(gross).toBe(Math.round((order.total + order.vat) * 100) / 100)
    }
  })

  test('shows them, goes one step on, and every place that counts follows', async () => {
    const { root, engine, go } = await open('/')
    const order = engine.context.rows('orders').find((each) => each.late && !each.held && each.vat > 0)! as Order
    await go(`/orders/${order.id}`)
    expect(document.title).toBe(`Order ${order.number} - Ostermoor Coffee`)
    expect(text(root, '.ui-page-header__subtitle')).toBe(`${euro(order.total + order.vat)} from ${order.customerName}`)
    expect(texts(root, 'tbody tr')).toHaveLength(order.lines!.length)
    expect(text(root, 'tfoot')).toContain(euro(order.total))
    expect(text(root, 'tfoot .gross')).toContain(euro(order.total + order.vat))
    expect(text(root, '[aria-current="step"]')).toMatch(/Payment due.+, \d+ days late/)
    // The area stays marked on its records.
    expect(root.querySelector('.ui-app-shell__nav [aria-current]')?.textContent).toContain('Orders')

    const revenue = (): number => engine.context.rows('customers').find((customer) => customer.id === order.customerId)!.revenue
    const before = revenue()
    await press(root.querySelector<HTMLButtonElement>('[data-action="payOrders"]'))
    expect(text(root, '[aria-current="step"]')).toStartWith('To ship')
    expect(Math.round((revenue() - before) * 100) / 100).toBe(order.total)
    // The second half of a double press is not meant for the next step, on the bar that stays no more than on the header.
    await press(root.querySelector<HTMLButtonElement>('.ui-page-bar [data-action="shipOrders"]'))
    expect(text(root, '[aria-current="step"]')).toStartWith('To ship')
    await new Promise((resolve) => setTimeout(resolve, 550))
    await press(root.querySelector<HTMLButtonElement>('.ui-page-header [data-action="shipOrders"]'))
    expect(root.querySelector('[aria-current="step"]')).toBeNull()
    expect(root.querySelector('.ui-page-header [data-action]')).toBeNull()
  })

  test('says the day of every step it has taken', async () => {
    const { root, engine, go } = await open('/')
    const order = engine.context.rows('orders').find((each) => each.status === 'shipped')! as Order
    await go(`/orders/${order.id}`)
    const day = (at: string | null) => formatDate(at!, 'en-GB')
    expect(texts(root, '.ui-steps li').map((step) => step.replace(/ ?\(.*\)$/, ''))).toEqual([order.createdAt, order.confirmedAt, order.paidAt, order.shippedAt].map((at, step) => expect.stringMatching(new RegExp(`^${['Placed', 'Confirmed', 'Paid', 'Shipped'][step]!}.*${day(at)}`))))
  })

  test('a late one has a reminder: a mail to the customer with what is to be paid, and only as long as it is late', async () => {
    const { root, engine, go } = await open('/')
    const order = engine.context.rows('orders').find((each) => each.late && each.vat > 0)! as Order
    await go(`/orders/${order.id}`)
    const opened: string[] = []
    const click = HTMLAnchorElement.prototype.click
    HTMLAnchorElement.prototype.click = function () { opened.push(this.href) }
    try {
      await press(button(root, 'Write a reminder'))
    } finally {
      HTMLAnchorElement.prototype.click = click
    }
    const mail = new URL(opened[0]!)
    const { email, contact } = engine.context.get('customers', order.customerId)
    expect([mail.protocol, mail.pathname, mail.searchParams.get('subject')]).toEqual(['mailto:', email, `Payment for order ${order.number}`])
    for (const part of [contact, euro(Math.round((order.total + order.vat) * 100) / 100), formatDate(order.dueAt!, 'en-GB')]) expect(mail.searchParams.get('body')).toContain(part)
    await press(root.querySelector<HTMLButtonElement>('[data-action="payOrders"]'))
    expect(button(root, 'Write a reminder')).toBeUndefined()
  })

  test('nobody is reminded of what was paid while the mail was made ready', async () => {
    const { root, engine, go } = await open('/')
    const order = engine.context.rows('orders').find((each) => each.late)!
    await go(`/orders/${order.id}`)
    const opened: string[] = []
    const click = HTMLAnchorElement.prototype.click
    HTMLAnchorElement.prototype.click = function () { opened.push(this.href) }
    try {
      button(root, 'Write a reminder')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))
      engine.store.update('orders', order.id, { status: 'paid', paidAt: engine.context.now() })
      await settle(12)
    } finally {
      HTMLAnchorElement.prototype.click = click
    }
    expect([opened, [...document.querySelectorAll('.ui-toast')].map((each) => each.textContent).join()]).toEqual([[], expect.stringContaining(`Order ${order.number} is not late any more.`)])
  })

  test('says where the parcel went, also after the customer has moved; until then where they are', async () => {
    const { root, engine, go } = await open('/')
    const [shipped, paid] = (['shipped', 'paid'] as const).map((status) => engine.context.rows('orders').filter((each) => each.status === status && !each.held).at(-1)!) as [Order, Order]
    for (const { customerId } of [shipped, paid]) engine.store.update('customers', customerId, { street: 'Neue Gasse 1' })
    await go(`/orders/${shipped.id}`)
    expect([text(root, '.columns').includes('Shipped to'), text(root, '.columns').includes('Neue Gasse 1'), text(root, '.columns').includes(shipped.shippedTo!.street)]).toEqual([true, false, true])
    await go(`/orders/${paid.id}`)
    expect([text(root, '.columns').includes('Shipped to'), text(root, '.columns').includes('Neue Gasse 1')]).toEqual([false, true])
    await press(root.querySelector<HTMLElement>('[data-action="shipOrders"]'))
    expect(engine.context.get('orders', paid.id).shippedTo).toMatchObject({ street: 'Neue Gasse 1' })
  })

  test('a list that comes back brings its numbers along', async () => {
    const { root, engine, go } = await open('/')
    engine.show('error')
    await go('/orders?tab=open')
    await until(() => Boolean(button(root, 'Retry')))
    engine.show('normal')
    await press(button(root, 'Retry'))
    await until(() => text(root, '.ui-page-header__subtitle').includes('late'))
    expect(texts(root, '[role="tab"], .ui-tabs a').join(' ')).toMatch(/Unpaid\s?\d/)
  })

  test('one that does not come does not stand there with the number of the one before', async () => {
    const { root, engine, go } = await open('/orders/ord-0614')
    expect(text(root, 'h1')).toBe('Order SO-10614')
    engine.show('error')
    await go('/orders/ord-0613')
    await until(() => Boolean(button(root, 'Retry')))
    expect([text(root, 'h1'), text(root, '.ui-page-header').includes('€'), root.querySelector('[data-action="payOrders"]')]).toEqual(['Order', false, null])
    engine.show('normal')
  })

  test('says where the parcel went also when the customer cannot be read', async () => {
    const { root, engine, go } = await open('/')
    const shipped = engine.context.rows('orders').find((each) => each.status === 'shipped')!
    engine.store.remove('customers', shipped.customerId)
    await go(`/orders/${shipped.id}`)
    await until(() => Boolean(button(root, 'Retry')))
    expect(text(root, '.columns')).toContain(shipped.shippedTo!.street)
  })

  test('a draft has a total, and nothing to pay yet', async () => {
    const { root, engine, go } = await open('/')
    await go(`/orders/${engine.context.rows('orders').find((each) => each.status === 'draft')!.id}`)
    expect(text(root, 'tfoot .gross')).toStartWith('Total')
    await press(root.querySelector<HTMLElement>('[data-action="confirmOrder"]'))
    expect(text(root, 'tfoot .gross')).toStartWith('To pay')
  })

  test('is not cancelled while it is on its way to the next step, nor sent there twice', async () => {
    const { root, engine, go } = await open('/')
    const [order, other] = engine.context.rows('orders').filter((each) => each.status === 'open')
    await go(`/orders/${order!.id}`)
    engine.show('slow')
    await press(root.querySelector<HTMLElement>('[data-action="payOrders"]'))
    expect(root.querySelector('[data-action="cancelOrder"]')!.matches(':disabled, [aria-disabled="true"]')).toBe(true)
    engine.show('normal')
    await until(() => engine.context.get('orders', order!.id).status === 'paid')
    await go('/orders?tab=open')
    engine.show('slow')
    const pay = (): HTMLElement => root.querySelector<HTMLElement>(`tbody tr[data-key="${other!.id}"] [role="menuitem"][data-action="payOrders"]`)!
    await press(pay())
    expect(pay().getAttribute('aria-disabled')).toBe('true')
    engine.show('normal')
  })

  test('one that was not cancelled after all says so where the person is by then', async () => {
    const { root, engine, go } = await open('/')
    const order = engine.context.rows('orders').find((each) => each.status === 'open')!
    await go(`/orders/${order.id}`)
    await press(button(root, 'Cancel order'))
    const dialog = document.querySelector<HTMLDialogElement>('dialog[open]')!
    await write(dialog, 'textarea', 'Ordered twice.')
    // Somebody ships it a moment earlier.
    engine.store.update('orders', order.id, { status: 'shipped' })
    dialog.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    void go('/orders')
    await until(() => [...document.querySelectorAll('.ui-toast')].some((each) => each.textContent!.includes(`Order ${order.number} was not cancelled`)))
    expect(engine.context.get('orders', order.id).status).toBe('shipped')
  })

  test('is not cancelled without a reason', async () => {
    const { root, engine, go } = await open('/')
    const order = engine.context.rows('orders').find((each) => each.status === 'open')!
    await go(`/orders/${order.id}`)
    await press(button(root, 'Cancel order'))
    const status = (): string => engine.context.get('orders', order.id).status
    const form = document.querySelector<HTMLFormElement>('dialog[open] form')!
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await settle(4)
    expect(status()).toBe('open')
    expect(form.textContent).toContain('Say why')
  })
})

describe('the start pages', () => {
  test.each([['paper', '.ui-chart__figure', 0], ['ledger', '.account__sum', 2]] as const)('in %s say what the months in the tables add up to', async (look, figure, digits) => {
    const { root, engine } = await open('/', { look })
    const now = new Date(engine.context.clock.now())
    const from = new Date(now.getFullYear(), now.getMonth() - 12, 1)
    const to = new Date(now.getFullYear(), now.getMonth(), 1)
    const year = engine.store.tables.orders.filter((order) => (order.status === 'paid' || order.status === 'shipped') && new Date(order.createdAt) >= from && new Date(order.createdAt) < to)
    expect(text(root, figure)).toBe(formatCurrency(sum(year), 'en', 'EUR', { minimumFractionDigits: digits, maximumFractionDigits: digits }))
  })

  test('the leading figure of the neutral look opens the list of the orders it counts, and so does the bar beside it', async () => {
    const { root, router, go } = await open('/')
    for (const which of ['.placed__way a', '.placed__rows']) {
      await go('/')
      const link = root.querySelector<HTMLAnchorElement>(which)!
      const count = /\d+/.exec(text(root, which))![0]
      expect(Number(count)).toBeGreaterThan(5)
      await go(link.getAttribute('href')!)
      expect(router.currentRoute.value.path).toBe('/orders')
      expect(texts(root, '[data-page="orders.list"] nav a')[0]).toBe(`All ${count}`)
      expect(texts(root, 'tbody tr').some((row) => /Draft|Cancelled/.test(row))).toBe(false)
    }
  })

  test('from the largest customers one gets to all of them in that order, but not in the look whose customers are a directory', async () => {
    const { root, router, go } = await open('/', { look: 'soft' })
    const way = (): HTMLAnchorElement | undefined => [...root.querySelectorAll<HTMLAnchorElement>('.mosaic a')].find((each) => each.textContent === 'All customers by revenue')
    await go(way()!.getAttribute('href')!)
    expect(router.currentRoute.value.query).toEqual({ sort: '-revenue' })
    expect(root.querySelector('th[aria-sort="descending"]')!.textContent).toContain('Revenue')
    const orchard = await open('/', { look: 'orchard' })
    expect(orchard.root.querySelector('.mosaic a[href*="sort="]')).toBeNull()
  })

  test('the late orders of the start page open as these alone', async () => {
    const { root, router, go } = await open('/')
    const link = root.querySelector<HTMLAnchorElement>('.waiting__late')!
    const count = Number(/\d+/.exec(link.textContent!)![0])
    await go(link.getAttribute('href')!)
    expect(router.currentRoute.value.query['tab']).toBe('open')
    expect(root.querySelectorAll('tbody tr')).toHaveLength(count)
    expect(texts(root, 'tbody tr').every((row) => /days? late/.test(row))).toBe(true)
  })

  test('the week one has chosen is still chosen on the way back from its orders, and the last one leaves no trace in the address', async () => {
    const { root, router, go } = await open('/')
    const bars = (): HTMLButtonElement[] => [...root.querySelectorAll<HTMLButtonElement>('.placed__weeks tbody button')]
    const last = text(root, '.placed__rows')
    await press(bars()[3]!)
    const chosen = text(root, '.placed__rows')
    expect(chosen).not.toBe(last)
    expect(router.currentRoute.value.query['week']).toMatch(/^\d{4}-\d\d-\d\d$/)
    const page = router.currentRoute.value.fullPath
    await go(root.querySelector('.placed__rows')!.getAttribute('href')!)
    await go(page)
    expect(text(root, '.placed__rows')).toBe(chosen)
    await press(bars().at(-1)!)
    expect(text(root, '.placed__rows')).toBe(last)
    expect(router.currentRoute.value.query['week']).toBeUndefined()
  })

  test('the person in the frame is the one who signed in, and the one of the profile', async () => {
    const { root, go, router } = await open('/')
    await go('/settings?tab=profile')
    expect(root.querySelector<HTMLInputElement>('input[name="name"]')?.value).toBe('Ada Winterfeld')

    await press(button(root, /^Account, Ada Winterfeld/))
    await press([...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((item) => item.textContent?.includes('Sign out')))
    await go('/orders?tab=paid')
    expect(router.currentRoute.value.fullPath).toBe('/login?redirect=/orders?tab=paid')
    expect(document.title).toBe('Sign in - Ostermoor Coffee')
    // The way over a forgotten password keeps the page that was wanted.
    const link = (words: string): HTMLElement | undefined => [...root.querySelectorAll('a')].find((each) => each.textContent?.includes(words))
    await press(link('Forgot password?'))
    expect(router.currentRoute.value.fullPath).toBe('/auth/forgot?redirect=/orders?tab=paid')
    await press(link('Back to sign-in'))
    expect(router.currentRoute.value.fullPath).toBe('/login?redirect=/orders?tab=paid')
    const field = (name: string, value: string): void => {
      const input = root.querySelector<HTMLInputElement>(`[name="${name}"]`)!
      input.value = value
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }
    field('identifier', 'mirela@ostermoor.example')
    field('password', 'secret')
    root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await new Promise((resolve) => setTimeout(resolve, 350))
    await settle(8)
    expect(router.currentRoute.value.fullPath).toBe('/orders?tab=paid')
    expect(button(root, /^Account, Mirela/)).toBeTruthy()
  })
})

describe('in and out', () => {
  const signOut = async (root: ParentNode): Promise<void> => {
    await press(button(root, /^Account, /))
    await press([...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((item) => item.textContent?.includes('Sign out')))
  }
  const link = (root: ParentNode, words: string): HTMLElement | undefined => [...root.querySelectorAll('a')].find((each) => each.textContent?.includes(words))

  test('whoever keeps editing when they are asked about it is still signed in', async () => {
    const { root, go, router } = await open('/settings')
    await write(root, 'input[name="companyName"]', 'Half a na')
    await signOut(root)
    expect(router.currentRoute.value.path).toBe('/settings')
    await press(button(document, 'Keep editing'))
    void go('/orders')
    await settle(4)
    await press(button(document, /without saving|^Leave/i))
    expect(router.currentRoute.value.path).toBe('/orders')
  })

  test('the way over the imprint keeps the page that was wanted, and the sign-in says which area it is', async () => {
    const { root, go, router } = await open('/')
    await signOut(root)
    expect(text(root, '.login-page')).toContain('You are signed out.')
    await go('/orders/ord-0614')
    expect(text(root, '.login-page')).toContain('After that you go on to Orders.')
    await press(link(root, 'Imprint'))
    await press(root.querySelector<HTMLElement>('.ui-page-header a'))
    expect(router.currentRoute.value.fullPath).toBe('/login?redirect=/orders/ord-0614')
  })

  test('the imprint leads back to the forgotten password with the address somebody has put in, and so does the sign-in after it', async () => {
    const { root, router } = await open('/login')
    const field = (name: string): string | undefined => root.querySelector<HTMLInputElement>(`input[name="${name}"]`)?.value
    // An empty field is an answer, too: nobody else is put in their place.
    await write(root, 'input[name="identifier"]', '')
    await press(link(root, 'Forgot password?'))
    expect([router.currentRoute.value.path, field('email')]).toEqual(['/auth/forgot', ''])
    await write(root, 'input[name="email"]', 'mirela@ostermoor.example')
    await press(link(root, 'Imprint'))
    await press(root.querySelector<HTMLElement>('.ui-page-header a'))
    expect([router.currentRoute.value.fullPath, field('email')]).toEqual(['/auth/forgot', 'mirela@ostermoor.example'])
    await press(link(root, 'Back to sign-in'))
    expect([field('identifier'), field('password')]).toEqual(['mirela@ostermoor.example', ''])
    // Nor does the page say that somebody else's account stands there.
    expect(text(root, '.login-page')).not.toContain('is filled in')
  })

  test('whoever goes on to a forgotten password while the sign-in runs stays there', async () => {
    const { root, router } = await open('/')
    await signOut(root)
    root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await press(link(root, 'Forgot password?'))
    await new Promise((resolve) => setTimeout(resolve, 350))
    await settle(8)
    expect(router.currentRoute.value.path).toBe('/auth/forgot')
    expect(text(root, 'section h2')).toBe('Forgot your password?')
  })

  test('an attempt ends with its screen: back at the sign-in nobody is pulled in by the one before', async () => {
    const { root, router, go } = await open('/login')
    root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await go('/auth/forgot')
    await go('/login')
    await new Promise((resolve) => setTimeout(resolve, 350))
    await settle(8)
    expect(router.currentRoute.value.path).toBe('/login')
  })

  test('whoever was typed is still there after the imprint and a forgotten password, and without the password of the suggested one', async () => {
    const { root, go } = await open('/login')
    const fields = (): string[] => ['identifier', 'password'].map((name) => root.querySelector<HTMLInputElement>(`input[name="${name}"]`)!.value)
    const suggested = fields()
    for (const way of ['/imprint', '/auth/forgot']) {
      await write(root, 'input[name="identifier"]', 'mirela@ostermoor.example')
      await go(way)
      await go('/login')
      expect(fields()).toEqual(['mirela@ostermoor.example', ''])
    }
    await write(root, 'input[name="identifier"]', suggested[0]!)
    await go('/imprint')
    await go('/login')
    expect(fields()).toEqual(suggested)
  })

  test('nobody reads that everything is gone while it is all there', async () => {
    const { router } = await open('/deleted')
    expect(router.currentRoute.value.path).toBe('/')
  })
})

test('all that a search has found stands in the list it leads to', async () => {
  const { root, router } = await open('/')
  await press(root.querySelector<HTMLElement>('button[aria-label="Search customers and orders"]'))
  const field = document.querySelector<HTMLInputElement>('input[name="palette"]')!
  field.value = 'ber'
  field.dispatchEvent(new Event('input', { bubbles: true }))
  const all = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[role="option"]')].filter(({ textContent }) => textContent!.includes('Show all'))
  await until(() => all().length > 0)
  const found = Number(/\d+/.exec(all()[0]!.textContent!)![0])
  await press(all()[0])
  await until(() => root.querySelector<HTMLInputElement>('main input[type="search"]')?.value === 'ber')
  expect(router.currentRoute.value.query).toEqual({ search: 'ber' })
  await until(() => text(root, 'main').includes(String(found)))
  expect(root.querySelectorAll('main tbody tr').length).toBe(found)
})

test('the round points at the order that is late, and says that it is paid once it is', async () => {
  const { sample, engine, go } = await open('/')
  const [first, tab, late, pay, paid] = sample.story!.steps.map(({ target }) => () => resolveTarget(target))
  expect(first!()?.getAttribute('href')).toBe('/orders')
  await go('/orders')
  expect(tab!()?.getAttribute('href')).toContain('tab=open')
  expect(tab!()!.closest('nav')).not.toBeNull()
  await go('/orders?tab=open')
  const id = late!()!.getAttribute('href')!.split('/').at(-1)!
  expect(engine.context.shown('orders', id)).toMatchObject({ status: 'open', late: true })
  // Also when somebody has sorted them the other way round and none of the late ones stands first.
  await go('/orders?tab=open&sort=-dueAt')
  await until(() => !engine.context.shown('orders', document.querySelector<HTMLElement>('[data-page="orders.list"] tbody tr')!.dataset['key']!).late)
  expect(engine.context.shown('orders', late!()!.getAttribute('href')!.split('/').at(-1)!).late).toBe(true)
  await go(`/orders/${id}`)
  expect(paid!()).toBeNull()
  await press(pay!())
  expect(paid!()?.textContent).toContain('Paid')
  document.documentElement.lang = 'de'
  expect((sample.story!.steps[0]!.say as () => string)()).toContain('Bestellungen')
  document.documentElement.lang = 'en'
})

test('the settings change the application they stand in, and deleting the workspace leads out of it', async () => {
  const { root, engine, router, go } = await open('/settings', { look: 'ledger' })
  await write(root, 'input[name="companyName"]', 'Northwind Beans')
  expect(text(root, '.ui-app-shell__brand')).toContain('Ostermoor Coffee')
  root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await settle(8)
  expect(text(root, '.ui-app-shell__brand')).toContain('Northwind Beans')

  // Another look, another shell: the parts of the settings go from the column into tabs.
  expect(root.querySelector('.settings-page')?.getAttribute('data-sections')).toBe('list')
  await go('/settings?tab=appearance')
  await press(root.querySelector<HTMLElement>('[name="look"][value="harbour"]'))
  expect(root.querySelector('.ui-app-shell')?.getAttribute('data-layout')).toBe('sidebar')
  expect(root.querySelector('.settings-page')?.getAttribute('data-sections')).toBe('tabs')
  await go('/settings')

  await press(root.querySelector<HTMLElement>('[data-action="deleteWorkspace"]'))
  const dialog = document.querySelector('dialog[open]')!
  await write(dialog, 'input', 'Northwind Beans')
  await press(dialog.querySelector<HTMLElement>('[data-action="deleteWorkspace"]'))
  expect(router.currentRoute.value.path).toBe('/deleted')
  expect(engine.store.tables.customers).toHaveLength(0)
  expect(text(root, 'h1')).toBe('Northwind Beans is gone')
  // Back, or a link kept open somewhere: what is gone is not shown again.
  await go('/settings?tab=appearance')
  expect(router.currentRoute.value.path).toBe('/deleted')
})

test('nothing in the workspace reads as nothing, not as an error', async () => {
  const { root, go } = await open('/orders', { show: 'empty' })
  expect(text(root, 'main')).toContain('No orders yet')
  expect([...root.querySelectorAll('main input, main .ui-tabs')].filter((each) => !each.closest('dialog'))).toEqual([])
  await go('/orders/ord-0001')
  expect(text(root, 'main')).toContain('There is no order at this address')
})

test('what the server refuses names its order in a toast, also when the next one stands there by then, and nothing has changed', async () => {
  const { root, engine, go } = await open('/orders/ord-0614', { show: 'refuse' })
  const { number } = engine.store.tables.orders.find(({ id }) => id === 'ord-0614')!
  await press(root.querySelector<HTMLElement>('[data-action="payOrders"]'))
  expect(engine.store.tables.orders.find(({ id }) => id === 'ord-0614')?.status).toBe('open')
  await go('/orders/ord-0613')
  const said = [...document.querySelectorAll('.ui-toast')].map((each) => each.textContent).join()
  expect(said).toContain(`Order ${number} could not be marked as paid`)
  expect(said).toContain('Something went wrong on the server. Try again in a moment.')
  expect(root.querySelector('main [role="alert"]')).toBeNull()
})

describe('an order of somebody on hold', () => {
  test('is paid and waits: the page says why and leads to the customer, the list and the server hold it back', async () => {
    const { root, engine, go } = await open('/')
    const order = engine.context.rows('orders').find((each) => each.held && each.status === 'open')!
    const { reason } = engine.store.tables.customers.find(({ id }) => id === order.customerId)!
    await go(`/orders/${order.id}`)
    await press(root.querySelector<HTMLElement>('[data-action="payOrders"]'))
    expect(text(root, '[aria-current="step"]')).toMatch(/^To ship.*Customer on hold/)
    expect(root.querySelector('[data-action="shipOrders"]')).toBeNull()
    expect(text(root, '.ui-banner')).toBe(`${order.customerName} is on hold. Nothing is shipped to them until somebody takes them off hold.`)
    expect(root.querySelector('.ui-banner a')!.getAttribute('href')).toContain(`/customers/${order.customerId}`)
    expect(text(root, '.columns')).toContain(reason)
    await go('/orders?tab=paid')
    expect(texts(root, 'tbody tr').find((row) => row.includes(order.number))).toContain('Customer on hold')
    engine.store.update('customers', order.customerId, { status: 'active', reason: '' })
    await go(`/orders/${order.id}`)
    await press(root.querySelector<HTMLElement>('[data-action="shipOrders"]'))
    expect(engine.store.tables.orders.find(({ id }) => id === order.id)!.status).toBe('shipped')
  })
})

test('an order that was paid says what has to go back when it is cancelled, and Escape asks before the reason is lost', async () => {
  const { root, engine } = await open('/orders?tab=paid')
  const order = engine.context.rows('orders').find((each) => each.status === 'paid' && !each.held)!
  await press([...root.querySelectorAll<HTMLElement>('tbody a')].find((link) => link.getAttribute('href')?.includes(order.id)))
  await press(button(root, 'Cancel order'))
  const dialog = document.querySelector<HTMLDialogElement>('dialog[open]')!
  const amount = euro(order.total + order.vat)
  expect(dialog.textContent).toContain(`the ${amount} that ${order.customerName} paid have to go back`)
  await write(dialog, 'textarea', 'Out of stock.')
  dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
  await settle(4)
  expect([dialog.open, dialog.querySelector('textarea')!.value]).toEqual([true, 'Out of stock.'])
})

test('beside an open order its next step is the only main button, and it says what has to be on the account: with VAT', async () => {
  const { root, go, engine } = await open('/orders')
  const main = (): string[] => [...root.querySelectorAll('[data-page] .ui-button[data-variant="primary"]')].filter((each) => !each.closest('dialog:not([open])')).map((each) => each.textContent!.trim())
  expect(main()).toEqual(['New order'])
  await go('/orders?item=ord-0653')
  expect(text(root, 'main')).toContain('Order SO-10653')
  const { total, vat } = engine.context.rows('orders').find(({ id }) => id === 'ord-0653')! as Order
  expect(vat).toBeGreaterThan(0)
  expect(main()).toEqual([`Mark ${euro(total + vat)} as paid`])
})

test('in German the server speaks it, too, and a language that is chosen keeps the country of the application', async () => {
  const { root, go } = await open('/settings?tab=appearance')
  const language = (code: string): HTMLInputElement => root.querySelector<HTMLInputElement>(`main [name="locale"][value="${code}"]`)!
  expect(language('en').checked).toBe(true)
  language('de').click()
  await settle(4)
  await press(button(root, /^Benachrichtigungen/))
  expect(text(document, '.ui-inbox')).toContain('Mirela Popescu bittet dich, die Pause von Gasthof Zur Linde zu beenden')
  expect(text(document, '.ui-inbox')).not.toMatch(/asks you|was paid|stopped/)
  await go('/')
  expect(text(root, 'main')).toContain('Kunden sind pausiert')
  await go('/settings?tab=appearance')
  language('en').click()
  await settle(4)
  expect(text(document, '.ui-inbox')).toContain('Mirela Popescu asks you to release Gasthof Zur Linde')
  // Here the day comes before the month.
  await go('/orders?tab=open')
  expect(text(root, 'tbody')).toMatch(/\d+ (Nov|Dec|Jan)/)
  // Signed out one is offered the other language, not the one that stands there.
  await go('/login')
  expect(texts(root, 'footer button')).toEqual(['Deutsch'])
})

test('a row that opens a record hands the focus to the record', async () => {
  const { root } = await open('/orders')
  const row = root.querySelector<HTMLElement>('tbody tr')!
  row.tabIndex = -1
  row.focus()
  await press(row)
  expect(text(root, 'h1')).toStartWith('Order SO-')
  expect(document.activeElement).toBe(root.querySelector('main'))
})
