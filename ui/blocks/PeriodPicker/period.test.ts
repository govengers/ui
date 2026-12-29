import { expect, test } from 'bun:test'
import { comparedPeriod, daysOf, isPeriod, kindOf, labelOf, longestLabel, monthsOf, periodOf, shiftPeriod } from './period'

const t = (_: string, { n, year }: Record<string, unknown>) => `Q${n} ${year}`

test('a period is a text that says what it is; anything else from an address is refused', () => {
  expect(['2026-11', '2026-Q4', '2026'].map(kindOf)).toEqual(['month', 'quarter', 'year'])
  expect(['2026-11', '2026-Q4', '2026'].every(isPeriod)).toBe(true)
  expect(['2026-13', '2026-00', '2026-Q5', '26', '2026-1', '2026-11-01', '0026-11', '', undefined, 2026].some(isPeriod)).toBe(false)
})

test('its days, the last of February among them', () => {
  expect(daysOf('2026-11')).toEqual({ from: '2026-11-01', to: '2026-11-30' })
  expect(daysOf('2028-02')).toEqual({ from: '2028-02-01', to: '2028-02-29' })
  expect(daysOf('2026-Q1')).toEqual({ from: '2026-01-01', to: '2026-03-31' })
  expect(daysOf('2026')).toEqual({ from: '2026-01-01', to: '2026-12-31' })
})

test('one step goes over the end of the year', () => {
  expect(shiftPeriod('2026-12', 1)).toBe('2027-01')
  expect(shiftPeriod('2026-Q1', -1)).toBe('2025-Q4')
  expect(shiftPeriod('2026', -1)).toBe('2025')
})

test('compared with the one before, or the same one a year earlier', () => {
  expect(comparedPeriod('2026-01', 'previous')).toBe('2025-12')
  expect(comparedPeriod('2026-01', 'year')).toBe('2025-01')
  expect(comparedPeriod('2026-Q3', 'year')).toBe('2025-Q3')
  expect(comparedPeriod('2026', 'year')).toBe('2025')
  expect(comparedPeriod('2026', 'none')).toBeUndefined()
})

test('a year that begins in April: March belongs to the year before, and its first quarter begins in April', () => {
  expect(periodOf('2027-03-31', 'year', 4)).toBe('2026')
  expect(periodOf('2027-03-31', 'quarter', 4)).toBe('2026-Q4')
  expect(periodOf('2026-04-01', 'quarter', 4)).toBe('2026-Q1')
  expect(daysOf('2026-Q4', 4)).toEqual({ from: '2027-01-01', to: '2027-03-31' })
  expect(daysOf('2026', 4)).toEqual({ from: '2026-04-01', to: '2027-03-31' })
  expect(monthsOf('2026', 4).filter((_, index) => index % 9 === 0)).toEqual(['2026-04', '2027-01'])
  expect(shiftPeriod('2026-Q4', 1)).toBe('2027-Q1')
  // A month keeps its own year.
  expect(periodOf('2027-03-31', 'month', 4)).toBe('2027-03')
})

test('names, in the language of the page', () => {
  expect(labelOf('2026-11', t, 'en')).toBe('November 2026')
  expect(labelOf('2026-11', t, 'de', { short: true })).toBe('Nov. 2026')
  expect(labelOf('2026-Q4', t, 'en')).toBe('Q4 2026')
  expect(labelOf('2026-Q4', t, 'en', { starts: 4 })).toBe('Q4 2026/27')
  expect(labelOf('1999', t, 'en', { starts: 7 })).toBe('1999/00')
  expect(longestLabel('2026-05', t, 'en')).toBe('September 2026')
  expect(longestLabel('2026-Q2', t, 'en', { starts: 4 })).toBe('Q2 2026/27')
})
