// What the picture of an order marks as the reason: the one delivery it waits for, or what nobody has ordered.
import { describe, expect, test } from 'bun:test'
import type { LaneItem } from '../../../../../ui/blocks/Lanes/lanes'
import type { ShownChainLine, ShownMissing } from '../world/orderReads'
import type { Words } from '../words'
import { chainRows } from './chain'

const day = (date: string): string => `2027-01-${date}T12:00:00.000Z`
const words = { quantity: (amount: number) => `${amount} pcs`, say: (key: string) => key } as unknown as Words
const text = { t: (key: string) => key, words }
const part = (given: Partial<ShownMissing>): ShownMissing => ({ item: 'AC-650', name: 'Lifting column', unit: 'pcs', op: 'assemble', needed: 60, here: 0, missing: 60, day: day('28'), open: 0, comes: [], ...given })
const coming = (id: string, date: string) => ({ id, quantity: 24, day: day(date), was: null, supplier: 'Vestrup Motion', dock: null })
/** The marks of the part that keeps the order, with what is wrong about each. */
function marks(missing: ShownMissing): [string | undefined, string | undefined][] {
  const line: ShownChainLine = { item: 'WB-1500', name: 'Lift bench', quantity: 30, price: 1, sum: 30, made: 'MO-1', begun: false, ships: day('29'), late: 3, steps: [{ op: 'assemble', day: day('28'), hours: 4, made: 0, state: 'next' }] as unknown as ShownChainLine['steps'], missing: [missing], complete: 0, places: [] }
  const rows = chainRows([line], { promised: day('26'), ships: day('29'), daysLate: 3, lines: [] }, text)
  return rows.find((row) => row.id.endsWith('AC-650'))!.bars.map((bar: LaneItem) => [bar.text, bar.problem])
}

describe('a part that makes an order late', () => {
  test('of two deliveries the last one is the reason, the other one says how much it brings', () => {
    expect(marks(part({ comes: [coming('PO-1', '20'), coming('PO-2', '28')] }))).toEqual([['24 pcs, PO-1', undefined], ['PO-2', 'erp.why.tooLate']])
  })
  test('of which some are on no order, that is the reason, not the delivery before', () => {
    expect(marks(part({ open: 36, comes: [coming('PO-1', '20')] }))).toEqual([['24 pcs, PO-1', undefined], ['', 'erp.why.notOrdered']])
  })
})
