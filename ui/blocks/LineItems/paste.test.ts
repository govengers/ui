// Tables from a spreadsheet, as people really copy them.
import { describe, expect, test } from 'bun:test'
import { lineFields, type LineField, type Tax } from './lines'
import { fitTable, isTable, readersOf, readTable } from './paste'

const taxes: Tax[] = [{ value: 'reduced', label: '7 %', rate: 7 }, { value: 'full', label: '19 %', rate: 19 }, { value: 'eu', label: '0 %, EU', rate: 0 }, { value: 'export', label: '0 %, export', rate: 0 }]
const units = [{ value: 'pcs', label: 'pcs' }, { value: 'h', label: 'hours' }]
const readers = (from: LineField = 'text', fields: readonly LineField[] = lineFields, locale = 'en') => readersOf({ fields: fields.slice(fields.indexOf(from)), locale, currency: 'EUR', digits: 2, units, taxes })
const pasted = (text: string, from?: LineField, fields?: readonly LineField[], locale?: string) => fitTable(readTable(text), readers(from, fields, locale))

describe('what is on the clipboard', () => {
  test('rows and cells, the last line break is no row', () => {
    expect(readTable('Posters\t800\t1.70\r\nFlyers\t500\t0.22\r\n')).toEqual([['Posters', '800', '1.70'], ['Flyers', '500', '0.22']])
  })
  test('a cell in quotes keeps its line break and its own quotes', () => {
    expect(readTable('"Posters ""A2""\ntwo colours"\t800')).toEqual([['Posters "A2"\ntwo colours', '800']])
    expect(readTable('"Lattice" shelf\t3')).toEqual([['"Lattice" shelf', '3']])
  })
  test('a text with line breaks is a table only when it was one', () => {
    expect(isTable('Programme\n64 pages', '')).toBe(false)
    expect(isTable('Programme\nPosters', '<table><tr><td>Programme</td></tr></table>')).toBe(true)
    expect(isTable('Programme\t1500', '')).toBe(true)
    expect(isTable('1500', '<table><tr><td>1500</td></tr></table>')).toBe(false)
  })
})

describe('which cell goes where', () => {
  test('prices alone in another currency: the first of them is no head over the others', () => {
    expect(pasted('$120\t5 %\n$130\t5 %', 'price').map(({ wrong }) => wrong.price)).toEqual(['$120', '$130'])
  })
  test('a price in another currency is not taken for one in this', () => {
    expect(pasted('Printing\t2\t$125.00\nBinding\t1\t€40.00')).toEqual([
      { patch: { text: 'Printing', quantity: 2 }, wrong: { price: '$125.00' } },
      { patch: { text: 'Binding', quantity: 1, price: 4000 }, wrong: {} },
    ])
    expect(pasted('Printing\t2\tUSD 12.50').at(0)).toEqual({ patch: { text: 'Printing', quantity: 2 }, wrong: { price: 'USD 12.50' } })
  })
  test('a row with nothing in it keeps its place, but not after the last one or under the head', () => {
    expect(pasted('10.00\n\n30.00\n\n', 'price')).toEqual([{ patch: { price: 1000 }, wrong: {} }, { patch: {}, wrong: {}, blank: true }, { patch: { price: 3000 }, wrong: {} }])
    expect(pasted('Item\tQuantity\tPrice\n\t\t\nPosters\t800\t1.70')).toEqual([{ patch: { text: 'Posters', quantity: 800, price: 170 }, wrong: {}, head: 'Item, Quantity, Price' }])
  })
  test('all columns in their order', () => {
    expect(pasted('Programme\t1,500\tpcs\t1.84\t\t7 %')).toEqual([{ patch: { text: 'Programme', quantity: 1500, unit: 'pcs', price: 184, tax: 'reduced' }, wrong: {} }])
  })
  test('a table without units, with the amounts at its end', () => {
    expect(pasted('Programme\t1500\t1.84\t2760.00\nPosters\t800\t1.70\t1360.00', 'text', ['text', 'quantity', 'unit', 'price', 'tax'])).toEqual([
      { patch: { text: 'Programme', quantity: 1500, price: 184 }, wrong: {} },
      { patch: { text: 'Posters', quantity: 800, price: 170 }, wrong: {} },
    ])
  })
  test('from the cell it was pasted into', () => {
    expect(pasted('800\t1.70', 'quantity')).toEqual([{ patch: { quantity: 800, price: 170 }, wrong: {} }])
    expect(pasted('1.70\n1.85', 'price')).toEqual([{ patch: { price: 170 }, wrong: {} }, { patch: { price: 185 }, wrong: {} }])
  })
  test('the head of the table and the numbers of its lines stay out', () => {
    expect(pasted('Pos\tItem\tQuantity\tPrice\n1\tProgramme\t1500\t1.84\n2\tPosters\t800\t1.70').map(({ patch }) => patch)).toEqual([
      { text: 'Programme', quantity: 1500, price: 184 },
      { text: 'Posters', quantity: 800, price: 170 },
    ])
  })
  test('where the head names the columns, it says what is what, in any order', () => {
    const named = readersOf({ fields: lineFields, locale: 'en', currency: 'EUR', digits: 2, units, taxes, title: (field) => field })
    expect(fitTable(readTable('Item\tQuantity\tPrice\tAmount\nPosters\t800\t1.70\t96.00\nProof\tca. 3\t86.40\t70.00'), named, 'Amount')).toEqual([
      { patch: { text: 'Posters', quantity: 800, price: 170 }, wrong: {} },
      { patch: { text: 'Proof', price: 8640 }, wrong: { quantity: 'ca. 3' } },
    ])
    expect(fitTable(readTable('Price\tQuantity\tText\n1.70\t800\tPosters'), named, 'Amount')).toEqual([{ patch: { text: 'Posters', quantity: 800, price: 170 }, wrong: {} }])
  })
  test('what a row comes to is no discount and no rate, with or without a tax behind it', () => {
    expect(pasted('Labour\t2\t10\t20')).toEqual([{ patch: { text: 'Labour', quantity: 2, price: 1000 }, wrong: {} }])
    expect(pasted('Labour\t2\t10\t20\t19 %')).toEqual([{ patch: { text: 'Labour', quantity: 2, price: 1000, tax: 'full' }, wrong: {} }])
    expect(pasted('Labour\t2\t10\t5 %\t19')).toEqual([{ patch: { text: 'Labour', quantity: 2, price: 1000, discount: 5 }, wrong: {} }])
    expect(pasted('Freight\t1\t19.00\t19.00', 'text', ['text', 'quantity', 'price', 'tax'])).toEqual([{ patch: { text: 'Freight', quantity: 1, price: 1900 }, wrong: {} }])
  })
  test('bare numbers after the price are marked and take nothing off, unless something says that they are a discount', () => {
    expect(pasted('Labour\t2\t10\t15')).toEqual([{ patch: { text: 'Labour', quantity: 2, price: 1000 }, wrong: { discount: '15' } }])
    expect(pasted('Labour\t2\t10\t15 %')).toEqual([{ patch: { text: 'Labour', quantity: 2, price: 1000, discount: 15 }, wrong: {} }])
    expect(pasted('15\n5', 'discount').map(({ patch }) => patch)).toEqual([{ discount: 15 }, { discount: 5 }])
  })
  test('a word over one column of prices is a price that is still to come, and the next one stays at its article', () => {
    const titled = readersOf({ fields: ['price', 'discount', 'tax'], locale: 'en', currency: 'EUR', digits: 2, units, taxes, title: (field) => field })
    expect(fitTable(readTable('pending\n2.00'), titled)).toEqual([{ patch: {}, wrong: { price: 'pending' } }, { patch: { price: 200 }, wrong: {} }])
    expect(fitTable(readTable('Price\n2.00'), titled).map(({ patch }) => patch)).toEqual([{ price: 200 }])
    expect(pasted('Proof\tpending\nPosters\t800')).toEqual([{ patch: { text: 'Proof' }, wrong: { quantity: 'pending' } }, { patch: { text: 'Posters', quantity: 800 }, wrong: {} }])
  })
  test('a first row with a number that cannot be taken is no head', () => {
    expect(pasted('USD 12\n15.00', 'price')).toEqual([{ patch: {}, wrong: { price: 'USD 12' } }, { patch: { price: 1500 }, wrong: {} }])
    expect(pasted('Proof\tca. 3\nPosters\t800')).toEqual([{ patch: { text: 'Proof' }, wrong: { quantity: 'ca. 3' } }, { patch: { text: 'Posters', quantity: 800 }, wrong: {} }])
  })
  test('texts that are numbers are texts', () => {
    expect(pasted('4711\t3\n0815\t5').map(({ patch }) => patch)).toEqual([{ text: '4711', quantity: 3 }, { text: '0815', quantity: 5 }])
  })
  test('number and unit in one cell', () => {
    expect(pasted('Programme\t1,500 pcs\t1.84')).toEqual([{ patch: { text: 'Programme', quantity: 1500, unit: 'pcs', price: 184 }, wrong: {} }])
    expect(pasted('Programme\t1,500 PCS\t1.84')[0]!.patch).toEqual({ text: 'Programme', quantity: 1500, unit: 'pcs', price: 184 })
    expect(pasted('Proof\t15 MIN\t1.84', 'text', ['text', 'quantity', 'price'])[0]!.patch.quantity).toBeUndefined()
  })
  test('German amounts, with their sign', () => {
    expect(pasted('Plakate\t1.500\t1.234,50 €\t19%', 'text', lineFields, 'de')).toEqual([{ patch: { text: 'Plakate', quantity: 1500, price: 123450, tax: 'full' }, wrong: {} }])
  })
  test('a rate as the cell holds it; two with the same rate are told apart by name only', () => {
    expect(pasted('0.19\n7\n0 %, EU\n0', 'tax')).toEqual([{ patch: { tax: 'full' }, wrong: {} }, { patch: { tax: 'reduced' }, wrong: {} }, { patch: { tax: 'eu' }, wrong: {} }, { patch: {}, wrong: { tax: '0' } }])
  })
  test('what cannot be read is kept as it stood there', () => {
    expect(pasted('Programme\t1500\t1.84\nProof\tca. 3\ttbd\nPosters\t800\t1.70')[1]).toEqual({ patch: { text: 'Proof' }, wrong: { quantity: 'ca. 3', price: 'tbd' } })
  })
})
