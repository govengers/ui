// What the picture of an order marks as the reason: the one delivery it waits for, or what nobody has ordered.
import { describe, expect, test } from 'bun:test'
import type { LaneItem } from '../../../../../ui/blocks/Lanes/lanes'
import type { ShownChainLine, ShownMissing } from '../world/orderReads'
import type { SalesRow } from '../world/rows'
import type { Words } from '../words'
import { chainRows, closedAtFirst } from './chain'

const day = (date: string): string => `2027-01-${date}T12:00:00.000Z`
const words = { quantity: (amount: number) => `${amount} pcs`, say: (key: string) => key } as unknown as Words
const text = { t: (key: string) => key, words }
const part = (given: Partial<ShownMissing>): ShownMissing => ({ item: 'AC-650', name: 'Lifting column', unit: 'pcs', op: 'assemble', needed: 60, here: 0, missing: 60, day: day('28'), open: 0, comes: [], ...given })
const coming = (id: string, date: string) => ({ id, quantity: 24, day: day(date), was: null, supplier: 'Vestrup Motion', dock: null })
/** The marks of the part that keeps the order, with what is wrong about each. */
function marks(missing: ShownMissing, because = [{ item: missing.item }] as SalesRow['because']): [string | undefined, string | undefined][] {
  const line: ShownChainLine = { item: 'WB-1500', name: 'Lift bench', quantity: 30, price: 1, sum: 30, made: 'MO-1', begun: false, ships: day('29'), late: 3, promised: null, steps: [{ op: 'assemble', day: day('28'), hours: 4, made: 0, state: 'next' }] as unknown as ShownChainLine['steps'], missing: [missing], complete: 0, places: [] }
  const rows = chainRows([line], { promised: day('26'), ships: day('29'), daysLate: 3, because }, text)
  return rows.find((row) => row.id.endsWith('AC-650'))!.bars.map((bar: LaneItem) => [bar.text, bar.problem])
}

describe('a part that makes an order late', () => {
  test('of two deliveries the last one is the reason, the other one says how much it brings', () => {
    expect(marks(part({ comes: [coming('PO-1', '20'), coming('PO-2', '28')] }))).toEqual([['24 pcs, PO-1', undefined], ['PO-2', 'erp.why.tooLate']])
  })
  test('of which some are on no order, that is the reason, not the delivery before', () => {
    expect(marks(part({ open: 36, comes: [coming('PO-1', '20')] }))).toEqual([['24 pcs, PO-1', undefined], ['', 'erp.why.notOrdered']])
  })
  test('one that is not among the reasons of the plan is none, though it comes last', () => {
    expect(marks(part({ comes: [coming('PO-1', '20'), coming('PO-2', '28')] }), [{ item: 'CB-2' }] as SalesRow['because'])).toEqual([['24 pcs, PO-1', undefined], ['24 pcs, PO-2', undefined]])
  })
})

test('of five production orders only the last one is open at first, and each begins with which one it is', () => {
  const lot = (number: number): ShownChainLine => ({ item: 'WB-2000', name: 'Lift bench', quantity: 12, price: 1, sum: 12, made: `MO-${number}`, begun: false, ships: day(`2${number}`), late: 0, promised: null, steps: [{ op: 'assemble', day: day(`1${number}`), hours: 24, made: 0, state: 'next' }] as unknown as ShownChainLine['steps'], missing: [], complete: 0, places: [] })
  const lines = [1, 2, 3, 4, 5].map(lot)
  expect(closedAtFirst(lines, [])).toEqual(['line-0', 'line-1', 'line-2', 'line-3'])
  expect(closedAtFirst(lines.slice(0, 2), [])).toEqual([])
  const heads = chainRows(lines, { promised: day('25'), ships: day('25'), daysLate: 0, because: [] }, text).filter((row) => row.id.startsWith('line-')).map((row) => row.label)
  expect(heads).toEqual([1, 2, 3, 4, 5].map((number) => `MO-${number}, 12 Lift bench`))
})
