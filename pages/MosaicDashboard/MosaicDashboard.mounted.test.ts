// MosaicDashboard mounted: each sentence says the number its rows and its list have, shipping takes the
// order out and Undo brings it back, and what failed or is empty is told in words that are true.
import { expect, test } from 'bun:test'
import { defineComponent, h, nextTick, type Component } from 'vue'
import { createFakeEngine } from '../../demo/src/fake/engine'
import { Refusal } from '../../demo/src/fake/query'
import { starter } from '../../demo/src/fake/starter'
import { mount, settle, type Mounted } from '../../scripts/test/mount'
import { setClock } from '../../ui/now'
import { unread } from '../../ui/steady'
import { provideUndo, type Undo } from '../../ui/undo'
import MosaicDashboard from './MosaicDashboard.vue'

/** As long as somebody needs to see what lies there now. */
const read = () => Bun.sleep(unread + 20)
const text = (node: Element | null | undefined) => node?.textContent?.replace(/\s+/g, ' ').trim()
let history: Undo
const App = defineComponent({ setup() { history = provideUndo(); return () => h(MosaicDashboard as Component) } })
const Pictured = defineComponent({ setup() { history = provideUndo(); return () => h(MosaicDashboard as Component, { pictures: true }) } })
const says = (root: HTMLElement) => [...root.querySelectorAll('.says')].map(text)
const orders = (view: Mounted, status: string) => view.engine.store.tables.orders.filter(order => order.status === status)
async function show(prepare?: (view: Mounted) => void): Promise<Mounted> {
  const view = mount(App)
  prepare?.(view)
  await settle(8)
  return view
}

test('the sentences count what the lists behind them hold', async () => {
  const view = await show(({ engine: { store } }) => {
    // On the first of a month nothing would have come yet.
    const createdAt = new Date().toISOString()
    store.update('orders', store.tables.orders.find(order => order.status === 'shipped')!.id, { createdAt })
    store.update('customers', store.tables.customers[0]!.id, { createdAt })
  })
  // In the order in which they matter, which is that of a phone.
  const [ship, waiting, month, fresh, largest] = [...view.root.querySelectorAll('.says')]
  expect(ship!.localName).toBe('h1')
  expect(text(ship)).toStartWith(`${orders(view, 'paid').length} order`)
  expect(ship!.querySelector('a')!.getAttribute('href')).toBe('/orders?tab=paid')
  expect(month!.querySelector('a')!.getAttribute('href')).toBe('/orders?createdAt=thisMonth')
  expect(fresh!.querySelector('a')!.getAttribute('href')).toBe('/customers?createdAt=thisMonth')
  const sum = orders(view, 'open').flatMap(order => order.lines).reduce((total, line) => total + line.quantity * Math.round(line.price * 100), 0) / 100
  expect(text(waiting)).toStartWith(`${new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR' }).format(sum)} net to come in.`)
  // Five of them are here, and the way under them is to all.
  expect(text(waiting!.closest('.tile')!.querySelector('.more'))).toBe(`All ${orders(view, 'open').length}`)
  // What of it is late has a way of its own.
  const [, late] = [...waiting!.querySelectorAll('a')]
  expect(text(late)).toEndWith('of it is late.')
  expect(decodeURIComponent(late!.getAttribute('href')!)).toStartWith('/orders?tab=open&dueAt=..')
  // What one can add up is what it says.
  const shown = [...largest!.closest('.tile')!.querySelectorAll('.ui-bar-list__value')].map(value => Number(text(value)!.replace(/\D/g, '')))
  expect(text(largest)).toBe(`The ${shown.length} largest customers paid €${new Intl.NumberFormat('en').format(shown.reduce((total, value) => total + value, 0))} net so far.`)
})

test('Ship takes the order out of the list and the sentence, and Undo brings it back', async () => {
  const view = await show()
  const before = says(view.root)[0]
  const button = view.root.querySelector<HTMLButtonElement>('[data-action="shipOrders"]')!
  const number = button.getAttribute('aria-label')!.replace('Mark as shipped, ', '')
  // One thing comes next: the order that has waited longest, and after it the one behind it.
  const next = () => [...view.root.querySelectorAll<HTMLElement>('[data-action="shipOrders"]')].flatMap((each, place) => each.dataset['variant'] === 'primary' ? [place] : [])
  expect(next()).toEqual([0])
  button.click()
  await settle(8)
  expect(next()).toEqual([0])
  expect(view.engine.store.tables.orders.find(order => order.number === number)?.status).toBe('shipped')
  expect(view.root.querySelector(`[aria-label="Mark as shipped, ${number}"]`)).toBeNull()
  expect(says(view.root)[0]).not.toBe(before)
  await history.undo()
  await settle(8)
  expect(says(view.root)[0]).toBe(before)
  expect(view.root.querySelector(`[aria-label="Mark as shipped, ${number}"]`)).not.toBeNull()
})

test('one order, and none to ship while others wait', async () => {
  const one = await show(view => { for (const { id } of orders(view, 'paid').slice(1)) view.engine.store.remove('orders', id) })
  expect(says(one.root)[0]).toStartWith('1 order to ship. The first was paid ')
  one.unmount()
  const none = await show(view => { for (const { id } of orders(view, 'paid')) view.engine.store.update('orders', id, { status: 'shipped' }) })
  expect(says(none.root)[0]).toBe('Nothing to ship. Everything that is paid is on its way.')
  // Then, and only then, the look has its drawing where the rows were.
  expect(none.root.querySelector('.to-ship [data-shape="band"] .ui-brand-panel__drawing')).not.toBeNull()
  none.unmount()
  expect((await show()).root.querySelector('.to-ship .ui-brand-panel__drawing')).toBeNull()
})

test('an empty workspace says so once and leads on; who is new already stands beside it', async () => {
  const { root, engine } = mount(App)
  engine.show('empty')
  await settle(8)
  expect(says(root)).toEqual(['No orders yet. Paid orders appear here to be shipped. The first order starts with a customer.'])
  expect(text(root.querySelector('.to-ship a[href="/customers"]'))).toBe('Go to customers')
  expect(root.querySelector('.ui-sparkline')).toBeNull()

  const view = await show(({ engine: { store } }) => { for (const { id } of [...store.tables.orders]) store.remove('orders', id) })
  const fresh = view.engine.store.tables.customers.filter(({ createdAt }) => new Date(createdAt) >= new Date(new Date(view.engine.context.clock.now()).setDate(1)))
  expect(says(view.root)).toHaveLength(fresh.length > 0 ? 2 : 1)
})

test('a workspace whose orders are older than its months is not told that it never had one', async () => {
  const view = await show(({ engine: { store } }) => {
    const long = '2020-03-02T09:00:00.000Z'
    for (const { id, status } of [...store.tables.orders]) if (status === 'shipped') store.update('orders', id, { createdAt: long, paidAt: long, shippedAt: long }); else store.remove('orders', id)
  })
  expect(says(view.root)[0]).toBe('Nothing to ship. Everything that is paid is on its way.')
  expect(says(view.root)).toHaveLength(5)
  view.unmount()
  // One that was cancelled years ago is an order, too.
  const cancelled = await show(({ engine: { store } }) => {
    const [first, ...others] = [...store.tables.orders]
    for (const { id } of others) store.remove('orders', id)
    store.update('orders', first!.id, { status: 'cancelled', createdAt: '2020-03-02T09:00:00.000Z', paidAt: null, shippedAt: null })
  })
  expect(says(cancelled.root)[0]).toStartWith('Nothing to ship.')
})

const retries = (root: Element) => [...root.querySelectorAll<HTMLButtonElement>('button')].filter(button => text(button) === 'Retry')

test('when nothing comes at all the page says it once, and one Retry brings everything', async () => {
  const { root, engine } = mount(App)
  engine.show('error')
  await settle(8)
  expect(text(root)!.match(/could not be loaded/g)).toHaveLength(1)
  expect(root.querySelectorAll('h1')).toHaveLength(1)
  expect(says(root)).toEqual([])
  engine.show('normal')
  await settle(2)
  const [retry, ...others] = retries(root)
  expect(others).toHaveLength(0)
  retry!.focus()
  retry!.click()
  await nextTick()
  // While it is on its way nobody knows yet whether all is well.
  expect([retry!.isConnected, retry!.getAttribute('aria-busy')]).toEqual([true, 'true'])
  await settle(8)
  expect(retries(root)).toHaveLength(0)
  expect(says(root)[0]).toContain('to ship.')
  expect(root.contains(document.activeElement)).toBe(true)
})

test('what fails beside others is told in a Banner with one Retry and in its tiles, and no tile claims something it could not read', async () => {
  let refuse = true
  const { reads } = starter.handlers
  const refusing = Object.fromEntries(['ordersPerMonth', 'ordersWaiting'].map((name) => {
    const read = reads[name]!
    return [name, ((...given) => { if (refuse) throw new Refusal('internal'); return read(...given) }) as typeof read]
  }))
  const { root } = mount(App, () => ({}), {}, createFakeEngine({ ...starter, handlers: { ...starter.handlers, reads: { ...reads, ...refusing } } }, { latency: 0 }))
  await settle(8)
  expect(root.querySelectorAll('.ui-banner')).toHaveLength(1)
  expect(retries(root)).toHaveLength(1)
  expect(says(root)[0]).toContain('to ship.')
  expect(says(root)[2]).toBe('Orders this month')
  expect([...root.querySelectorAll('.tile')].find(tile => says(tile as HTMLElement)[0] === 'Orders this month')!.textContent).toContain('This could not be loaded')
  // Its orders are there, what they come to is not: the sentence is no sum, and says why.
  expect(says(root).find(said => said?.includes('What they come to could not be loaded.'))).toBeDefined()
  refuse = false
  root.querySelector<HTMLButtonElement>('.ui-banner button')!.click()
  await settle(8)
  expect(root.querySelector('.ui-banner')).toBeNull()
  expect(says(root)[2]).toMatch(/orders so far in/)
  expect(root.textContent).not.toContain('could not be loaded')
})

test('with pictures: three places at the most, the longest waiting first and with the primary Button, and a second click is not for the next one', async () => {
  const view = mount(Pictured)
  const store = view.engine.store
  const waiting = orders(view, 'open').filter(({ customerId }) => store.tables.customers.find(({ id }) => id === customerId)!.status !== 'onHold').slice(0, 2)
  for (const { id } of waiting) store.update('orders', id, { status: 'paid', paidAt: new Date(view.engine.context.clock.now()).toISOString() })
  await settle(8)
  const cards = () => [...view.root.querySelectorAll<HTMLElement>('.place[data-row]')]
  const buttons = () => cards().map(card => card.querySelector<HTMLButtonElement>('[data-action="shipOrders"]')!)
  const all = orders(view, 'paid').sort((one, other) => Date.parse(one.paidAt!) - Date.parse(other.paidAt!))
  expect(all.length).toBeGreaterThan(3)
  expect(cards()).toHaveLength(3)
  expect(cards()[0]!.dataset['row']).toBe(all[0]!.id)
  expect(buttons().map(button => button.dataset['variant'])).toEqual(['primary', 'secondary', 'secondary'])
  expect(text(view.root.querySelector('.places__more'))).toBe(`All ${all.length}`)
  for (const card of cards()) expect(card.querySelector('.place__picture')!.childElementCount).toBe(1)
  // What goes into it, by the first two articles, and initials where a picture does not come.
  const [{ lines }] = all as [typeof all[number]]
  expect(text(cards()[0]!.querySelector('.contents'))).toStartWith(`${lines[0]!.quantity} × ${lines[0]!.name}`)
  const picture = cards().map(card => card.querySelector('.place__picture img')).find(Boolean)!
  const holder = picture.parentElement!
  picture.dispatchEvent(new Event('error'))
  await nextTick()
  expect(holder.querySelector('img')).toBeNull()
  expect(text(holder)).not.toBe('')

  const [first, second] = cards().map(card => card.dataset['row']!)
  buttons()[0]!.focus()
  buttons()[0]!.click()
  await settle(8)
  expect(cards()[0]!.dataset['row']).toBe(second!)
  expect(document.activeElement).toBe(buttons()[0]!)
  buttons()[0]!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 2 }))
  await settle(8)
  expect(orders(view, 'shipped').map(({ id }) => id)).toContain(first!)
  expect(orders(view, 'paid').map(({ id }) => id)).toContain(second!)
})

test('with pictures and nothing to ship the block of the look says so', async () => {
  const view = mount(Pictured)
  for (const { id } of orders(view, 'paid')) view.engine.store.update('orders', id, { status: 'shipped' })
  await settle(8)
  expect(view.root.querySelector('.places')).toBeNull()
  expect(says(view.root)[0]).toBe('Nothing to ship. Everything that is paid is on its way.')
  expect(view.root.querySelector('.to-ship .ui-brand-panel__drawing')).not.toBeNull()
})

const Bench = defineComponent({ setup() { history = provideUndo(); return () => h(MosaicDashboard as Component, { arrange: 'next' }) } })
/** The orders to ship as the lead has them: the longest waiting first. */
const queue = (view: Mounted) => orders(view, 'paid').sort((one, other) => Date.parse(one.paidAt!) - Date.parse(other.paidAt!))
  .map(order => ({ ...order, customer: view.engine.store.tables.customers.find(({ id }) => id === order.customerId)!.name }))
const bench = ({ root }: Mounted) => ({
  name: text(root.querySelector('.next__name')), ship: [...root.querySelectorAll<HTMLButtonElement>('[data-action="shipOrders"]')],
  lines: [...root.querySelectorAll('.next__lines li')].map(text), then: [...root.querySelectorAll<HTMLButtonElement>('.next__then button')],
})

test('one job at a time: the longest waiting one with what goes into it, one Button, and the names of the others', async () => {
  const view = mount(Bench)
  await settle(8)
  const [first, ...rest] = queue(view)
  const { name, ship, lines, then } = bench(view)
  expect(rest.length).toBeGreaterThan(0)
  expect(view.root.querySelector('.next h1')).not.toBeNull()
  expect(name).toBe(first!.customer)
  const { street, postalCode, city } = view.engine.store.tables.customers.find(({ id }) => id === first!.customerId)!
  expect(text(view.root.querySelector('.next__place'))).toStartWith(`${street}${postalCode} ${city}, `)
  expect(view.root.querySelector('.next__name a')!.getAttribute('href')).toBe(`/orders/${first!.id}`)
  expect(ship.map(button => [button.getAttribute('aria-label'), button.dataset['variant']])).toEqual([[`Mark as shipped, ${first!.number}`, 'primary']])
  expect(lines).toEqual(first!.lines.map(line => `${line.quantity} ${line.name} ${line.article}`))
  expect(then.map(text)).toEqual(rest.slice(0, 4).map(order => `${order.customer}${order.number}`))
  expect(text(view.root.querySelector('.next__more'))).toBe(rest.length > 4 ? `All ${rest.length + 1}` : undefined)
  expect(then[0]!.getAttribute('aria-label')).toContain(rest[0]!.number)
})

test('Ship brings the next one, keeps the focus on the Button, leaves the second half of a double click out, and Undo brings the first back', async () => {
  const view = mount(Bench)
  await settle(8)
  const [first, second] = queue(view)
  bench(view).ship[0]!.focus()
  bench(view).ship[0]!.click()
  await settle(8)
  expect(bench(view).name).toBe(second!.customer)
  expect(document.activeElement).toBe(bench(view).ship[0]!)
  bench(view).ship[0]!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 2 }))
  await settle(8)
  expect(orders(view, 'shipped').map(({ id }) => id)).toContain(first!.id)
  expect(orders(view, 'paid').map(({ id }) => id)).toContain(second!.id)
  await history.undo()
  await settle(8)
  expect(bench(view).name).toBe(first!.customer)
})

test('the tile stays as high as it was until it is known what goes into the next parcel', async () => {
  const view = mount(Bench)
  await settle(8)
  const rect = Element.prototype.getBoundingClientRect
  Element.prototype.getBoundingClientRect = () => ({ height: 240.5 }) as DOMRect
  const room = () => [view.root.querySelector<HTMLElement>('.next__what')!.style.minHeight, bench(view).lines.length > 0]
  expect(room()).toEqual(['', true])
  const [, second] = queue(view)
  bench(view).then[0]!.click()
  await nextTick()
  expect([bench(view).name, ...room()]).toEqual([second!.customer, '240.5px', false])
  await settle(8)
  expect(room()).toEqual(['', true])
  Element.prototype.getBoundingClientRect = rect
})

test('another one is taken first with a press on its name, and the focus goes on to its Ship', async () => {
  const view = mount(Bench)
  await settle(8)
  const [first, second] = queue(view)
  const [other] = bench(view).then
  other!.focus()
  other!.click()
  await settle(8)
  expect(bench(view).name).toBe(second!.customer)
  expect(bench(view).lines).toEqual(second!.lines.map(line => `${line.quantity} ${line.name} ${line.article}`))
  expect(bench(view).then.map(text)).toContain(`${first!.customer}${first!.number}`)
  expect(document.activeElement).toBe(bench(view).ship[0]!)
  // The page of an order takes the place of this one: on the way back the same job lies there.
  expect(view.router.currentRoute.value.query['job']).toBe(second!.id)
  await view.router.push(`/orders/${second!.id}`)
  await view.router.back()
  await settle(8)
  expect(bench(view).name).toBe(second!.customer)
  await read()
  bench(view).ship[0]!.click()
  await settle(8)
  expect(view.router.currentRoute.value.query['job']).toBeUndefined()
  // With that one gone it is the longest waiting one again.
  expect(bench(view).name).toBe(first!.customer)
})

test('a long order names all that goes into it', async () => {
  const view = mount(Bench)
  await settle(2)
  const [first] = queue(view)
  const line = first!.lines[0]!
  view.engine.store.update('orders', first!.id, { lines: Array.from({ length: 9 }, (_, place) => ({ ...line, article: `${line.article}-${place}` })) })
  await settle(8)
  expect(bench(view).lines).toHaveLength(9)
})

test('a second Enter is not for the next order', async () => {
  const view = mount(Bench)
  await settle(8)
  const [first, second] = queue(view)
  bench(view).ship[0]!.click()
  await settle(8)
  bench(view).ship[0]!.click()
  await settle(8)
  expect(orders(view, 'paid').map(({ id }) => id)).not.toContain(first!.id)
  expect(orders(view, 'paid').map(({ id }) => id)).toContain(second!.id)

  const rows = await show()
  const [one, two] = queue(rows)
  const ship = () => rows.root.querySelector<HTMLButtonElement>('[data-action="shipOrders"]')!
  ship().focus()
  ship().click()
  await settle(8)
  ship().click()
  await settle(8)
  expect(orders(rows, 'paid').map(({ id }) => id)).not.toContain(one!.id)
  expect(orders(rows, 'paid').map(({ id }) => id)).toContain(two!.id)
  await read()
  ship().click()
  await settle(8)
  expect(orders(rows, 'paid').map(({ id }) => id)).not.toContain(two!.id)
})

test('the order one has in hand and somebody else shipped is not replaced before one asks for the next', async () => {
  const view = mount(Bench)
  await settle(8)
  const [first, second] = queue(view)
  const button = bench(view).ship[0]!
  button.focus()
  view.engine.store.update('orders', first!.id, { status: 'shipped' })
  await settle(8)
  expect(button.isConnected).toBe(false)
  expect(bench(view)).toMatchObject({ name: first!.customer, ship: [] })
  expect(text(view.root.querySelector('.next__what'))).toContain(`${first!.number} is not waiting any more`)
  const next = document.activeElement as HTMLButtonElement
  expect(text(next)).toBe('Next order')
  // A press that was meant for Ship does nothing here either.
  next.click()
  await settle(2)
  expect(bench(view).name).toBe(first!.customer)
  await read()
  next.click()
  await settle(8)
  expect(bench(view).name).toBe(second!.customer)
  expect(document.activeElement).toBe(bench(view).ship[0]!)
  expect(orders(view, 'paid').map(({ id }) => id)).toContain(second!.id)
  // Back in the list it is simply there again.
  view.engine.store.update('orders', second!.id, { status: 'shipped' })
  await settle(8)
  expect(bench(view).ship).toHaveLength(0)
  view.engine.store.update('orders', second!.id, { status: 'paid' })
  await settle(8)
  expect(bench(view).ship).toHaveLength(1)
})

test('an older order that comes back to the list does not take the place of the one in hand', async () => {
  const view = mount(Bench)
  const [first, second] = queue(view)
  view.engine.store.update('orders', first!.id, { status: 'shipped' })
  await settle(8)
  expect(bench(view).name).toBe(second!.customer)
  // Somebody else takes a shipment back: it has waited longer.
  view.engine.store.update('orders', first!.id, { status: 'paid' })
  await settle(8)
  expect(bench(view).name).toBe(second!.customer)
  expect(bench(view).then[0]!.getAttribute('aria-label')).toContain(first!.number)
  await read()
  bench(view).ship[0]!.click()
  await settle(8)
  expect(orders(view, 'paid').map(({ id }) => id)).not.toContain(second!.id)
  expect(bench(view).name).toBe(first!.customer)
})

test('the last one is shipped by somebody else while it is in hand: that is said before there is nothing to ship', async () => {
  const view = mount(Bench)
  const [first, ...rest] = queue(view)
  for (const { id } of rest) view.engine.store.update('orders', id, { status: 'shipped' })
  await settle(8)
  view.engine.store.update('orders', first!.id, { status: 'shipped' })
  await settle(8)
  expect(text(view.root.querySelector('.next__what'))).toContain(`${first!.number} is not waiting any more`)
  await read()
  view.root.querySelector<HTMLButtonElement>('.next__act button')!.click()
  await settle(8)
  expect(view.root.querySelector('.next')).toBeNull()
  expect(says(view.root)[0]).toContain('Nothing to ship')
})

test('the Button of the bench is described by who gets it and what goes into it', async () => {
  const view = mount(Bench)
  await settle(8)
  const [first] = queue(view)
  const told = text(view.root.querySelector(`#${bench(view).ship[0]!.getAttribute('aria-describedby')}`))
  expect(told).toContain(first!.customer)
  for (const { name } of first!.lines) expect(told).toContain(name)
})

test('without a street nothing is marked shipped: the way leads to where one writes it down', async () => {
  const view = mount(Bench)
  const [first] = queue(view)
  view.engine.store.update('customers', first!.customerId, { street: '' })
  await settle(8)
  expect(bench(view).ship).toHaveLength(0)
  expect(view.root.querySelector('.next__act a')!.getAttribute('href')).toBe(`/customers/${first!.customerId}?edit=1`)
})

test('nothing is shipped to a customer on hold: their order is not among the work', async () => {
  const view = mount(Bench)
  const [first, second] = queue(view)
  view.engine.store.update('customers', first!.customerId, { status: 'onHold', reason: 'Disputes an invoice.' })
  await settle(8)
  expect(bench(view).name).toBe(second!.customer)
})

test('an order that came back with Undo and is shipped by somebody else then is named', async () => {
  const view = mount(Bench)
  await settle(8)
  const [first] = queue(view)
  bench(view).ship[0]!.click()
  await settle(8)
  await history.undo()
  await settle(8)
  view.engine.store.update('orders', first!.id, { status: 'shipped' })
  await settle(8)
  expect(text(view.root.querySelector('.next [role="status"]'))).toContain(first!.number)
})

test('without what goes into it an order is not marked shipped: it is asked for again', async () => {
  const view = mount(Bench)
  await settle(8)
  view.engine.show('error')
  bench(view).then[0]!.click()
  await settle(8)
  expect(bench(view).name).toBe(queue(view)[1]!.customer)
  expect(bench(view).ship).toHaveLength(0)
  expect(text(view.root.querySelector('.next__unread'))).toBe('What goes into it could not be loaded.')
  view.engine.show('normal')
  await read()
  view.root.querySelector<HTMLButtonElement>('.next__act button')!.click()
  await settle(8)
  expect(bench(view).ship).toHaveLength(1)
})

test('with the first of a month the new customers are those of that month', async () => {
  const view = mount(App)
  await settle(8)
  const at = new Date()
  const next = new Date(at.getFullYear(), at.getMonth() + 1, 1, 9)
  const month = new Intl.DateTimeFormat('en', { month: 'long' }).format(next)
  try {
    setClock(() => next.getTime())
    await settle(8)
    expect(says(view.root)[3]).toBe(`No new customer in ${month} so far.`)
  } finally { setClock() }
})

test('the last one shipped leaves the drawing of the look and the focus on the page', async () => {
  const view = mount(Bench)
  for (const { id } of queue(view).slice(1)) view.engine.store.update('orders', id, { status: 'shipped' })
  await settle(8)
  expect(bench(view).then).toHaveLength(0)
  expect(view.root.querySelector('.next__then')).toBeNull()
  bench(view).ship[0]!.focus()
  bench(view).ship[0]!.click()
  await settle(8)
  expect(view.root.querySelector('.next')).toBeNull()
  expect(says(view.root)[0]).toBe('Nothing to ship. Everything that is paid is on its way.')
  expect(view.root.querySelector('.to-ship .ui-brand-panel__drawing')).not.toBeNull()
  expect(document.activeElement).not.toBe(document.body)
})
