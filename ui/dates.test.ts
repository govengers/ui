// dates: a day stays the day it is, wherever the browser stands and whatever its clocks do.
import { afterEach, describe, expect, test } from 'bun:test'
import { dateOf, dayFrom, dayOf, dayShape, daysBetween, endOf, firstWeekday, formatClock, formatDay, formatDays, isDay, monthNames, plus, startOf, today, weekdayNames, weekdayOf, weekNumber } from './dates'
import { setClock } from './now'

/** The zone the tests run in: without TZ Bun takes UTC, and the machine's own once TZ was set and removed. */
const zone = new Intl.DateTimeFormat().resolvedOptions().timeZone
afterEach(() => {
  setClock()
  process.env['TZ'] = zone
})

test('no day is lost or doubled in any time zone, also not when the clocks change', () => {
  // Cairo and Santiago change at midnight, Kiritimati is 14 hours ahead, Apia once skipped a day.
  for (const place of ['UTC', 'Europe/Berlin', 'America/New_York', 'America/Santiago', 'Africa/Cairo', 'Pacific/Kiritimati', 'Pacific/Niue']) {
    process.env['TZ'] = place
    let day = '2026-01-01'
    for (let count = 0; count < 730; count++) {
      const next = plus(day, { days: 1 })
      expect([place, day, dayOf(dateOf(day)), daysBetween(day, next), formatDay(day, 'sv')]).toEqual([place, day, day, 1, day])
      expect(next > day).toBe(true)
      day = next
    }
    expect(day).toBe('2028-01-01')
    expect(formatDays({ from: '2026-12-01', to: '2026-12-14' }, 'en').replace(/\s/g, ' ')).toBe('Dec 1 – 14, 2026')
  }
})

test('today is the day of the application\'s clock where the browser stands', () => {
  setClock(() => Date.parse('2026-12-28T23:30:00Z'))
  process.env['TZ'] = 'Europe/Berlin'
  expect(today()).toBe('2026-12-29')
  process.env['TZ'] = 'America/New_York'
  expect(today()).toBe('2026-12-28')
})

test('a day exists or it does not', () => {
  expect(['2026-12-28', '2028-02-29'].every(isDay)).toBe(true)
  expect(['2026-02-29', '2026-13-01', '2026-00-10', '26-12-28', '2026-12-28T10:00', '', undefined, null, 5].some(isDay)).toBe(false)
  expect([dayFrom(2026, 2, 28), dayFrom(2026, 2, 30), dayFrom(Number.NaN, 2, 1), dayFrom(2026, 1, 1.5)]).toEqual(['2026-02-28', undefined, undefined, undefined])
})

test('adding keeps to the end of a shorter month', () => {
  expect([plus('2026-01-31', { months: 1 }), plus('2028-02-29', { years: 1 }), plus('2026-12-28', { days: 14 }), plus('2026-03-28', { days: 1 })]).toEqual(['2026-02-28', '2029-02-28', '2027-01-11', '2026-03-29'])
})

describe('weeks and months', () => {
  test('begin and end', () => {
    // A Monday.
    expect([startOf('2026-12-28', 'week'), endOf('2026-12-28', 'week'), startOf('2026-12-28', 'week', 7), endOf('2026-12-27', 'week', 7)]).toEqual(['2026-12-28', '2027-01-03', '2026-12-27', '2027-01-02'])
    expect([startOf('2026-11-15', 'quarter'), endOf('2026-11-15', 'quarter'), startOf('2026-11-15', 'year'), endOf('2028-02-10', 'month')]).toEqual(['2026-10-01', '2026-12-31', '2026-01-01', '2028-02-29'])
    // The last days there are.
    expect((['week', 'month', 'quarter', 'year'] as const).map((unit) => endOf('9999-12-31', unit))).toEqual(Array(4).fill('9999-12-31'))
  })

  test('the first day is the country\'s, also where Intl does not know it', () => {
    expect(['de', 'en-GB', 'en', 'en-US', 'pt-BR', 'ar-EG'].map(firstWeekday)).toEqual([1, 1, 7, 7, 7, 6])
    const proto = Intl.Locale.prototype as unknown as Record<string, unknown>
    const known = Object.getOwnPropertyDescriptor(proto, 'getWeekInfo')
    Reflect.deleteProperty(proto, 'getWeekInfo')
    expect(['de', 'en-GB', 'en', 'pt-BR', 'ar-EG'].map(firstWeekday)).toEqual([1, 1, 7, 7, 6])
    if (known) Object.defineProperty(proto, 'getWeekInfo', known)
  })

  test('numbers of weeks by ISO 8601', () => {
    expect([weekNumber('2026-12-28'), weekNumber('2027-01-03'), weekNumber('2027-01-04'), weekdayOf('2026-12-28')]).toEqual([53, 53, 1, 1])
  })
})

test('words and digits in the language of the page', () => {
  expect([formatDay('2026-12-28', 'de'), formatDay('2026-12-28', 'en'), formatDay('2026-12-28', 'en-GB')]).toEqual(['28.12.2026', '12/28/2026', '28/12/2026'])
  expect([dayShape('de'), dayShape('en'), dayShape('sv')]).toEqual([{ order: 'dmy', separator: '.' }, { order: 'mdy', separator: '/' }, { order: 'ymd', separator: '-' }])
  expect([monthNames('de')[2], monthNames('en', 'short')[11], weekdayNames('de', 'short')[0], weekdayNames('en', 'short', 7)[0]]).toEqual(['März', 'Dec', 'Mo', 'Sun'])
})

test('a span is said as short as it can be', () => {
  const say = (from: string, to: string) => formatDays({ from, to }, 'en').replace(/\s/g, ' ')
  expect([say('2026-12-01', '2026-12-31'), say('2026-01-01', '2026-12-31'), say('2026-12-28', '2026-12-28'), say('2026-12-28', '2027-01-03')]).toEqual(['December 2026', '2026', '12/28/2026', 'Dec 28, 2026 – Jan 3, 2027'])
})

test('a time of the day as each language writes it', () => {
  expect(formatClock('09:30', 'de')).toBe('09:30')
  // The space may be a narrow one.
  expect(formatClock('09:30', 'en')).toMatch(/^9:30\sAM$/)
  expect(formatClock('00:05', 'de')).toBe('00:05')
})
