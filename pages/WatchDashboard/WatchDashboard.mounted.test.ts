// WatchDashboard mounted: the title, the groups and the rows count the same, a step takes its row away and
// can be taken back, the address says whose, and what cannot be read is never drawn as nothing to do.
import { expect, test } from 'bun:test'
import { type Component } from 'vue'
import { key, mount, settle } from '../../scripts/test/mount'
import { toasts } from '../../ui/Toast/toast'
import { needsPerGroup } from '../../demo/src/fake/watch'
import { waited } from './needs'
import WatchDashboard from './WatchDashboard.vue'

const text = (node: Element | null | undefined) => node?.textContent?.replace(/\s+/g, ' ').trim() ?? ''
const rowsOf = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('.ui-table__row')]
const heads = (root: HTMLElement): Record<string, number> => Object.fromEntries([...root.querySelectorAll<HTMLElement>('.ui-table__group')].map((head) => [head.dataset['group'], Number(text(head.querySelector('.ui-table__count')))]))
const titled = (root: HTMLElement) => Number(/\d+/.exec(text(root.querySelector('h1')))?.[0])
const press = (root: HTMLElement, name: string) => [...root.querySelectorAll<HTMLElement>('button, a')].find((control) => text(control) === name)!.click()

test('the title is the sum of the groups, each group counts its rows, and the longest wait comes first', async () => {
  const { root, engine } = mount(WatchDashboard as Component)
  await settle(8)
  const counts = heads(root)
  expect(Object.keys(counts)).toEqual(['late', 'stopped', 'waiting'])
  expect(titled(root)).toBe(Object.values(counts).reduce((sum, count) => sum + count, 0))
  expect(rowsOf(root)).toHaveLength(titled(root))
  const open = engine.store.tables.orders.filter((order) => order.status === 'open' && order.dueAt! < new Date().toISOString())
  expect(counts['late']).toBe(open.length)
  const late = rowsOf(root).slice(0, open.length).map((row) => row.querySelector('time')!.dateTime)
  expect(late).toEqual([...late].sort())
})

test('a step moves its row on: paid it waits to be shipped, shipped it is gone, and Undo brings it back', async () => {
  toasts.length = 0
  const { root, engine } = mount(WatchDashboard as Component)
  await settle(8)
  const { late, waiting, stopped } = heads(root) as Record<'late' | 'waiting' | 'stopped', number>
  const id = rowsOf(root)[0]!.dataset['key']!
  const row = () => root.querySelector(`[data-key="${id}"]`)
  row()!.querySelector<HTMLButtonElement>('[data-action="payOrders"]')!.click()
  await settle(8)
  expect(heads(root)).toEqual({ late: late - 1, stopped, waiting: waiting + 1 })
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

test('Mine leaves what waits for the reader, and stands in the address', async () => {
  const { root } = mount(WatchDashboard as Component)
  await settle(8)
  const all = titled(root)
  root.querySelector<HTMLInputElement>('[name="whose"][value="mine"]')!.click()
  await settle(8)
  expect(titled(root)).toBeLessThan(all)
  expect(text(root.querySelector('h1'))).toContain('need')
  expect(rowsOf(root)).toHaveLength(titled(root))
  expect(rowsOf(root).every((row) => row.querySelector('.ui-badge') !== null)).toBe(true)
})

test('a stopped job has no page: its row is no link, its mark in the strip leads to it', async () => {
  const { root } = mount(WatchDashboard as Component)
  await settle(8)
  const row = root.querySelector<HTMLElement>('[data-key^="job:"]')!
  expect(row.querySelector('th a')).toBeNull()
  root.querySelector<HTMLButtonElement>('[data-kind="stopped"] button')!.click()
  expect(document.activeElement).toBe(row.querySelector('[data-action="retryJob"]'))
})

test('the strip is one stop for Tab, and the arrows follow the time', async () => {
  const { root } = mount(WatchDashboard as Component)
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

test('nothing to do and nothing to read are told apart', async () => {
  const { root, engine } = mount(WatchDashboard as Component)
  engine.show('error')
  await settle(8)
  expect(root.querySelector('.ui-empty-state')).toBeNull()
  expect(text(root.querySelector('.ui-table__failed'))).toContain('could not be loaded')
  expect(text(root.querySelector('.day__words'))).toContain('could not be loaded')
  engine.show('empty')
  await settle(2)
  root.querySelector<HTMLButtonElement>('.ui-table__failed button')!.click()
  press(root, 'Retry')
  await settle(8)
  expect(text(root.querySelector('h1'))).toBe('Nothing needs attention')
  expect(root.querySelector('.ui-empty-state')).not.toBeNull()
})

test('with more than the server sends, a group says how many there are and leads to all of them', async () => {
  const { root, engine } = mount(WatchDashboard as Component)
  await settle(8)
  const { orders } = engine.store.tables
  const past = new Date(Date.now() - 3 * 86_400_000).toISOString()
  for (const order of orders.filter((order) => order.status === 'shipped').slice(0, 60)) engine.store.update('orders', order.id, { status: 'open', dueAt: past, paidAt: null, shippedAt: null })
  await settle(8)
  expect(heads(root)['late']).toBeGreaterThan(60)
  expect(rowsOf(root).filter((row) => row.querySelector('[data-late]'))).toHaveLength(needsPerGroup)
  expect(root.querySelector('[data-group="late"] .ui-table__actions a')!.getAttribute('href')).toBe('/orders?tab=open')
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

test('only what waits for the reader has a mark, the names of the others are plain', async () => {
  const { root } = mount(WatchDashboard as Component)
  await settle(8)
  const mine = rowsOf(root).filter((row) => row.querySelector('.ui-badge') !== null)
  expect(mine.length).toBeGreaterThan(0)
  expect(mine.length).toBeLessThan(rowsOf(root).length / 2)
  expect(new Set(mine.map((row) => text(row.querySelector('.ui-badge'))))).toEqual(new Set(['You']))
})
