// MosaicDashboard mounted: each sentence says the number its rows and its list have, shipping takes the
// order out and Undo brings it back, and what failed or is empty is told in words that are true.
import { expect, test } from 'bun:test'
import { defineComponent, h, nextTick, type Component } from 'vue'
import { mount, settle, type Mounted } from '../../scripts/test/mount'
import { provideUndo, type Undo } from '../../ui/undo'
import MosaicDashboard from './MosaicDashboard.vue'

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
  const [ship, month, fresh, waiting, largest] = [...view.root.querySelectorAll('.says')]
  expect(ship!.localName).toBe('h1')
  expect(text(ship)).toStartWith(`${orders(view, 'paid').length} order`)
  expect(ship!.querySelector('a')!.getAttribute('href')).toBe('/orders?tab=paid')
  expect(month!.querySelector('a')!.getAttribute('href')).toBe('/orders?createdAt=thisMonth')
  expect(fresh!.querySelector('a')!.getAttribute('href')).toBe('/customers?createdAt=thisMonth')
  const sum = orders(view, 'open').flatMap(order => order.lines).reduce((total, line) => total + line.quantity * Math.round(line.price * 100), 0) / 100
  expect(text(waiting)).toStartWith(`${new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR' }).format(sum)} to come in.`)
  // The rows under it and the ones it leaves out are all of them.
  const rows = waiting!.closest('.tile')!.querySelectorAll('.ui-item').length
  expect(text(waiting!.closest('.tile')!.querySelector('.more'))).toBe(`${orders(view, 'open').length - rows} more`)
  // What one can add up is what it says.
  const shown = [...largest!.closest('.tile')!.querySelectorAll('.ui-bar-list__value')].map(value => Number(text(value)!.replace(/\D/g, '')))
  expect(text(largest)).toBe(`The ${shown.length} largest customers paid €${new Intl.NumberFormat('en').format(shown.reduce((total, value) => total + value, 0))} so far.`)
})

test('Ship takes the order out of the list and the sentence, and Undo brings it back', async () => {
  const view = await show()
  const before = says(view.root)[0]
  const button = view.root.querySelector<HTMLButtonElement>('[data-action="shipOrders"]')!
  const number = button.getAttribute('aria-label')!.replace('Ship ', '')
  // One thing comes next: the order that has waited longest, and after it the one behind it.
  const next = () => [...view.root.querySelectorAll<HTMLElement>('[data-action="shipOrders"]')].flatMap((each, place) => each.dataset['variant'] === 'primary' ? [place] : [])
  expect(next()).toEqual([0])
  button.click()
  await settle(8)
  expect(next()).toEqual([0])
  expect(view.engine.store.tables.orders.find(order => order.number === number)?.status).toBe('shipped')
  expect(view.root.querySelector(`[aria-label="Ship ${number}"]`)).toBeNull()
  expect(says(view.root)[0]).not.toBe(before)
  await history.undo()
  await settle(8)
  expect(says(view.root)[0]).toBe(before)
  expect(view.root.querySelector(`[aria-label="Ship ${number}"]`)).not.toBeNull()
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

test('an empty workspace says so in every tile and leads on', async () => {
  const { root, engine } = mount(App)
  engine.show('empty')
  await settle(8)
  expect(says(root)).toEqual([
    'No orders yet. The first one stands here as soon as it is paid.', expect.stringMatching(/^No orders so far in \w+\.$/), expect.stringMatching(/^No new customer in \w+ so far\.$/),
    'Nothing to come in. Orders waiting for payment will stand here.', 'No customer has paid yet. The largest ones will stand here.',
  ])
  expect(text(root.querySelector('.to-ship a[href="/customers"]'))).toBe('Go to customers')
  expect(root.querySelector('.ui-sparkline')).toBeNull()
})

test('one Banner with one Retry, and no tile claims something it could not read', async () => {
  const { root, engine } = mount(App)
  engine.show('error')
  await settle(8)
  expect(root.querySelectorAll('.ui-banner')).toHaveLength(1)
  expect([...root.querySelectorAll('button')].filter(button => text(button) === 'Retry')).toHaveLength(1)
  expect(says(root)).toEqual(['Orders to ship', 'Orders this month', 'New customers', 'Orders waiting for payment', 'Largest customers'])
  for (const tile of root.querySelectorAll('.to-ship, .tile')) expect(tile.textContent).toContain('This could not be loaded')
  engine.show('normal')
  await settle(2)
  const retry = root.querySelector<HTMLButtonElement>('.ui-banner button')!
  retry.click()
  await nextTick()
  // While it is on its way nobody knows yet whether all is well.
  expect([retry.isConnected, retry.getAttribute('aria-busy')]).toEqual([true, 'true'])
  await settle(8)
  expect(root.querySelector('.ui-banner')).toBeNull()
  expect(says(root)[0]).toContain('to ship.')
})

test('with pictures: three places at the most, the longest waiting first and with the primary Button, and a second click is not for the next one', async () => {
  const view = mount(Pictured)
  const store = view.engine.store
  const waiting = orders(view, 'open').slice(0, 2)
  for (const { id } of waiting) store.update('orders', id, { status: 'paid', paidAt: new Date(view.engine.context.clock.now()).toISOString() })
  await settle(8)
  const cards = () => [...view.root.querySelectorAll<HTMLElement>('.place[data-row]')]
  const buttons = () => cards().map(card => card.querySelector<HTMLButtonElement>('[data-action="shipOrders"]')!)
  const all = orders(view, 'paid').sort((one, other) => Date.parse(one.paidAt!) - Date.parse(other.paidAt!))
  expect(all.length).toBeGreaterThan(3)
  expect(cards()).toHaveLength(3)
  expect(cards()[0]!.dataset['row']).toBe(all[0]!.id)
  expect(buttons().map(button => button.dataset['variant'])).toEqual(['primary', 'secondary', 'secondary'])
  expect(text(view.root.querySelector('.places__more'))).toBe(`${all.length - 3} more`)
  for (const card of cards()) expect(card.querySelector('.place__picture')!.childElementCount).toBe(1)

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
  expect(view.root.querySelector('.next__name a')!.getAttribute('href')).toBe(`/orders/${first!.id}`)
  expect(ship.map(button => [button.getAttribute('aria-label'), button.dataset['variant']])).toEqual([[`Ship ${first!.number}`, 'primary']])
  expect(lines).toEqual(first!.lines.map(line => `${line.quantity} ${line.name}`))
  expect(then.map(text)).toEqual(rest.slice(0, 4).map(order => order.customer))
  expect(text(view.root.querySelector('.next__more'))).toBe(rest.length > 4 ? `${rest.length - 4} more` : undefined)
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

test('another one is taken first with a press on its name, and the focus goes on to its Ship', async () => {
  const view = mount(Bench)
  await settle(8)
  const [first, second] = queue(view)
  const [other] = bench(view).then
  other!.focus()
  other!.click()
  await settle(8)
  expect(bench(view).name).toBe(second!.customer)
  expect(bench(view).lines).toEqual(second!.lines.map(line => `${line.quantity} ${line.name}`))
  expect(bench(view).then.map(text)).toContain(first!.customer)
  expect(document.activeElement).toBe(bench(view).ship[0]!)
  bench(view).ship[0]!.click()
  await settle(8)
  // With that one gone it is the longest waiting one again.
  expect(bench(view).name).toBe(first!.customer)
})

test('a long order names five articles and says how many there are more', async () => {
  const view = mount(Bench)
  await settle(2)
  const [first] = queue(view)
  const line = first!.lines[0]!
  view.engine.store.update('orders', first!.id, { lines: Array.from({ length: 9 }, (_, place) => ({ ...line, article: `${line.article}-${place}` })) })
  await settle(8)
  expect(bench(view).lines).toHaveLength(6)
  expect(bench(view).lines.at(-1)).toBe('4 more articles')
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
