// What the form of an order makes of a saved one, and what of it counts.
import { expect, test } from 'bun:test'
import type { SalesRow, ShownLine } from '../world/rows'
import { askOf, contentOf, isOpen } from './draft'

const line = (item: string, quantity: number, promised: string | null = null): ShownLine => ({ item, name: item, quantity, price: 10, sum: quantity * 10, made: [], gone: false, promised })
const row = { customer: 'rimsdal', wanted: '2027-02-01T12:00:00.000Z', lines: [line('WB-2000', 3, '2027-02-01'), line('PS-6', 6, '2027-02-01'), line('WB-2000', 3, '2027-02-04')] } as unknown as SalesRow

test('the same order once more has one line for what left with two trucks, and no date yet', () => {
  const { wanted, lines } = contentOf(row, true)
  expect([wanted, lines.map(({ item, quantity }) => `${quantity} ${item}`)]).toEqual([null, ['6 WB-2000', '6 PS-6']])
  expect(contentOf(row)).toMatchObject({ wanted: '2027-02-01', lines: [{ quantity: 3 }, { quantity: 6 }, { quantity: 3 }] })
})

test('the plan is asked for no date while one line says no number of pieces', () => {
  const content = contentOf(row, true)
  expect(askOf(content)).toEqual({ lines: 'WB-2000:6,PS-6:6', wanted: '' })
  for (const quantity of [0, -2, 1.5, 241, undefined]) {
    const lines = content.lines.map((each, index) => (index === 0 ? { ...each, quantity } : each)) as typeof content.lines
    expect(isOpen(lines[0]!)).toBe(true)
    expect(askOf({ ...content, lines }).lines).toBe('')
  }
  // The empty row at the end has no item yet: it is no line.
  expect(isOpen({ id: 'next', text: '' })).toBe(false)
})
