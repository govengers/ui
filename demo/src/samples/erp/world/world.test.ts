// The commands over the wire: what each does, why it is refused, and that the way back leads to
// exactly the state before it.
import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { createClock, type Clock } from '../../../fake/clock'
import { createFakeEngine, type FakeEngine } from '../../../fake/engine'
import type { Tables } from '../data/model'
import { momentOf, provideSample, type SampleContext } from '../../sample'
import { spread } from '../rules/incoming'
import { erp } from '.'
import type { Done, Shown } from './calls'
import type { Delivery } from './incoming'
import type { StockFigures } from './stockReads'
import type { Overview, ShortageDetail, ShortageRow, ShownOffers, ToOrder } from './reads'

const now = '2027-01-12T08:10'
let engine: FakeEngine<Tables, Shown>
let clock: Clock
beforeEach(() => {
  provideSample({ entry: { now } } as unknown as SampleContext)
  clock = createClock(() => momentOf(now))
  engine = createFakeEngine(erp, { clock, latency: 0 })
})
afterAll(() => provideSample(undefined))

async function ask(path: string, init?: RequestInit): Promise<{ status: number; body: any }> {
  const answer = await engine.fetch(`/api/v1${path}`, init)
  return { status: answer.status, body: answer.status === 204 ? undefined : await answer.json() }
}
const read = async <Data>(name: string, parameters: Record<string, string> = {}): Promise<Data> => (await ask(`/reads/${name}?${new URLSearchParams(parameters)}`)).body as Data
async function call(name: string, body?: object, id?: string): Promise<{ status: number; body: Done & { undo: string; code?: string; fields?: Record<string, string> } }> {
  return ask(`/calls/${name}${id === undefined ? '' : `?id=${id}`}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) })
}
const day = (date: string): string => new Date(`2027-${date}T12:00`).toISOString()
const state = (): Tables => structuredClone(engine.store.tables)

const commands: [name: string, body: object | undefined, id: string | undefined, kinds: string[]][] = [
  ['applyFixes', { item: 'AC-650', fixes: [{ key: 'transfer' }, { key: 'express' }, { key: 'later' }] }, undefined, ['fix.transfer', 'fix.express', 'fix.later']],
  ['applyFixes', { item: 'AC-650', fixes: [{ key: 'second' }] }, undefined, ['fix.second']],
  ['applyFixes', { item: 'CB-2', fixes: [{ key: 'order' }] }, undefined, ['fix.order']],
  ['promiseNewDates', { orders: [{ id: 'SO-4121', promised: day('01-28') }, { id: 'SO-4125', promised: day('01-29') }] }, undefined, ['promised', 'promised']],
  ['moveOperation', { op: 'assemble', day: day('01-27') }, 'MO-2216', ['moved']],
  ['releaseProduction', { orders: [{ id: 'MO-2209' }, { id: 'MO-2211' }] }, undefined, ['released', 'released']],
  ['startOperation', undefined, 'MO-2209', ['started']],
  ['pauseOperation', { reason: 'blade' }, 'MO-2207', ['paused']],
  ['reportPieces', { good: 3, scrap: 0 }, 'MO-2207', ['reported']],
  ['reportPieces', { good: 2, scrap: 1, reason: 'cut wrong' }, 'MO-2207', ['reported']],
  ['placePurchase', { supplier: 'quindel', lines: [{ item: 'CB-2', quantity: 24 }, { item: 'HS-4', quantity: 24 }, { item: 'LL-12', quantity: 10 }] }, undefined, ['ordered']],
  ['approvePurchase', undefined, 'PO-3324', ['approved']],
  ['returnPurchase', { reason: 'Two weeks is early enough.' }, 'PO-3325', ['returned']],
  ['askEarlierDate', undefined, 'PO-3321', ['askedEarlier']],
  ['askEarlierDate', undefined, 'PO-3303', ['askedWhen']],
  ['bookReceipt', { counted: [{ item: 'CS-125', bin: 'A-05-1', quantity: 60, damaged: false }], rest: 'close' }, 'PO-3318', ['booked']],
  ['bookReceipt', { counted: [{ item: 'CS-125', bin: 'A-05-1', quantity: 44, damaged: false }, { item: 'CS-125', bin: 'A-05-2', quantity: 4, damaged: true }], rest: 'later' }, 'PO-3318', ['booked', 'damaged']],
  ['registerArrival', { dock: 3 }, 'PO-3309', ['arrived']],
  ['releaseInspection', { bin: 'C-03-1' }, undefined, ['fix.release']],
  ['moveStock', { from: 'E-01-1', to: 'A-03-3', quantity: 10 }, undefined, ['fix.transfer']],
  ['moveStock', { from: 'A-03-2', to: 'A-03-1', quantity: 5 }, undefined, ['movedStock']],
  ['correctStock', { bin: 'A-04-2', quantity: 30, reason: 'Counted twice' }, undefined, ['corrected']],
  ['correctStock', { bin: 'A-04-2', quantity: 0, reason: 'Not there' }, undefined, ['corrected']],
  ['correctStock', { bin: 'A-05-3', item: 'CS-125', quantity: 12, before: 0, reason: 'Found while counting' }, undefined, ['corrected']],
  ['saveSalesOrder', { customer: 'pellwitz', wanted: day('02-05'), lines: [{ item: 'PT-1800', quantity: 3 }] }, undefined, ['drafted']],
  ['saveSalesOrder', { id: 'SO-4139', customer: 'kettwich', wanted: null, lines: [{ item: 'WB-1500', quantity: 10 }] }, undefined, ['changed']],
  ['confirmSalesOrder', { choice: 'split' }, 'SO-4140', ['confirmed', 'planned', 'planned']],
  ['shipSalesOrder', undefined, 'SO-4141', ['shipped']],
  ['cancelSalesOrder', undefined, 'SO-4121', ['cancelled', 'forStock']],
  ['cancelSalesOrder', undefined, 'SO-4140', []],
]

describe('every command', () => {
  test.each(commands)('%s %j %s: undone, it leaves nothing behind, and redo does it again', async (name, body, id, kinds) => {
    const before = state()
    const answer = await call(name, body, id)
    expect([answer.status, answer.body.fields]).toEqual([200, undefined])
    expect(answer.body.done.map((each) => each.kind)).toEqual(kinds)
    const after = state()
    expect(after).not.toEqual(before)
    const back = await call('undo', { undo: answer.body.undo })
    expect(state()).toEqual(before)
    await call('undo', { undo: back.body.undo })
    expect(state()).toEqual(after)
  })

  test('a whole morning, taken back step by step, is the morning before it began', async () => {
    const before = state()
    const undo: string[] = []
    // Each on top of the ones before it; what does not go any more is refused and changes nothing.
    for (const [name, body, id] of commands) {
      const answer = await call(name, body, id)
      if (answer.status === 200) undo.push(answer.body.undo)
    }
    expect(undo.length).toBeGreaterThan(18)
    for (const token of undo.reverse()) expect((await call('undo', { undo: token })).status).toBe(200)
    expect(state()).toEqual(before)
  })
})

test.each([
  ['moveOperation', { op: 'assemble', day: day('01-22') }, 'MO-2215', { reason: 'before', order: 'MO-2215', op: 'assemble', before: 'coat', until: day('01-22'), day: day('01-25') }],
  ['moveOperation', { op: 'pack', day: day('01-23') }, 'MO-2215', { reason: 'weekend' }],
  ['moveOperation', { op: 'saw', day: day('01-14') }, 'MO-2207', { reason: 'started' }],
  // Four steps come after it, and the plan ends on 9 February.
  ['moveOperation', { op: 'saw', day: day('02-04') }, 'MO-2218', { reason: 'tooFar', op: 'saw', day: day('02-03') }],
  ['releaseProduction', { orders: [{ id: 'MO-2209' }, { id: 'MO-2212' }] }, undefined, { reason: 'tooSoon', order: 'MO-2212', day: day('01-18') }],
  ['promiseNewDates', { orders: [{ id: 'SO-4121', promised: day('01-25') }] }, undefined, { reason: 'tooEarly', order: 'SO-4121', day: day('01-28') }],
  // The day it would ship is another one than when somebody chose the new date.
  ['promiseNewDates', { orders: [{ id: 'SO-4121', promised: day('01-29'), ships: day('01-27') }] }, undefined, { reason: 'offerGone' }],
  ['placePurchase', { supplier: 'vestrup', lines: [{ item: 'AC-650', quantity: 23 }] }, undefined, { reason: 'pack', quantity: '10', least: '20' }],
  ['bookReceipt', { counted: [{ item: 'CS-125', bin: 'A-05-1', quantity: 95, damaged: false }], rest: 'close' }, 'PO-3318', { reason: 'noRoom', bin: 'A-05-1', quantity: '90' }],
  ['bookReceipt', { counted: [{ item: 'CS-125', bin: 'A-03-2', quantity: 5, damaged: false }], rest: 'close' }, 'PO-3318', { reason: 'otherItem', item: 'AC-650' }],
  ['moveStock', { from: 'C-03-1', to: 'E-04-1', quantity: 5 }, undefined, { reason: 'notReleased', bin: 'C-03-1' }],
  ['correctStock', { bin: 'A-04-2', item: 'CS-125', quantity: 5, before: 0, reason: 'Found' }, undefined, { reason: 'otherItem' }],
  ['correctStock', { bin: 'A-05-3', quantity: 5, reason: 'Found' }, undefined, { reason: 'gone' }],
  // While somebody counted, the last of it was taken away.
  ['correctStock', { bin: 'A-05-3', item: 'CS-125', quantity: 5, before: 8, reason: 'Counted' }, undefined, { reason: 'booksMoved', bin: 'A-05-3', quantity: '0' }],
  ['registerArrival', { dock: 2 }, 'PO-3309', { reason: 'dockTaken', order: 'PO-3318' }],
  ['registerArrival', { dock: 3 }, 'PO-3318', { reason: 'notOnTheWay' }],
  // A date is confirmed as somebody saw it: a plan that has moved since is no yes.
  ['confirmSalesOrder', { choice: 'all', dates: [{ day: day('02-03') }] }, 'SO-4140', { reason: 'offerGone' }],
  ['shipSalesOrder', undefined, 'SO-4116', { reason: 'notReady', day: day('01-13') }],
  ['reportPieces', { good: 1, scrap: 1 }, 'MO-2207', { reason: 'reasonMissing' }],
  ['reportPieces', { good: 4, scrap: 0 }, 'MO-2207', { reason: 'tooMany', quantity: '3' }],
  ['reportPieces', { op: 'weld', good: 3, scrap: 0 }, 'MO-2207', { reason: 'notRunning', op: 'weld' }],
  ['applyFixes', { item: 'CS-125', fixes: [{ key: 'transfer' }] }, undefined, { reason: 'fixGone' }],
  ['approvePurchase', undefined, 'PO-3307', { reason: 'decided' }],
  ['finishService', undefined, 'PO-3307', { reason: 'noService' }],
] as const)('%s is refused with its reason', async (name, body, id, fields) => {
  const before = state()
  const answer = await call(name, body, id)
  expect(answer.status).toBe(409)
  expect(answer.body.fields).toMatchObject(fields)
  expect(state()).toEqual(before)
})

describe('what a change does to the others', () => {
  test('the overview, the list and the detail agree, before the fix and after it', async () => {
    expect(await read<Overview>('overview')).toMatchObject({ late: { orders: 5, total: 46_351.7 }, open: { orders: 13, total: 111_012.7 }, holdUps: 4, soon: 3, atGate: 2, toApprove: 3 })
    const detail = await read<ShortageDetail>('shortage', { item: 'AC-650', fixes: 'transfer,express,later' })
    expect(detail).toMatchObject({ whereabouts: { hall: 18, dockside: 10, inspection: 0, onOrder: 80 }, cheapest: ['transfer', 'express', 'later'], cause: { kind: 'moved', data: { supplierName: 'Vestrup Motion', from: day('01-14'), day: day('01-26') } } })
    expect(detail.draft).toMatchObject({ cost: 186, short: 0, late: 0, lateTotal: 0, overload: [{ op: 'assemble', day: day('01-26'), hours: 26.8, capacity: 24 }, { op: 'pack', day: day('01-27'), hours: 9, capacity: 8 }] })
    expect(detail.orders.map((order) => [order.id, order.late, order.then.late])).toEqual([['SO-4121', 9, 0], ['SO-4125', 7, 0], ['SO-4130', 2, 0], ['SO-4127', 4, 0]])
    expect((await read<ShortageDetail>('shortage', { item: 'AC-650' })).orders.reduce((total, order) => total + order.total, 0)).toBe(40_372.7)

    const { body } = await call('applyFixes', { item: 'AC-650', fixes: [{ key: 'transfer' }, { key: 'express' }, { key: 'later' }] })
    expect(body.effect).toEqual({ onTime: ['SO-4121', 'SO-4125', 'SO-4127', 'SO-4130'], late: [], covered: ['AC-650'], short: [], runsOut: [], lateNow: 1 })
    expect(await read<Overview>('overview')).toMatchObject({ late: { orders: 1, total: 5979 }, holdUps: 3 })
    expect((await read<ShortageRow[]>('shortages')).map((each) => each.item)).not.toContain('AC-650')
    const { purchases, transfers, production } = engine.store.tables
    expect(purchases.find((order) => order.id === 'PO-3307')).toMatchObject({ lines: [{ quantity: 30, due: 4 }, { quantity: 10, due: 10 }], charges: [{ amount: 186 }] })
    expect(transfers.at(-1)).toMatchObject({ id: 'TR-0187', quantity: 10, due: 1 })
    expect(production.find((order) => order.id === 'MO-2215')!.day).toMatchObject({ assemble: 10, pack: 11 })
  })

  test('of an order with two trucks only the late one gets a new date', async () => {
    await call('confirmSalesOrder', { choice: 'split' }, 'SO-4140')
    const trucks = () => engine.context.shown('sales', 'SO-4140').trucks
    expect(trucks()).toMatchObject([{ promised: day('02-01'), late: 0 }, { promised: day('02-04'), late: 0 }])
    await call('promiseNewDates', { orders: [{ id: 'SO-4140', was: day('02-04'), promised: day('02-08') }] })
    expect(trucks()).toMatchObject([{ promised: day('02-01') }, { promised: day('02-08') }])
    await call('promiseNewDates', { orders: [{ id: 'SO-4140', was: day('02-01'), promised: day('02-08') }] })
    expect(trucks()).toMatchObject([{ promised: day('02-08') }])
  })

  test('two trucks of one order that get new dates in one go keep them apart', async () => {
    await call('confirmSalesOrder', { choice: 'split' }, 'SO-4140')
    const trucks = () => engine.context.shown('sales', 'SO-4140').trucks
    // The first one moves to the day the second one had.
    await call('promiseNewDates', { orders: [{ id: 'SO-4140', was: day('02-01'), promised: day('02-04') }, { id: 'SO-4140', was: day('02-04'), promised: day('02-08') }] })
    expect(trucks()).toMatchObject([{ promised: day('02-04') }, { promised: day('02-08') }])
    const { status, body } = await call('promiseNewDates', { orders: [{ id: 'SO-4140', was: day('02-01'), promised: day('02-10') }] })
    expect([status, body.fields?.['reason']]).toEqual([409, 'offerGone'])
  })

  test('of two deliveries the one that is ready leaves alone, and calling the order off keeps what has left', async () => {
    const [chairs, lamps] = engine.store.tables.sales.find(({ id }) => id === 'SO-4141')!.lines
    engine.context.update('sales', 'SO-4141', { promised: 14, lines: [{ ...chairs!, promised: 1 }, { ...lamps!, quantity: 60, promised: 14 }] })
    const order = () => engine.context.shown('sales', 'SO-4141')
    const stock = (item: string): number => engine.context.shown('items', item).hall
    const before = [stock('DR-4'), stock('LL-12')]
    expect(order()).toMatchObject({ state: 'ready', promised: day('01-13'), trucks: [{ ready: true, gone: false }, { ready: false, gone: false }] })
    const { body } = await call('shipSalesOrder', undefined, 'SO-4141')
    expect(body.done.map(({ kind }) => kind)).toEqual(['shippedPart'])
    expect([stock('DR-4'), stock('LL-12')]).toEqual([before[0]! - 4, before[1]!])
    expect(order()).toMatchObject({ status: 'confirmed', promised: day('02-01'), lines: [{ gone: true }, { gone: false }], trucks: [{ gone: true }, { gone: false }] })
    expect((await call('shipSalesOrder', undefined, 'SO-4141')).body.fields).toMatchObject({ reason: 'notReady' })
    await call('cancelSalesOrder', undefined, 'SO-4141')
    expect(order()).toMatchObject({ status: 'shipped', lines: [{ item: 'DR-4', quantity: 4 }] })
    await call('undo', { undo: body.undo })
  })

  test('the date of an order waits for what every one of its lines needs, not only for the last one', async () => {
    const open = async (lines: string): Promise<string[]> => (await read<ShownOffers>('offers', { lines, wanted: '' })).waitsFor.filter(({ open }) => open).map(({ part }) => part)
    const [benches, tables] = [await open('WB-1500:24'), await open('PT-1800:10')]
    expect([benches.length > 0, tables.length > 0]).toEqual([true, true])
    expect(await open('WB-1500:24,PT-1800:10')).toEqual(expect.arrayContaining([...benches, ...tables]))
  })

  test('two lines of one thing from stock are not promised the same pieces', async () => {
    const ship = async (lines: string): Promise<string> => (await read<ShownOffers>('offers', { lines, wanted: '' })).ship
    expect(await ship('DR-4:8,DR-4:8')).toBe(await ship('DR-4:16'))
    expect(await ship('DR-4:8')).not.toBe(await ship('DR-4:16'))
  })

  test('what the truck brings to a place has its room there before it is there', async () => {
    await call('moveStock', { from: 'E-01-1', to: 'A-05-3', quantity: 10 })
    expect((await read<StockFigures>('stock')).coming).toMatchObject([{ item: 'AC-650', quantity: 10, from: 'E-01-1', to: 'A-05-3', day: day('01-13') }])
    expect((await call('moveStock', { from: 'A-04-2', to: 'A-05-3', quantity: 1 })).body.fields).toMatchObject({ reason: 'noRoom', quantity: '0' })
    expect((await call('moveStock', { from: 'A-03-2', to: 'A-05-3', quantity: 11 })).body.fields).toMatchObject({ reason: 'noRoom', quantity: '10' })
    expect((await call('moveStock', { from: 'A-03-2', to: 'A-05-3', quantity: 10 })).status).toBe(200)
  })

  test('what was measured goes with the lot when it is put somewhere else', async () => {
    const [lot] = engine.store.tables.inspections
    await call('moveStock', { from: 'C-03-1', to: 'C-04-1', quantity: 90 })
    expect(engine.context.shown('bins', 'C-04-1').measured).toMatchObject({ value: lot!.measured })
    // In two places it is still one release that helps.
    expect((await read<ShortageDetail>('shortage', { item: 'TU-6060' })).fixes.filter(({ key }) => key === 'release')).toMatchObject([{ data: { quantity: 96 } }])
    engine.context.update('inspections', lot!.id, { measured: lot!.upper + 1 })
    expect((await call('releaseInspection', { bin: 'C-04-1' })).body.fields).toMatchObject({ reason: 'outOfLimits' })
    expect((await read<ShortageDetail>('shortage', { item: 'TU-6060' })).fixes.some(({ key }) => key === 'release')).toBe(false)
  })

  test('castors booked in free the test tables, and the last late order is on time', async () => {
    const { body } = await call('bookReceipt', { counted: [{ item: 'CS-125', bin: 'A-05-1', quantity: 60, damaged: false }], rest: 'close' }, 'PO-3318')
    expect(body.effect).toMatchObject({ onTime: ['SO-4124'], covered: ['CS-125'] })
    expect(engine.context.shown('bins', 'A-05-1').quantity).toBe(90)
    expect(await read<Overview>('overview')).toMatchObject({ atGate: 1 })
  })

  test('the rest of a delivery is expected again, and stays in the list of what was booked in', async () => {
    await call('bookReceipt', { counted: [{ item: 'CS-125', bin: 'A-05-1', quantity: 44, damaged: false }, { item: 'CS-125', bin: 'A-05-2', quantity: 4, damaged: true }], rest: 'later' }, 'PO-3318')
    const all = await read<Delivery[]>('deliveries')
    const castors = all.find((each) => each.id === 'PO-3318')!
    expect(castors).toMatchObject({ stage: 'later', dock: null, arrivedAt: null, lines: [{ received: 48, open: 12 }], booked: [{ quantity: 44, damaged: false }, { bin: 'A-05-2', quantity: 4, damaged: true }] })
    expect(all.map((each) => each.stage).slice(0, 3)).toEqual(['gate', 'today', 'overdue'])
  })

  test('a part that is booked in leaves the other part on its day, and what never comes is off the order', async () => {
    await call('applyFixes', { item: 'AC-650', fixes: [{ key: 'express' }] })
    await call('registerArrival', { dock: 3 }, 'PO-3307')
    const columns = async () => (await read<Delivery[]>('deliveries')).find((each) => each.id === 'PO-3307')!
    const order = () => engine.store.tables.purchases.find((each) => each.id === 'PO-3307')!
    const truck = (quantity: number) => ({ counted: spread(engine.store.tables.bins, 'AC-650', quantity).puts.map((put) => ({ ...put, item: 'AC-650', damaged: false })) })
    // One line for each item, with what this truck brings.
    expect((await columns()).lines).toEqual([expect.objectContaining({ item: 'AC-650', ordered: 40, open: 30, received: 0, later: { quantity: 10, day: day('01-26') } })])
    const before = state()
    await call('bookReceipt', { ...truck(30), rest: 'close' }, 'PO-3307')
    expect(order()).toMatchObject({ status: 'ordered', lines: [{ quantity: 30, received: 30, due: 4 }, { quantity: 10, received: 0, due: 10 }] })
    expect(await columns()).toMatchObject({ stage: 'later', lines: [{ open: 10, received: 30 }] })
    // Three are missing and never come: the other ten still do.
    Object.assign(engine.store.tables, structuredClone(before))
    await call('bookReceipt', { ...truck(27), rest: 'close' }, 'PO-3307')
    expect(order()).toMatchObject({ status: 'ordered', lines: [{ quantity: 27, received: 27 }, { quantity: 10, received: 0, due: 10 }] })
    // All of it on the first truck.
    Object.assign(engine.store.tables, structuredClone(before))
    await call('bookReceipt', { ...truck(40), rest: 'close' }, 'PO-3307')
    expect(order()).toMatchObject({ status: 'received', lines: [{ received: 30 }, { received: 10 }] })
  })

  test('what was counted without a line is written down at the time it was counted', async () => {
    const at = new Date('2027-01-12T07:42').toISOString()
    await call('reportPieces', { good: 1, scrap: 0, at }, 'MO-2207')
    expect(engine.store.tables.history.at(-1)).toMatchObject({ kind: 'reported', at })
    // Nobody counts tomorrow.
    await call('reportPieces', { good: 1, scrap: 0, at: new Date('2027-01-13T07:42').toISOString() }, 'MO-2207')
    expect(engine.store.tables.history.at(-1)!.at.slice(0, 10)).toBe('2027-01-12')
  })

  test('scrap takes its tube from the rack once more; the last pieces hand the order on', async () => {
    await call('reportPieces', { good: 0, scrap: 2, reason: 'cut wrong' }, 'MO-2207')
    expect(engine.context.shown('items', 'TU-6060').hall).toBe(307.6)
    await call('reportPieces', { good: 3, scrap: 0 }, 'MO-2207')
    expect(engine.context.shown('production', 'MO-2207')).toMatchObject({ op: 'weld', steps: [{ state: 'done', made: 8 }, { state: 'next' }, {}, { waitsFor: [{ item: 'AC-650' }] }, {}] })
  })

  test('the last step makes the order ready to ship', async () => {
    expect(engine.context.shown('sales', 'SO-4116').state).toBe('inProduction')
    await call('reportPieces', { good: 7, scrap: 0 }, 'MO-2202')
    expect(engine.context.shown('sales', 'SO-4116')).toMatchObject({ state: 'ready', daysLate: 0 })
    expect((await call('shipSalesOrder', undefined, 'SO-4116')).status).toBe(200)
  })

  test('an order called off gives its columns to the ones behind it', async () => {
    const { body } = await call('cancelSalesOrder', undefined, 'SO-4121')
    expect(body.effect.onTime).toEqual(['SO-4127'])
    expect(engine.store.tables.production.find((order) => order.id === 'MO-2207')!.order).toBeUndefined()
  })

  test('thirty columns reach free delivery; above 5,000.00 an order waits for approval', async () => {
    // What cannot wait stands first, however small it is.
    const [quindel, vestrup] = await read<ToOrder[]>('toOrder')
    expect([quindel, vestrup]).toMatchObject([{ supplier: 'quindel', goods: 2582.8, freight: 0 }, { supplier: 'vestrup', goods: 2368, freight: 48 }])
    await call('placePurchase', { supplier: 'vestrup', lines: [{ item: 'AC-650', quantity: 30 }] })
    await call('placePurchase', { supplier: 'vestrup', lines: [{ item: 'AC-650', quantity: 50 }] })
    expect(engine.context.rows('purchases').slice(-2)).toMatchObject([{ id: 'PO-3327', status: 'ordered', total: 3552 }, { id: 'PO-3328', status: 'approval', total: 5920 }])
    expect(engine.context.shown('purchases', 'PO-3324').approveBy).toBe(day('01-19'))
  })

  test('a notice waits for as long as its order does', async () => {
    const waits = () => engine.context.rows('notices').filter(({ open }) => open).map(({ order, due }) => [order, due])
    // As many as purchasing has under "To approve"; the price rises on 1 February, so the last day is the one before.
    expect(waits()).toEqual([['PO-3324', '2027-01-19'], ['PO-3325', '2027-01-29'], ['PO-3326', '2027-01-29']])
    expect([(await read<{ needsYou: number }>('noticeCount')).needsYou, (await read<{ toApprove: { orders: number } }>('buying')).toApprove.orders]).toEqual([3, 3])
    await call('approvePurchase', undefined, 'PO-3324')
    expect(waits().map(([order]) => order)).toEqual(['PO-3325', 'PO-3326'])
  })

  test('a supplier who is asked answers a moment later: late goods get a day, a part may come faster, the rest stays', async () => {
    const pass = (): void => clock.set(clock.now() + 41_000)
    const newest = () => engine.context.rows('notices').at(-1)!
    await call('askEarlierDate', undefined, 'PO-3303')
    expect(engine.context.shown('purchases', 'PO-3303')).toMatchObject({ overdue: 2, askedAt: expect.any(String) })
    pass()
    expect(engine.context.shown('purchases', 'PO-3303')).toMatchObject({ overdue: 0, due: day('01-13'), was: day('01-08'), askedAt: null })
    expect(newest()).toMatchObject({ title: 'Quindel Elektronik brings PO-3303 on 13\u00a0Jan', body: 'It was due on 8\u00a0Jan.', route: '/purchasing?tab=open&item=PO-3303', readAt: null })
    await call('askEarlierDate', undefined, 'PO-3307')
    pass()
    expect(newest()).toMatchObject({ title: 'Vestrup Motion can send part of PO-3307 on 18\u00a0Jan', route: '/?part=AC-650' })
    await call('askEarlierDate', undefined, 'PO-3311')
    pass()
    expect(newest().title).toBe('Radevik Stahl cannot bring PO-3311 before 22\u00a0Jan')
    expect(engine.context.shown('purchases', 'PO-3311').due).toBe(day('01-22'))
    // One question has one answer.
    await call('askEarlierDate', undefined, 'PO-3315')
    expect((await call('askEarlierDate', undefined, 'PO-3315')).body.fields).toMatchObject({ reason: 'asked', supplierName: 'Moorwald Holzwerk' })
    pass()
    // Taken back before the answer, nobody was asked.
    const { undo } = (await call('askEarlierDate', undefined, 'PO-3315')).body
    await call('undo', { undo })
    pass()
    expect(engine.context.rows('notices').filter(({ title }) => title.includes('PO-3315'))).toHaveLength(1)
  })

  test('the news are written in the language of whoever reads them', async () => {
    const titles = () => engine.context.rows('notices').map(({ title }) => title)
    expect(titles()[0]).toBe('Vestrup Motion moved PO-3307 to 26\u00a0Jan')
    await call('saveLanguage', { language: 'de' })
    expect(titles()).toEqual(['Vestrup Motion liefert PO-3307 erst am 26.\u00a0Jan.', ...['PO-3324', 'PO-3325', 'PO-3326'].map((id) => `Tamara Wiesing bittet dich, ${id} zu genehmigen`), 'Rohrcharge R-88304 gemessen, 2,9 mm', 'MO-2202 ist beim Prüfen und Packen'])
  })

  test('the earliest date of a new order', async () => {
    const { waitsFor, ...answer } = await read<ShownOffers>('offers', { lines: 'WB-2000:6,PS-6:6', wanted: day('02-01') })
    const [benches, strips] = [(quantity: number) => ({ name: 'Lift bench 2000 × 800', quantity }), { name: 'Power strip, 6 sockets', quantity: 6 }]
    expect(answer).toEqual({
      ship: day('02-04'), after: 3, build: 2,
      offers: [
        { choice: 'all', deliveries: [{ day: day('02-04'), goods: [benches(6), strips] }] },
        { choice: 'split', deliveries: [{ day: day('02-01'), goods: [benches(3), strips] }, { day: day('02-04'), goods: [benches(3)] }] },
        { choice: 'wish', deliveries: [{ day: day('02-01'), goods: [benches(6), strips] }] },
      ],
    })
    // Neither is on an order yet: the date holds if somebody orders them today.
    expect(waitsFor.slice(0, 2)).toEqual([{ part: 'AC-650', name: 'Lifting column, 650 mm', day: day('02-02'), open: true }, { part: 'CB-2', name: 'Control box, 2 channels', day: day('01-28'), open: true }])
    // What is here already keeps nobody waiting.
    expect(waitsFor.every((part) => part.day > day('01-12'))).toBe(true)
    expect(await read<ShownOffers | null>('offers')).toBeNull()
  })
})
