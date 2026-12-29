// Every figure the specification of the sample lists, worked out again from the rows.
import { beforeEach, describe, expect, test } from 'bun:test'
import { bomOf, hourRate, hoursPer, itemOf, items, language, suppliers } from '../data/catalogue'
import { ops, type State } from '../data/model'
import { seedTables } from '../data/seed'
import { applied, Draft } from './changes'
import { calendar } from './calendar'
import { cheapest, fixesFor, lateFor, withFixes } from './fixes'
import { proposals, totalOf } from './buying'
import { lateOrders, plan, round, sum } from './plan'
import { dayOfWork, offersFor, ordered, promise } from './promise'
import { causeOf, shortages } from './shortages'
import { bookReceipt } from '../commands/store'
import { confirmSalesOrder, saveSalesOrder } from '../commands/selling'
import { moveOperation } from '../commands/planning'

const now = new Date('2027-01-12T08:10').getTime()
const seed = (): State => seedTables(now)
const { dateOf } = calendar(now)
const short = (day: number): string => new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit' }).format(new Date(dateOf(day)))
const orders = (state: State): string[] => lateOrders(plan(state)).orders.map(({ order, ship, late }) => `${order.id} ${short(ship!)} ${late}`)

// Parts in one group stand by their name, and a file before this one may have left the works in German.
beforeEach(() => { language.value = 'en' })

describe('as the day opens', () => {
  test('five customer orders are late, 46,351.70 in all, and 13 are open for 111,012.70', () => {
    const result = plan(seed())
    expect(orders(seed())).toEqual(['SO-4121 28.01. 7', 'SO-4124 22.01. 1', 'SO-4125 28.01. 5', 'SO-4130 28.01. 2', 'SO-4127 01.02. 2'])
    expect(lateOrders(result).total).toBe(46_351.7)
    const open = result.sales.filter(({ order }) => order.status === 'confirmed')
    expect([open.length, sum(open, (each) => each.total)]).toEqual([13, 111_012.7])
    expect(open.filter((each) => each.state === 'ready').map(({ order }) => order.id)).toEqual(['SO-4141'])
  })

  test('the parts that run out, by what hangs on them', () => {
    const state = seed()
    expect(shortages(state, plan(state)).map(({ item, group, short: missing, day, lasts, orders: late, act }) => [item, group, missing, short(day), lasts, late, act && `${act.what} ${short(act.by)}`])).toEqual([
      ['AC-650', 'late', 50, '15.01.', true, 4, undefined],
      ['CS-125', 'late', 10, '19.01.', false, 1, undefined],
      ['TU-6060', 'waits', 42.6, '21.01.', false, 0, undefined],
      ['TP-2000', 'waits', 7, '21.01.', false, 0, undefined],
      ['CB-2', 'soon', 10, '29.01.', true, 0, 'order 13.01.'],
      ['PC-7016', 'soon', 27.2, '25.01.', true, 0, 'order 18.01.'],
      ['TP-1500', 'soon', 5, '29.01.', true, 0, 'approve 19.01.'],
    ])
    expect(plan(state).coverage.find((each) => each.item === 'AC-650')!.balance.slice(0, 15)).toEqual([18, 6, 6, -10, -18, -18, -18, -38, -38, -50, -10, -10, 30, 6, 6])
  })

  test('says of each part why it is missing', () => {
    const state = seed()
    const causes = Object.fromEntries(plan(state).coverage.map((cover) => [cover.item, causeOf(state, cover)]))
    expect(causes['AC-650']).toEqual({ kind: 'moved', order: 'PO-3307', supplier: 'vestrup', quantity: 40, from: 2, day: 10 })
    expect(causes['CS-125']).toMatchObject({ kind: 'arrived', order: 'PO-3318', quantity: 60, dock: 2 })
    expect(causes['TU-6060']).toMatchObject({ kind: 'inspection', lot: 'R-88304', quantity: 96, measured: 2.9 })
    expect(causes['TP-2000']).toEqual({ kind: 'tooLate', order: 'PO-3315', quantity: 12, day: 8 })
    expect(causes['TP-1500']).toEqual({ kind: 'approval', order: 'PO-3324', quantity: 24 })
    expect(causes['CB-2']).toEqual({ kind: 'nothing' })
  })

  test('six proposals to buy, 5,560.80, and what a piece costs to make', () => {
    const list = proposals(seed())
    expect(list.map(({ item, quantity, amount, orderBy, reason }) => [item, quantity, amount, short(orderBy), reason])).toEqual([
      ['LL-12', 10, 514, '12.01.', 'safety'], ['AC-650', 20, 2368, '12.01.', 'safety'], ['CB-2', 24, 1557.6, '13.01.', 'short'],
      ['HS-4', 24, 511.2, '13.01.', 'safety'], ['PC-7016', 50, 395, '18.01.', 'short'], ['LF-M10', 100, 215, '21.01.', 'safety'],
    ])
    expect(sum(list, (each) => each.amount)).toBe(5560.8)
    for (const { id, cost } of items.filter((item) => bomOf(item.id).length > 0)) {
      expect(round(sum(bomOf(id), (line) => line.per * itemOf(line.part).cost) + sum(ops, (op) => hoursPer(id, op)) * hourRate)).toBe(cost)
    }
  })

  test('what the purchase orders come to, and the racks are worth 25,545.60', () => {
    const { purchases, bins } = seed()
    expect(purchases.map((order) => totalOf(order))).toEqual([475, 4736, 5532, 2940, 810, 2263.2, 696, 4736, 6456, 5880, 5240])
    expect(sum(bins, (bin) => bin.quantity * itemOf(bin.item).cost)).toBe(25_545.6)
    for (const bin of bins) expect(bin.quantity).toBeLessThanOrEqual(bin.capacity)
  })
})

describe('fixes for the lifting columns', () => {
  const after = (...keys: string[]): State => {
    const state = seed()
    return withFixes(state, fixesFor(state, 'AC-650').filter((fix) => keys.includes(fix.key))).state
  }
  test('four are offered, each with its day, its cost and what it does alone', () => {
    const state = seed()
    expect(fixesFor(state, 'AC-650').map((fix) => [fix.key, short(fix.day), fix.cost, 4 - lateFor(plan(withFixes(state, [fix]).state), 'AC-650').length])).toEqual([
      ['transfer', '13.01.', 0, 2], ['express', '18.01.', 186, 1], ['second', '20.01.', 364.4, 1], ['later', '26.01.', 0, 0],
    ])
  })
  test('the cheapest of the 16 mixes brings all four back for 186.00', () => {
    const state = seed()
    expect(cheapest(state, 'AC-650', fixesFor(state, 'AC-650'))).toEqual(['transfer', 'express', 'later'])
    const fixed = after('transfer', 'express', 'later')
    expect(orders(fixed)).toEqual(['SO-4124 22.01. 1'])
    expect(shortages(fixed, plan(fixed)).map((each) => each.item)).not.toContain('AC-650')
    expect(orders(after('transfer', 'second'))).toEqual(['SO-4124 22.01. 1', 'SO-4125 22.01. 1', 'SO-4130 28.01. 2'])
  })
  test('the other parts have theirs', () => {
    const state = seed()
    const keys = (item: string): string[] => fixesFor(state, item).map((fix) => `${fix.key} ${short(fix.day)} ${fix.cost}`)
    expect(keys('TU-6060')).toEqual(['release 12.01. 0', 'later 22.01. 0'])
    expect(keys('TP-2000')).toEqual(['later 22.01. 0'])
    expect(keys('CS-125')).toEqual([])
    expect(keys('TP-1500')).toEqual([])
    expect(keys('CB-2')).toEqual(['order 28.01. 1582.1'])
    expect(keys('PC-7016')).toEqual(['order 19.01. 416'])
    // It works, and it has a price: more hours than the day has.
    const moved = withFixes(state, fixesFor(state, 'TP-2000')).state
    expect(plan(moved).load.find((cell) => cell.op === 'assemble' && cell.day === 8)).toMatchObject({ hours: 31.2, capacity: 24 })
    expect(moved.production.find((each) => each.id === 'MO-2212')!.day.pack).toBe(9)
  })
})

test('the story ends with no late order', () => {
  let state = seed()
  expect(promise(state, 'WB-2000', 6)).toMatchObject({ ship: 17, assemble: 15 })
  const draft = state.sales.find((order) => order.id === 'SO-4140')!
  expect(offersFor(state, draft.lines, draft.wanted).offers.map((offer) => `${offer.choice} ${offer.deliveries.map(({ day, pieces }) => `${pieces} on ${short(day)}`).join(' ')}`)).toEqual(['all 6 on 04.02.', 'split 3 on 01.02. 3 on 04.02.', 'wish 6 on 01.02.'])
  expect(offersFor(state, draft.lines, draft.wanted).waitsFor.slice(0, 3)).toEqual([{ part: 'AC-650', day: 15, open: true }, { part: 'CB-2', day: 12, open: true }, { part: 'TU-6060', day: 8, open: false }])

  state = withFixes(state, fixesFor(state, 'AC-650').filter((fix) => fix.key !== 'second')).state
  state = bookReceipt(state, { id: 'PO-3318', counted: [{ item: 'CS-125', bin: 'A-05-1', quantity: 60, damaged: false }], closed: [] }).state
  expect(orders(state)).toEqual([])
  const over = (): string[] => plan(state).load.filter((cell) => cell.hours > cell.capacity).map((cell) => `${cell.op} ${short(cell.day)} ${cell.hours}`)
  expect(over()).toEqual(['assemble 26.01. 26.8', 'pack 27.01. 9'])
  state = moveOperation(state, { id: 'MO-2216', op: 'assemble', day: 11 }).state
  expect(over()).toEqual([])
  expect(state.production.find((each) => each.id === 'MO-2216')!.day.pack).toBe(12)
  state = confirmSalesOrder(state, { id: 'SO-4140', choice: 'all' }).state
  expect(state.sales.find((order) => order.id === 'SO-4140')).toMatchObject({ status: 'confirmed', promised: 14, lines: [{ made: 'MO-2219' }, {}] })
  expect(orders(state)).toEqual([])
})

test('sixty benches are five days at assembly, and the date says so', () => {
  const state = seed()
  const six = offersFor(state, [{ item: 'WB-2000', quantity: 6, price: 0 }], null).ship
  const many = offersFor(state, [{ item: 'WB-2000', quantity: 60, price: 0 }], null).ship
  expect(many).toBeGreaterThanOrEqual(six + 4)
  const draft = state.sales.find((order) => order.id === 'SO-4140')!
  const saved = saveSalesOrder(state, { ...draft, id: draft.id, lines: draft.lines.map((line) => ({ ...line, quantity: 60 })) }).state
  const after = confirmSalesOrder(saved, { id: draft.id, choice: 'all' }).state
  const order = after.sales.find((each) => each.id === draft.id)!
  const made = after.production.filter((each) => each.order === draft.id)
  expect(made.map((each) => each.quantity)).toEqual([12, 12, 12, 12, 12])
  expect(new Set(made.map((each) => each.day.assemble)).size).toBe(5)
  expect(ordered(order.lines).map((same) => `${sum(same, (line) => line.quantity)} ${same[0].item}`)).toEqual(['60 WB-2000', '60 PS-6'])
  const hours = (day: number): number => sum(after.production.filter((each) => each.day.assemble === day), (each) => each.quantity * hoursPer(each.item, 'assemble'))
  for (const { day } of made) expect(hours(day.assemble)).toBeLessThanOrEqual(24)
  expect(order.promised).toBe(Math.max(...made.map((each) => each.day.assemble)) + 2)
})

describe('another quantity on an order that is confirmed', () => {
  const change = (state: State, id: string, quantity: number): State => {
    const order = state.sales.find((each) => each.id === id)!
    return saveSalesOrder(state, { ...order, id, lines: ordered(order.lines).map((same, index) => ({ ...same[0], quantity: index === 0 ? quantity : sum(same, (line) => line.quantity) })) }).state
  }
  /** Its lines and, by the same numbers, the production orders behind them. */
  const made = (state: State, id: string, item: string): string[] => {
    const lines = state.sales.find((each) => each.id === id)!.lines.filter((line) => line.item === item)
    const orders = state.production.filter((each) => each.order === id && each.item === item).map((each) => `${each.quantity} ${each.id}`)
    expect(orders).toEqual(lines.map((line) => `${line.quantity} ${line.made}`))
    return orders
  }
  test('fills the production order there is, then new ones, and back again leaves none behind', () => {
    const more = change(seed(), 'SO-4127', 30)
    expect(made(more, 'SO-4127', 'WB-1500')).toEqual([`${dayOfWork('WB-1500')} MO-2215`, '13 MO-2219', '4 MO-2220'])
    expect(made(change(more, 'SO-4127', 28), 'SO-4127', 'WB-1500')).toEqual(['13 MO-2215', '13 MO-2219', '2 MO-2220'])
    expect(made(change(more, 'SO-4127', 6), 'SO-4127', 'WB-1500')).toEqual(['6 MO-2215'])
  })
  test('leaves alone what the saw has begun: more is a production order of its own, less is refused', () => {
    expect(made(change(seed(), 'SO-4121', 10), 'SO-4121', 'WB-1500')).toEqual(['8 MO-2207', '2 MO-2219'])
    expect(() => change(seed(), 'SO-4121', 7)).toThrow('begun')
  })
})

test('what a colleague cannot see: applied() leaves the state it was given alone', () => {
  const state = seed()
  const before = JSON.stringify(state)
  applied(state, new Draft(state).add({ table: 'bins', remove: 'A-03-2' }).changes)
  expect(JSON.stringify(state)).toBe(before)
  expect(suppliers.every((supplier) => supplier.late.filter((late) => late > 0).length <= supplier.lateDeliveries)).toBe(true)
})
