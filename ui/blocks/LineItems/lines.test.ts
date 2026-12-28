// What lines come to, to the cent.
import { describe, expect, test } from 'bun:test'
import { amountOf, dealt, isBlank, percentOf, sumLines, taxWithin, type Line, type Tax } from './lines'

const taxes: Tax[] = [
  { value: 'reduced', label: '7 %', rate: 7 },
  { value: 'full', label: '19 %', rate: 19 },
  { value: 'eu', label: '0 %, EU', rate: 0 },
]
const line = (id: string, quantity: number | null, price: number | null, tax = 'full', more: Partial<Line> = {}): Line => ({ id, text: id, quantity, price, tax, ...more })

describe('one line', () => {
  test('quantity times price, exact where binary fractions are not', () => {
    expect(amountOf({ quantity: 1500, price: 184 })).toBe(276000)
    // 1.15 * 100 is 114.99999999999999 in binary: half a cent would go the wrong way.
    expect(amountOf({ quantity: 1.15, price: 50 })).toBe(58)
    expect(amountOf({ quantity: 0.35, price: 9990 })).toBe(3497)
    expect(amountOf({ quantity: 1.005, price: 100 })).toBe(101)
  })
  test('something given back rounds like what was taken', () => {
    expect(amountOf({ quantity: -1.005, price: 100 })).toBe(-101)
    expect(amountOf({ quantity: -0.001, price: 100 })).toBe(0)
    expect(Object.is(amountOf({ quantity: -0.001, price: 100 }), -0)).toBe(false)
  })
  test('its discount, rounded once at the end', () => {
    expect(amountOf({ quantity: 3, price: 3333, discount: 2.5 })).toBe(9749)
    expect(amountOf({ quantity: 8, price: 128400, discount: 0 })).toBe(1027200)
    expect(amountOf({ quantity: 1, price: 1000, discount: 100 })).toBe(0)
  })
  test('a price finer than a cent', () => {
    expect(amountOf({ quantity: 4000, price: 125 }, 2)).toBe(5000)
    expect(amountOf({ quantity: 36, price: 125 }, 2)).toBe(45)
  })
  test('nothing to work out yet', () => {
    expect(amountOf({ quantity: null, price: 184 })).toBeNull()
    expect(amountOf({ quantity: 3, price: undefined })).toBeNull()
  })
  test('large amounts keep every cent', () => {
    expect(amountOf({ quantity: 12345.678, price: 98765432 })).toBe(1219326221003)
  })
})

describe('tax', () => {
  test('on an amount and within one, with rates that have a decimal', () => {
    expect(percentOf(276000, 7)).toBe(19320)
    expect(percentOf(136000, 19)).toBe(25840)
    expect(percentOf(10050, 8.1)).toBe(814)
    expect(percentOf(50, 5.5)).toBe(3)
    expect(taxWithin(11900, 19)).toBe(1900)
    expect(taxWithin(10810, 8.1)).toBe(810)
    expect(taxWithin(100, 0)).toBe(0)
  })
  test('once per rate on the sum of its lines, not line by line', () => {
    // 19 % of 0.13 is 0.0247 each: three times 0.02, but 0.07 of 0.39.
    const sums = sumLines([line('a', 1, 13), line('b', 1, 13), line('c', 1, 13)], { taxes })
    expect(sums.taxes).toEqual([{ tax: taxes[1]!, net: 39, amount: 7 }])
  })
})

describe('sumLines', () => {
  const invoice = [line('programme', 1500, 184, 'reduced'), line('posters', 800, 170)]
  test('the invoice of the specification', () => {
    const { amounts, net, taxes: byRate, tax, total } = sumLines(invoice, { taxes })
    expect(amounts).toEqual({ programme: 276000, posters: 136000 })
    expect(byRate.map(({ tax: { label }, net: base, amount }) => [label, base, amount])).toEqual([['7 %', 276000, 19320], ['19 %', 136000, 25840]])
    expect([net, tax, total]).toEqual([412000, 45160, 457160])
  })
  test('without taxes net and total are the same', () => {
    const sums = sumLines([line('bench', 8, 128400, ''), line('drawers', 8, 18900, '')])
    expect([sums.net, sums.taxes, sums.total]).toEqual([1178400, [], 1178400])
  })
  test('prices that hold the tax', () => {
    const { net, taxes: byRate, tax, total } = sumLines([line('coffee', 2, 380), line('cake', 1, 420, 'reduced')], { taxes, gross: true })
    expect(byRate.map(({ net: base, amount }) => [base, amount])).toEqual([[393, 27], [639, 121]])
    expect([net, tax, total]).toEqual([1032, 148, 1180])
  })
  test('a line without a price counts nothing and hides nothing', () => {
    const { amounts, net } = sumLines([...invoice, line('proof', 1, null)], { taxes })
    expect([amounts['proof'], net]).toEqual([null, 412000])
  })
  test('a line without a rate counts in net and bears no tax', () => {
    expect(sumLines([{ id: 'a', text: 'Freight', quantity: 1, price: 9000 }], { taxes })).toMatchObject({ net: 9000, tax: 0, total: 9000 })
  })
  test('words between the lines change nothing', () => {
    const { net, amounts } = sumLines([{ id: 't', kind: 'text', text: 'Delivery in two parts' }, ...invoice], { taxes })
    expect([net, 't' in amounts]).toEqual([412000, false])
  })
  test('a discount takes its percent off everything above it, each rate its part', () => {
    const { amounts, above, taxes: byRate, net } = sumLines([...invoice, { id: 'd', kind: 'discount', text: 'Regular customer', discount: 5 }, line('courier', 1, 4900)], { taxes })
    expect([amounts['d'], above['d']]).toEqual([-20600, 412000])
    expect(byRate.map(({ net: base }) => base)).toEqual([276000 - 13800, 136000 - 6800 + 4900])
    expect(net).toBe(412000 - 20600 + 4900)
  })
  test('a fixed discount is dealt out to the last cent', () => {
    const { amounts, taxes: byRate, net } = sumLines([line('a', 1, 333, 'reduced'), line('b', 2, 333), { id: 'd', kind: 'discount', text: '', price: 100 }], { taxes })
    expect([amounts['d'], net]).toEqual([-100, 899])
    expect(byRate.map(({ net: base }) => base)).toEqual([300, 599])
  })
  test('two discounts after each other: the second is taken off what the first left', () => {
    const { amounts, net } = sumLines([line('a', 1, 10000), { id: 'one', kind: 'discount', text: '', discount: 10 }, { id: 'two', kind: 'discount', text: '', discount: 10 }], { taxes })
    expect([amounts['one'], amounts['two'], net]).toEqual([-1000, -900, 8100])
  })
  test('a discount with nothing above it, or without a value', () => {
    const { amounts, net, open } = sumLines([{ id: 'p', kind: 'discount', text: '', discount: 5 }, { id: 'd', kind: 'discount', text: '', price: 500 }, line('a', 1, 10000), { id: 'e', kind: 'discount', text: '' }], { taxes })
    // So much off nothing is not granted and forgotten: it is one more line that is not in the total.
    expect([amounts['p'], amounts['d'], amounts['e'], net, open]).toEqual([0, null, null, 10000, ['d', 'e']])
    expect(Object.is(amounts['p'], -0)).toBe(false)
  })
  test('more than everything off is a slip and not worked out', () => {
    const { amounts, net } = sumLines([{ ...line('a', 1, 10000), discount: 101 }, line('b', 1, 5000), { id: 'd', kind: 'discount', text: '', discount: 250 }], { taxes })
    expect([amounts['a'], amounts['b'], amounts['d'], net]).toEqual([null, 5000, null, 5000])
  })
  test('everything given back', () => {
    const { net, taxes: byRate, total } = sumLines([line('a', -2, 5000), { id: 'd', kind: 'discount', text: '', discount: 3 }], { taxes })
    expect([net, byRate[0]!.amount, total]).toEqual([-9700, -1843, -11543])
  })
})

test('the parts add up to the whole, whatever the weights', () => {
  expect(dealt(100, [1, 1, 1])).toEqual([34, 33, 33])
  expect(dealt(-100, [1, 1, 1]).reduce((a, b) => a + b)).toBe(-100)
  expect(dealt(5, [0, 0])).toEqual([0, 0])
  for (const [amount, weights] of [[1, [3, 3, 3, 1]], [999, [700, -100, 33]], [-7, [5, 9]], [12, [-4, -9, -2]]] as const) {
    expect(dealt(amount, weights).reduce((a, b) => a + b)).toBe(amount)
  }
})

test('a line nobody wrote anything in is none', () => {
  expect(isBlank({ id: 'a', text: ' ', quantity: 1, unit: 'pcs', tax: 'full' })).toBe(true)
  expect(isBlank({ id: 'a', text: '', quantity: 1, price: 0 })).toBe(false)
  expect(isBlank({ id: 'a', kind: 'discount', text: '' })).toBe(false)
  expect(isBlank({ id: 'a', kind: 'text', text: '' })).toBe(true)
})
