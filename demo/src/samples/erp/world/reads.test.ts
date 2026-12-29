// The figures the views of sales and stock read: they add up to the same rows, whoever asks.
import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { createClock } from '../../../fake/clock'
import { createFakeEngine, type FakeEngine } from '../../../fake/engine'
import { momentOf, provideSample, type SampleContext } from '../../sample'
import type { Tables } from '../data/model'
import { allot, claimsOn } from '../rules/allot'
import { reportPieces } from '../commands/floor'
import { coverage, round, sum } from '../rules/plan'
import { erp } from '.'
import type { Shown } from './calls'
import type { Making } from './hall'
import type { ShownChainLine, WouldShip } from './orderReads'
import type { StockCard, StockFigures } from './stockReads'

const now = '2027-01-12T08:10'
let engine: FakeEngine<Tables, Shown>
beforeEach(() => {
  provideSample({ entry: { now } } as unknown as SampleContext)
  engine = createFakeEngine(erp, { clock: createClock(() => momentOf(now)), latency: 0 })
})
afterAll(() => provideSample(undefined))
const read = async <Data>(name: string, parameters: Record<string, string> = {}): Promise<Data> => (await engine.fetch(`/api/v1/reads/${name}?${new URLSearchParams(parameters)}`)).json() as Promise<Data>
const day = (date: string): string => new Date(`2027-${date}T12:00`).toISOString()

describe('why an order ships on its day', () => {
  test('the last part to come is what the assembly waits for, and it is what is not in the hall yet', async () => {
    const [bench, drawers] = await read<ShownChainLine[]>('chain', { id: 'SO-4121' })
    const last = bench!.missing.at(-1)!
    expect(last).toMatchObject({ item: 'AC-650', op: 'assemble', needed: 16, here: 6, missing: 10, open: 0, day: day('01-26') })
    expect(last.comes).toEqual([{ id: 'PO-3307', quantity: 10, day: day('01-26'), was: day('01-14'), supplier: 'Vestrup Motion', dock: null }])
    expect(bench!.steps.find((step) => step.op === 'assemble')!.day).toBe(last.day)
    expect(bench).toMatchObject({ ships: day('01-28'), late: 9, sum: 8 * bench!.price })
    expect(drawers).toMatchObject({ made: null, steps: [], missing: [], places: ['B-05-1'] })
  })
  test('every need of a part is met from the rack, from a delivery, or is on no order: nothing is given twice', () => {
    const { tables } = engine.store
    for (const { id } of tables.items) {
      const all = allot(coverage(tables, id))
      for (const { demand, here, comes, open } of all) expect(round(here + sum(comes, (share) => share.quantity) + open)).toBe(demand.quantity)
      const bins = tables.bins.filter((bin) => bin.item === id)
      expect(round(sum(bins.flatMap((bin) => claimsOn(tables, bin)), (claim) => claim.quantity))).toBe(round(sum(all, (each) => each.here)))
      for (const bin of bins) expect(sum(claimsOn(tables, bin), (claim) => claim.quantity)).toBeLessThanOrEqual(bin.quantity)
    }
  })
  test('other quantities say what they would do, and nothing was changed by asking', async () => {
    const before = structuredClone(engine.store.tables)
    expect(await read<WouldShip>('wouldShip', { id: 'SO-4127', lines: 'WB-1500:30' })).toEqual({ ships: day('02-05'), late: 8, onTime: [], lateNow: ['SO-4139'], refused: null })
    expect((await read<WouldShip>('wouldShip', { id: 'SO-4130', lines: 'WB-2000:2,PS-6:2' })).onTime).toEqual(['SO-4127'])
    expect((await read<WouldShip>('wouldShip', { id: 'SO-4121', lines: 'WB-1500:3,DR-4:8' })).refused).toEqual({ reason: 'begun', data: { order: 'MO-2207' } })
    expect(engine.store.tables).toEqual(before)
  })
})

test('a step ahead of its day takes its parts from the places it was sent to, not from what others need sooner', async () => {
  const seen: string[] = []
  for (const { id } of engine.store.tables.production) {
    const making = (await read<Making | null>('making', { id }))!
    const step = making.steps.find((each) => each.op === making.row.op)
    if (step === undefined || step.needs.length === 0 || step.needs.some((need) => need.at !== 'racks' || need.missing > 0)) continue
    const { tables } = engine.store
    const before = new Map(tables.bins.map((bin) => [bin.id, bin.quantity]))
    const { state } = reportPieces(tables, { id, op: step.op, good: making.row.quantity - step.made, scrap: 0, reason: '' }, new Date(now).toISOString())
    const taken = [...before].flatMap(([bin, quantity]) => { const left = state.bins.find((each) => each.id === bin)?.quantity ?? 0; return left === quantity ? [] : [`${bin} ${round(quantity - left)}`] })
    expect([id, ...taken.sort()]).toEqual([id, ...step.needs.flatMap((need) => need.places.map((place) => `${place.id} ${place.quantity}`)).sort()])
    seen.push(id)
  }
  expect(seen.length).toBeGreaterThan(3)
})

describe('what lies here', () => {
  test('the head of the page is the sum of its rows', async () => {
    const { tables } = engine.store
    expect(await read<StockFigures>('stock')).toEqual({
      until: day('02-09'), all: tables.items.length, items: new Set(tables.bins.map((bin) => bin.item)).size, bins: tables.bins.length, waiting: ['C-03-1'], coming: [],
      value: Math.round(sum(tables.bins, (bin) => Math.round(bin.quantity * tables.items.find((item) => item.id === bin.item)!.cost * 100))) / 100,
    })
  })
  test('what is left after the last movement of a day is the balance of that day', async () => {
    for (const { id } of engine.store.tables.items) {
      const { hall, days, balance, moves } = await read<StockCard>('stockCard', { item: id })
      days.forEach((date, index) => expect({ id, date, left: moves.filter((move) => move.day <= date).at(-1)?.left ?? hall }).toEqual({ id, date, left: balance[index]! }))
    }
  })
})
