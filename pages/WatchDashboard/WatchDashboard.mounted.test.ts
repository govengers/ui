// WatchDashboard mounted: the title, the groups and the rows count the same, a step takes its row away and
// can be taken back, the address says whose, and what cannot be read is never drawn as nothing to do.
import { expect, test } from 'bun:test'
import { defineComponent, h, ref, type Component } from 'vue'
import { useI18n } from 'vue-i18n'
import type { DayEvent } from '../../demo/src/fake/data'
import { createFakeEngine } from '../../demo/src/fake/engine'
import { Refusal } from '../../demo/src/fake/query'
import { starter } from '../../demo/src/fake/starter'
import { key, mount, settle, type StarterEngine } from '../../scripts/test/mount'
import { toasts } from '../../ui/Toast/toast'
import { unread } from '../../ui/steady'
import { needsPerGroup } from '../../demo/src/fake/watch'
import DayStrip from './DayStrip.vue'
import { messages } from './messages'
import { waited } from './needs'
import WatchDashboard from './WatchDashboard.vue'

/** As long as somebody needs to see what lies there now. */
const read = () => Bun.sleep(unread + 20)
const text = (node: Element | null | undefined) => node?.textContent?.replace(/\s+/g, ' ').trim() ?? ''
const rowsOf = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('.ui-table__row')]
const heads = (root: HTMLElement): Record<string, number> => Object.fromEntries([...root.querySelectorAll<HTMLElement>('.ui-table__group')].map((head) => [head.dataset['group'], Number(text(head.querySelector('.ui-table__count')))]))
const titled = (root: HTMLElement) => Number(/\d+/.exec(text(root.querySelector('h1')))?.[0])
const press = (root: HTMLElement, name: string) => [...root.querySelectorAll<HTMLElement>('button, a')].find((control) => text(control) === name)!.click()

test('the title is the sum of the groups, each group counts its rows, and the longest wait comes first', async () => {
  const { root, engine } = mount(WatchDashboard as Component)
  await settle(8)
  const counts = heads(root)
  // What stands still first, then what one of us can finish: below eight late payments nobody saw them. A late one waits for somebody else.
  expect(Object.keys(counts)).toEqual(['stopped', 'waiting', 'late'])
  expect(titled(root)).toBe(Object.values(counts).reduce((sum, count) => sum + count, 0))
  expect(rowsOf(root)).toHaveLength(titled(root))
  const open = engine.store.tables.orders.filter((order) => order.status === 'open' && order.dueAt! < new Date().toISOString())
  expect(counts['late']).toBe(open.length)
  const late = rowsOf(root).slice(-open.length).map((row) => row.querySelector('time')!.dateTime)
  expect(late).toEqual([...late].sort())
})

test('the reason is there on every screen and never cut, also in the two lines of a phone', async () => {
  const { root } = mount(WatchDashboard as Component)
  await settle(8)
  const cells = [...root.querySelectorAll<HTMLElement>('.ui-table__row > [data-label="Why"]')]
  expect(cells.length).toBeGreaterThan(0)
  for (const { dataset, textContent } of cells) expect([dataset.phone, dataset.wrap, textContent !== '']).toEqual(['detail', 'true', true])
})

/** To those who are on hold nothing is shipped: what they pay waits for nobody here. */
function nobodyOnHold({ store }: StarterEngine): void {
  for (const { id } of store.tables.customers.filter(({ status }) => status === 'onHold')) store.update('customers', id, { status: 'active', reason: '' })
}

test('a step moves its row on: paid it waits to be shipped, shipped it is gone, and Undo brings it back', async () => {
  toasts.length = 0
  const { root, engine } = mount(WatchDashboard as Component)
  nobodyOnHold(engine)
  await settle(8)
  const { late, waiting, stopped } = heads(root) as Record<'late' | 'waiting' | 'stopped', number>
  const id = root.querySelector<HTMLElement>('.ui-table__row:has([data-action="payOrders"])')!.dataset['key']!
  const row = () => root.querySelector(`[data-key="${id}"]`)
  row()!.querySelector<HTMLButtonElement>('[data-action="payOrders"]')!.click()
  await settle(8)
  expect(heads(root)).toEqual({ late: late - 1, stopped, waiting: waiting + 1 })
  await read()
  row()!.querySelector<HTMLButtonElement>('[data-action="shipOrders"]')!.click()
  await settle(8)
  expect(row()).toBeNull()
  expect(titled(root)).toBe(late + stopped + waiting - 1)
  expect(engine.store.tables.orders.find((order) => `order:${order.id}` === id)!.status).toBe('shipped')
  toasts.at(-1)!.action!.run()
  await settle(8)
  expect(row()).not.toBeNull()
  expect(titled(root)).toBe(late + stopped + waiting)
})

test('after a step one goes on with the next row, not with the one that moved to another group', async () => {
  const { root, engine } = mount(WatchDashboard as Component)
  nobodyOnHold(engine)
  await settle(8)
  const [first, second] = rowsOf(root).filter((row) => row.querySelector('[data-action="payOrders"]')).map((row) => row.dataset['key']) as [string, string]
  const step = root.querySelector<HTMLButtonElement>(`[data-key="${first}"] [data-action="payOrders"]`)!
  step.focus()
  step.click()
  await settle(8)
  expect(root.querySelector(`[data-key="${first}"] [data-action="shipOrders"]`)).not.toBeNull()
  expect([document.activeElement?.closest<HTMLElement>('[data-key]')?.dataset['key'], (document.activeElement as HTMLElement).dataset['action']]).toEqual([second, 'payOrders'])
})

test('what somebody on hold has paid is no parcel to be shipped', async () => {
  const { root, engine } = mount(WatchDashboard as Component)
  await settle(8)
  const { late, waiting, stopped } = heads(root) as Record<'late' | 'waiting' | 'stopped', number>
  const { id } = engine.context.rows('orders').find((order) => order.late && order.held)!
  root.querySelector<HTMLButtonElement>(`[data-key="order:${id}"] [data-action="payOrders"]`)!.click()
  await settle(8)
  expect(heads(root)).toEqual({ late: late - 1, stopped, waiting })
})

test('a second Enter is not for the customer whose row comes to where the paid one was', async () => {
  const { root, engine } = mount(WatchDashboard as Component)
  await settle(8)
  const status = (key: string) => engine.store.tables.orders.find(({ id }) => `order:${id}` === key)!.status
  const steps = () => [...root.querySelectorAll<HTMLButtonElement>('[data-action="payOrders"]')]
  const [first, second] = steps().map((button) => button.closest<HTMLElement>('[data-key]')!.dataset['key']!)
  steps()[0]!.focus()
  steps()[0]!.click()
  await settle(8)
  expect(document.activeElement).toBe(steps()[0]!)
  steps()[0]!.click()
  await settle(8)
  expect([status(first!), status(second!)]).toEqual(['paid', 'open'])
  await read()
  steps()[0]!.click()
  await settle(8)
  expect(status(second!)).toBe('paid')
})

test.each(['list', 'panes'] as const)('after the last row the focus goes to the one above, and a second Enter is not for that one: %s', async (arrange) => {
  const { root, engine: { store } } = mount(defineComponent(() => () => h(WatchDashboard as Component, { arrange })))
  // Only what is to ship is left, so its last row is the last of all.
  for (const { id } of [...store.tables.notifications]) store.update('notifications', id, { open: false })
  const now = new Date().toISOString()
  const isHeld = (customerId: string) => store.tables.customers.find(({ id }) => id === customerId)!.status === 'onHold'
  for (const { id } of store.tables.orders.filter(({ status, customerId }) => status === 'open' && !isHeld(customerId)).slice(0, 2)) store.update('orders', id, { status: 'paid', paidAt: now })
  for (const { id, status } of [...store.tables.orders]) if (status === 'draft' || status === 'open') store.update('orders', id, { status: 'cancelled' })
  await settle(8)
  const steps = () => [...root.querySelectorAll<HTMLButtonElement>('[data-action="shipOrders"]')]
  const idOf = (step: HTMLElement) => step.closest<HTMLElement>('[data-key], [data-row]')!
  const [above, last] = steps().slice(-2).map((step) => { const { key: own, row } = idOf(step).dataset; return (own ?? row)! })
  const status = (need: string) => store.tables.orders.find(({ id }) => `order:${id}` === need)!.status
  await read()
  steps().at(-1)!.focus()
  steps().at(-1)!.click()
  await settle(8)
  expect(document.activeElement).toBe(steps().at(-1)!)
  steps().at(-1)!.click()
  await settle(8)
  expect([status(last!), status(above!)]).toEqual(['shipped', 'paid'])
  await read()
  steps().at(-1)!.click()
  await settle(8)
  expect(status(above!)).toBe('shipped')
})

test('Mine leaves what waits for the reader, and stands in the address', async () => {
  const { root } = mount(WatchDashboard as Component)
  await settle(8)
  const all = titled(root)
  root.querySelector<HTMLInputElement>('[name="whose"][value="mine"]')!.click()
  await settle(8)
  expect(titled(root)).toBeLessThan(all)
  expect(text(root.querySelector('h1'))).toContain('need')
  expect(rowsOf(root)).toHaveLength(titled(root))
  expect(rowsOf(root).every((row) => row.querySelector('[data-me]') !== null)).toBe(true)
})

test('a stopped job has no page: its row is no link, its mark in the strip leads to it', async () => {
  const { root } = mount(WatchDashboard as Component)
  await settle(8)
  const row = root.querySelector<HTMLElement>('[data-key^="job:"]')!
  expect(row.querySelector('th a')).toBeNull()
  root.querySelector<HTMLButtonElement>('[data-kind="stopped"] button')!.click()
  expect(document.activeElement).toBe(row.querySelector('[data-action="retryJob"]'))
})

test('every row that is about an order names it and its amount, also in the two lines of a phone', async () => {
  const { root, engine } = mount(WatchDashboard as Component)
  await settle(8)
  const rows = [...root.querySelectorAll<HTMLElement>('.ui-table__row[data-key^="order:"]')]
  expect(rows.length).toBeGreaterThan(0)
  for (const row of rows) {
    const { number, total, vat } = engine.context.rows('orders').find(({ id }) => `order:${id}` === row.dataset['key'])!
    expect(text(row.querySelector('th .watch__number'))).toBe(number)
    // What stands on the transfer: with VAT.
    const amount = row.querySelector<HTMLElement>('[data-label="With VAT"]')!
    expect([amount.dataset['phone'], text(amount)]).toEqual(['detail', new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR' }).format(total + vat)])
  }
})

test('its mark also leads there when the group is folded, and when only my own rows are shown', async () => {
  const { root } = mount(WatchDashboard as Component)
  await settle(8)
  const step = () => root.querySelector('[data-key^="job:"] [data-action="retryJob"]')
  const mark = () => root.querySelector<HTMLButtonElement>('[data-kind="stopped"] button')!
  root.querySelector<HTMLButtonElement>('[data-group="stopped"] [aria-expanded]')!.click()
  await settle(2)
  expect(step()).toBeNull()
  mark().click()
  await settle(4)
  expect(document.activeElement).toBe(step())
  root.querySelector<HTMLInputElement>('[name="whose"][value="mine"]')!.click()
  await settle(8)
  expect(step()).toBeNull()
  mark().click()
  await settle(8)
  expect(root.querySelector<HTMLInputElement>('[name="whose"][value="everyone"]')!.checked).toBe(true)
  expect(document.activeElement).toBe(step())
})

test('a mark leads to its row also when that stands behind the first ones of its group', async () => {
  const { root, engine: { store, context } } = mount(WatchDashboard as Component)
  const broken = store.tables.jobs.find(({ status }) => status === 'failed')!
  for (let index = 0; index < 30; index++) store.insert('jobs', { ...broken, id: `job-b${index}`, finishedAt: new Date(context.clock.now() - (40 - index) * 60_000).toISOString() })
  await settle(8)
  expect(root.querySelector('[data-key="job:job-b29"]')).toBeNull()
  const seen = new Set(rowsOf(root).map((row) => row.dataset['key']))
  expect(seen.has('job:job-b0')).toBe(true)
  const lane = [...root.querySelectorAll<HTMLElement>('[data-event^="stopped:"], [data-event*="stopped"]')].at(-1)!
  lane.click()
  await settle(8)
  const item = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].at(-1)
  item?.click()
  await settle(8)
  expect(document.activeElement?.closest<HTMLElement>('[data-key]')?.dataset['key']).toBe('job:job-b29')
})

test('what breaks off for the same reason again says so', async () => {
  const { root, engine: { store } } = mount(WatchDashboard as Component)
  await settle(8)
  const why = () => text(root.querySelector('[data-key="job:job-2"] [data-label="Why"]'))
  store.update('jobs', 'job-2', { errorClass: 'permanent' })
  await settle(8)
  expect(why()).toEndWith('As long as that is so, it stops there again.')
  store.update('jobs', 'job-2', { errorClass: 'transient' })
  await settle(8)
  expect(why()).not.toContain('again')
})

test('every step says of which record it is', async () => {
  const { root } = mount(WatchDashboard as Component)
  await settle(8)
  const names = rowsOf(root).map((row) => row.querySelector('.ui-table__actions :is(button, a)')!.getAttribute('aria-label')!)
  expect(new Set(names).size).toBe(names.length)
  expect(names.find((name) => name.startsWith('Mark as paid'))).toMatch(/^Mark as paid, SO-\d+, .+/)
})

test('until the answer has come the title speaks of the rows that stand there', async () => {
  const { root, engine } = mount(WatchDashboard as Component)
  await settle(8)
  const before = text(root.querySelector('h1'))
  engine.show('loading')
  root.querySelector<HTMLInputElement>('[name="whose"][value="mine"]')!.click()
  await settle(4)
  expect([text(root.querySelector('h1')), rowsOf(root).length]).toEqual([before, titled(root)])
})

test('until the rows of Mine have come the list says that it is on its way', async () => {
  const { root, engine } = mount(WatchDashboard as Component)
  await settle(8)
  const table = () => root.querySelector('.ui-table__table')!
  expect(table().getAttribute('aria-busy')).toBeNull()
  engine.show('loading')
  root.querySelector<HTMLInputElement>('[name="whose"][value="mine"]')!.click()
  await settle(4)
  expect(table().getAttribute('aria-busy')).toBe('true')
})

test.each(['list', 'panes'] as const)('rows that could not be read again stay, and it is said once that they may be old: %s', async (arrange) => {
  let refuse = false
  const { reads } = starter.handlers
  const read = reads['needs']!
  const needs: typeof read = (...given) => { if (refuse) throw new Refusal('internal'); return read(...given) }
  const world = createFakeEngine({ ...starter, handlers: { ...starter.handlers, reads: { ...reads, needs } } }, { latency: 0 })
  const { root, engine: { store } } = mount(defineComponent(() => () => h(WatchDashboard as Component, { arrange })), () => ({}), {}, world)
  await settle(8)
  const steps = () => root.querySelectorAll('[data-action="payOrders"]').length
  const before = steps()
  refuse = true
  store.update('orders', store.tables.orders.find(({ status }) => status === 'paid')!.id, { status: 'shipped' })
  await settle(8)
  expect(steps()).toBe(before)
  expect(text(root).match(/could not be read again/g)).toHaveLength(1)
  expect(text(root.querySelector('h1'))).toBe('What needs attention')
  refuse = false
  press(root, 'Retry')
  await settle(8)
  expect(text(root)).not.toContain('could not be read again')
  expect(titled(root)).toBeGreaterThan(0)
})

test('without a connection nobody says that nothing is late', async () => {
  const { root, engine } = mount(WatchDashboard as Component)
  engine.show('empty')
  await settle(8)
  expect(text(root.querySelector('h1'))).toBe('Nothing needs attention')
  engine.show('offline')
  await settle(4)
  expect(text(root.querySelector('h1'))).toBe('What needs attention')
  expect(text(root.querySelector('.ui-empty-state'))).toContain('Not up to date')
  expect(text(root.querySelector('.ui-page-header'))).toContain('Connection lost')
  expect(root.querySelector('.day__quiet')).toBeNull()
})

test('without a connection the rows stay and the head says that they are old', async () => {
  const { root, engine } = mount(WatchDashboard as Component)
  await settle(8)
  const before = rowsOf(root).length
  engine.show('offline')
  await settle(4)
  expect(rowsOf(root)).toHaveLength(before)
  expect(text(root)!.match(/Connection lost/g)).toHaveLength(1)
  expect(text(root.querySelector('.ui-page-header'))).toContain('Connection lost')
})

test('the strip is one stop for Tab, and the arrows follow the time', async () => {
  const { root, engine: { store } } = mount(WatchDashboard as Component)
  // At night the day behind may have been an empty one.
  store.tables.orders.slice(0, 3).forEach(({ id }, index) => store.update('orders', id, { createdAt: new Date(Date.now() - (index + 1) * 3_600_000).toISOString() }))
  await settle(8)
  const marks = [...root.querySelectorAll<HTMLElement>('[data-event]')]
  expect(marks.length).toBeGreaterThan(1)
  expect(marks.filter((mark) => mark.tabIndex === 0)).toHaveLength(1)
  marks.find((mark) => mark.tabIndex === 0)!.focus()
  const newest = document.activeElement
  key(newest!, 'ArrowLeft')
  await settle(2)
  expect(document.activeElement).not.toBe(newest)
  expect((document.activeElement as HTMLElement).dataset['event']).toBeDefined()
  key(document.activeElement!, 'End')
  await settle(2)
  expect(document.activeElement).toBe(newest)
})

test('the focus stays with the event when another one comes beside it, and goes on to the oldest when its own leaves the line', async () => {
  const width = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth')
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => 1000 })
  try {
    const at = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString()
    const paid = (id: string, hours: number): DayEvent => ({ id, kind: 'paid', at: at(hours), name: 'Corner Shop', number: id, amount: 10, route: `/orders/${id}` })
    const events = ref([paid('a', 20), paid('b', 12), paid('c', 2)])
    const { root } = mount(defineComponent(() => {
      useI18n({ useScope: 'global', messages })
      return () => h(DayStrip as Component, { events: events.value })
    }))
    await settle(4)
    const mark = (id: string) => root.querySelector<HTMLElement>(`[data-event="${id}"]`)
    mark('c')!.focus()
    events.value = [...events.value, paid('d', 1.9)]
    await settle(4)
    // The two are one Button now, by the name of the newer one.
    expect(mark('c')).toBeNull()
    expect(document.activeElement).toBe(mark('d'))
    mark('a')!.focus()
    events.value = events.value.slice(1)
    await settle(4)
    expect(document.activeElement).toBe(mark('b'))
  } finally {
    if (width) Object.defineProperty(HTMLElement.prototype, 'offsetWidth', width)
    else delete (HTMLElement.prototype as { offsetWidth?: number }).offsetWidth
  }
})

test('nothing to do and nothing to read are told apart', async () => {
  const { root, engine } = mount(WatchDashboard as Component)
  engine.show('error')
  await settle(8)
  expect(root.querySelector('.ui-empty-state')).toBeNull()
  expect(text(root.querySelector('.ui-table__failed'))).toContain('could not be loaded')
  // Nothing came at all: said once, and one press asks for the list and for the day.
  expect(root.querySelector('.day')).toBeNull()
  engine.show('empty')
  await settle(2)
  press(root, 'Retry')
  await settle(8)
  expect(text(root.querySelector('.day__quiet'))).toContain('Nothing has come in')
  expect(text(root.querySelector('h1'))).toBe('Nothing needs attention')
  expect(root.querySelector('.ui-empty-state')).not.toBeNull()
})

test('with more than the server sends, a group says how many there are, and the rest comes into the same list', async () => {
  const { root, engine } = mount(WatchDashboard as Component)
  await settle(8)
  const { orders } = engine.store.tables
  const past = new Date(Date.now() - 3 * 86_400_000).toISOString()
  for (const order of orders.filter((order) => order.status === 'shipped').slice(0, 60)) engine.store.update('orders', order.id, { status: 'open', dueAt: past, paidAt: null, shippedAt: null })
  await settle(8)
  expect(heads(root)['late']).toBeGreaterThan(60)
  expect(rowsOf(root).filter((row) => row.querySelector('[data-late]'))).toHaveLength(needsPerGroup)
  const late = () => rowsOf(root).filter((row) => row.querySelector('[data-late]'))
  const before = late().map((row) => row.dataset['key'])
  const more = root.querySelector<HTMLButtonElement>('[data-group="late"] .ui-table__actions button')!
  expect(text(more)).toBe('Show 25 more')
  more.focus()
  more.click()
  await settle(8)
  expect(late().map((row) => row.dataset['key']).slice(0, needsPerGroup)).toEqual(before)
  expect(late()).toHaveLength(2 * needsPerGroup)
  // One reads on at the first of them.
  expect(document.activeElement?.closest<HTMLElement>('[data-key]')).toBe(late()[needsPerGroup]!)
  const again = root.querySelector<HTMLButtonElement>('[data-group="late"] .ui-table__actions button')!
  expect(text(again)).toBe(`Show ${heads(root)['late']! - 2 * needsPerGroup} more`)
  // Who has gone on to something else before they came stays there.
  again.focus()
  again.click()
  const other = root.querySelector<HTMLInputElement>('[name="whose"]')!
  other.focus()
  await settle(8)
  expect(late().length).toBeGreaterThan(2 * needsPerGroup)
  expect(document.activeElement).toBe(other)
})

test('how long something waits is one unit, never less than a minute, and days go by the calendar', () => {
  const now = new Date('2027-01-14T09:40:00Z')
  expect(['2027-01-14T09:39:58Z', '2027-01-14T09:01:00Z', '2027-01-14T02:14:00Z', '2027-01-13T09:41:00Z', '2026-11-10T09:00:00Z'].map((since) => waited(since, 'en', now)))
    .toEqual(['1 minute', '39 minutes', '7 hours', '23 hours', '65 days'])
  expect(waited('2027-01-12T09:00:00Z', 'de', now)).toBe('2 Tage')
  // 65 days and 18 hours: due on 9 November, so the lists say 66, and "Paid Tuesday" is two days ago on a Thursday.
  expect(waited('2026-11-09T15:00:00Z', 'en', now)).toBe('66 days')
  expect(waited('2027-01-12T15:00:00Z', 'en', now)).toBe('2 days')
})

test('only what nobody has is marked, for somebody has to take it; what waits for the reader says so by its weight', async () => {
  const { root } = mount(WatchDashboard as Component)
  await settle(8)
  const loose = rowsOf(root).filter((row) => row.querySelector('.ui-badge') !== null)
  expect(loose.map((row) => [text(row.querySelector('.ui-badge')), row.dataset['key']!.split(':')[0]])).toEqual([['Nobody', 'job']])
  expect(new Set([...root.querySelectorAll('[data-me]')].map(text))).toEqual(new Set(['You']))
})

// ---- In two panes ----
const Panes = defineComponent(() => () => h(WatchDashboard as Component, { arrange: 'panes' }))
const items = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('.ui-item')]
const numbers = (root: HTMLElement): Record<string, number> => Object.fromEntries([...root.querySelectorAll<HTMLElement>('[data-row^="head:"]')].map((head) => [head.dataset['row']!.slice(5), Number(text(head.querySelector('.ui-item-list__count')))]))

test('in panes stand the same needs in the same order with the same numbers, what is late in the second, each one stop for Tab', async () => {
  const list = mount(WatchDashboard as Component)
  await settle(8)
  const [counts, keys] = [heads(list.root), rowsOf(list.root).map((row) => row.dataset['key'])]
  list.unmount()
  const { root } = mount(Panes)
  await settle(8)
  expect(numbers(root)).toEqual(counts)
  // Also on a phone, where one pane stands under the other: the import that has stopped was below eight late payments.
  expect(items(root).map((row) => row.dataset['row'])).toEqual(keys)
  expect(titled(root)).toBe(keys.length)
  const panes = [...root.querySelectorAll<HTMLElement>('.ui-item-list')]
  expect(panes.map((pane) => Object.keys(numbers(pane)))).toEqual([['stopped', 'waiting'], ['late']])
  expect(panes.map((pane) => pane.querySelectorAll('.ui-item__press[tabindex="0"]').length)).toEqual([1, 1])
  // The amount and the wait are read out as two things.
  expect(text(root.querySelector('.ui-item:has([data-action="payOrders"]) .ui-item__end'))).toMatch(/^€[\d,.]+ \d+ days$/)
})

test('the longest step of a pane keeps its room in every group of it, so that the waits and the owners end on one edge', async () => {
  const { root } = mount(Panes)
  await settle(8)
  const panes = [...root.querySelectorAll<HTMLElement>('.pane')]
  const steps = panes.map((pane) => [...new Set([...pane.querySelectorAll('.ui-item__action')].map(text))])
  // "Run again" stood alone in its group and moved "7 hours" 21px past "2 days".
  expect(steps[0]!.length).toBeGreaterThan(1)
  const longest = (names: string[]) => names.reduce((a, b) => (b.length > a.length ? b : a))
  expect(panes.map((pane) => JSON.parse(pane.style.getPropertyValue('--_step')))).toEqual(steps.map(longest))
  // One below the other on a tablet they are read as one column.
  expect(JSON.parse(panes[0]!.parentElement!.style.getPropertyValue('--_steps'))).toBe(longest(steps.flat()))
})

test('a step in a pane works as in the list, and a pane whose last row has left stays and says so', async () => {
  toasts.length = 0
  const { root, engine } = mount(Panes)
  nobodyOnHold(engine)
  await settle(8)
  const before = numbers(root)
  const { orders } = engine.store.tables
  const first = root.querySelector<HTMLElement>('.ui-item:has([data-action="payOrders"])')!.dataset['row']!
  for (const order of orders.filter((order) => order.status === 'open' && order.dueAt! < new Date().toISOString() && `order:${order.id}` !== first)) engine.store.update('orders', order.id, { status: 'shipped' })
  await settle(8)
  expect(numbers(root)['late']).toBe(1)
  root.querySelector<HTMLButtonElement>(`[data-row="${first}"] [data-action="payOrders"]`)!.click()
  await settle(8)
  expect(numbers(root)).toEqual({ late: 0, stopped: before['stopped']!, waiting: before['waiting']! + 1 })
  expect(root.querySelectorAll('.ui-item-list')).toHaveLength(2)
  expect(text(root.querySelector('.ui-item-list__quiet'))).toBe('Nothing is late.')
})

test('a stopped job in a pane opens nothing and says so, and its mark in the strip leads to its step', async () => {
  const { root } = mount(Panes)
  await settle(8)
  const row = root.querySelector<HTMLElement>('[data-row^="job:"]')!
  expect(row.querySelector('.ui-item__press')!.getAttribute('aria-disabled')).toBe('true')
  root.querySelector<HTMLButtonElement>('[data-kind="stopped"] button')!.click()
  expect(document.activeElement).toBe(row.querySelector('[data-action="retryJob"]'))
})

test('in panes a failure and nothing to do are said once', async () => {
  const { root, engine } = mount(Panes)
  engine.show('error')
  await settle(8)
  expect(root.querySelectorAll('.ui-item-list')).toHaveLength(1)
  expect(text(root.querySelector('.ui-item-list__none'))).toContain('could not be loaded')
  // It said below that the last known data was shown, and there was none.
  expect(root.textContent).not.toContain('last known data')
  engine.show('empty')
  await settle(2)
  press(root, 'Retry')
  await settle(8)
  expect(root.querySelectorAll('.ui-empty-state')).toHaveLength(1)
  expect(text(root.querySelector('h1'))).toBe('Nothing needs attention')
})
