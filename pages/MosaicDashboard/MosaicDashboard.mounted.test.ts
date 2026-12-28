// MosaicDashboard mounted: each sentence says the number its rows and its list have, shipping takes the
// order out and Undo brings it back, and what failed or is empty is told in words that are true.
import { expect, test } from 'bun:test'
import { defineComponent, h, type Component } from 'vue'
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
  const view = await show()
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
  root.querySelector<HTMLButtonElement>('.ui-banner button')!.click()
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
