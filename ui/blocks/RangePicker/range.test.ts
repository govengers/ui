// The model of RangePicker: days are taken whole, ranges with a name follow the calendar, an address keeps
// what it says. Today is Monday, 28.12.2026, 10:30.
import { afterEach, describe, expect, test } from 'bun:test'
import { createI18n } from 'vue-i18n'
import { messages } from '../../messages'
import { anyTime, calendarKeys, calendarRange, clipRange, comparedRange, fromQuery, instantOf, isSkipped, labelOf, rangeToConditions, rangeToDays, relativeRange, sameRange, shiftRange, toQuery, type CalendarKey, type TimeRange } from './range'

const { t } = createI18n({ legacy: false, locale: 'en', messages }).global
const translate = t as unknown as Parameters<typeof labelOf>[1]
const label = (range: TimeRange, locale = 'en') => labelOf(range, translate, locale).replace(/\s/g, ' ')
const today = '2026-12-28'
const now = new Date(2026, 11, 28, 10, 30)
const named = (key: CalendarKey) => calendarRange(key, today)

/** The zone the tests run in: without TZ Bun takes UTC, and the machine's own once TZ was set and removed. */
const zone = new Intl.DateTimeFormat().resolvedOptions().timeZone
afterEach(() => {
  process.env['TZ'] = zone
})

test('ranges with a name begin and end on whole days', () => {
  expect(Object.fromEntries(calendarKeys.map((key) => [key, [named(key).from, named(key).to]]))).toEqual({
    today: ['2026-12-28', '2026-12-28'], yesterday: ['2026-12-27', '2026-12-27'], thisWeek: ['2026-12-28', '2027-01-03'], lastWeek: ['2026-12-21', '2026-12-27'],
    last7Days: ['2026-12-22', '2026-12-28'], last30Days: ['2026-11-29', '2026-12-28'], thisMonth: ['2026-12-01', '2026-12-31'], lastMonth: ['2026-11-01', '2026-11-30'],
    thisQuarter: ['2026-10-01', '2026-12-31'], lastQuarter: ['2026-07-01', '2026-09-30'], thisYear: ['2026-01-01', '2026-12-31'], lastYear: ['2025-01-01', '2025-12-31'], last12Months: ['2026-01-01', '2026-12-31'],
  })
  expect(calendarRange('thisWeek', today, 7)).toEqual({ from: '2026-12-27', to: '2027-01-02', calendar: 'thisWeek' })
  // The 31st has no counterpart in November.
  expect(calendarRange('lastMonth', '2026-12-31')).toMatchObject({ from: '2026-11-01', to: '2026-11-30' })
})

describe('rangeToConditions', () => {
  test('a day belongs to the range as a whole, in every time zone', () => {
    for (const [place, from, to] of [['UTC', '2026-12-01T00:00:00.000Z', '2027-01-01T00:00:00.000Z'], ['Europe/Berlin', '2026-11-30T23:00:00.000Z', '2026-12-31T23:00:00.000Z'], ['America/New_York', '2026-12-01T05:00:00.000Z', '2027-01-01T05:00:00.000Z']] as const) {
      process.env['TZ'] = place
      expect(rangeToConditions('dueAt', named('thisMonth'))).toEqual([{ field: 'dueAt', op: 'gte', value: from }, { field: 'dueAt', op: 'lt', value: to }])
    }
  })

  test('a day of 23 hours, and one that begins at one o\'clock', () => {
    const hours = (day: string) => {
      const [from, to] = rangeToConditions('at', { from: day, to: day }).map(({ value }) => Date.parse(value as string)) as [number, number]
      return (to - from) / 3_600_000
    }
    process.env['TZ'] = 'Europe/Berlin'
    expect([hours('2026-03-29'), hours('2026-10-25'), hours('2026-12-28')]).toEqual([23, 25, 24])
    process.env['TZ'] = 'America/Santiago'
    expect(hours('2026-09-06')).toBe(23)
  })

  test('an open side has no condition; relative times stay relative; a moment is not in it', () => {
    expect(rangeToConditions('at', anyTime)).toEqual([])
    expect(rangeToConditions('at', relativeRange('-7d'))).toEqual([{ field: 'at', op: 'gte', value: { relative: '-7d' } }])
    expect(rangeToConditions('at', { from: '', to: '2026-12-28T10:00:00.000Z' })).toEqual([{ field: 'at', op: 'lt', value: '2026-12-28T10:00:00.000Z' }])
  })
})

test('rangeToDays, for a chart or a column of dates', () => {
  expect(rangeToDays(named('thisMonth'), now)).toEqual({ from: '2026-12-01', to: '2026-12-31' })
  expect(rangeToDays(relativeRange('-7d'), now)).toEqual({ from: '2026-12-21', to: '2026-12-28' })
  expect([rangeToDays(anyTime, now), rangeToDays({ from: '', to: '2026-06-30' }, now), rangeToDays({ from: '2026-06-01', to: '' }, now)]).toEqual([{}, { to: '2026-06-30' }, { from: '2026-06-01' }])
  // Until midnight is until the end of the day before.
  expect(rangeToDays({ from: new Date(2026, 11, 1).toISOString(), to: new Date(2026, 11, 15).toISOString() }, now)).toEqual({ from: '2026-12-01', to: '2026-12-14' })
})

describe('labelOf', () => {
  test('names, days and open sides', () => {
    expect([label(named('thisMonth')), label(named('last7Days')), label(named('lastQuarter')), label(anyTime)]).toEqual(['This month', 'Last 7 days', 'Last quarter', 'Any time'])
    expect([label({ from: '2026-12-01', to: '2026-12-31' }), label({ from: '2026-12-01', to: '2026-12-14' }), label({ from: today, to: today })]).toEqual(['December 2026', 'Dec 1 – 14, 2026', '12/28/2026'])
    expect([label({ from: '', to: '2026-06-30' }), label({ from: '2026-06-01', to: '' })]).toEqual(['Until 06/30/2026', 'From 06/01/2026'])
    expect(label({ from: '2026-12-01', to: '2026-12-14' }, 'de')).toBe('1.–14. Dez. 2026')
  })

  test('relative times and moments', () => {
    expect([label(relativeRange('-15m')), label(relativeRange('-1h')), label({ from: { relative: '-30d' }, to: { relative: '-7d' } }), label({ from: '', to: { relative: '-1d' } }), label(relativeRange('-1h30m'))]).toEqual(['Last 15 minutes', 'Last hour', '30 days ago to 7 days ago', 'Until 1 day ago', 'From -1h30m'])
    expect(label({ from: new Date(2026, 11, 28, 10).toISOString(), to: new Date(2026, 11, 28, 12).toISOString() })).toBe('12/28/26, 10:00 AM – 12:00 PM')
  })
})

describe('the address', () => {
  test('keeps the word, the days or the times', () => {
    const texts: [TimeRange, string][] = [[named('thisMonth'), 'thisMonth'], [relativeRange('-30d'), '-30d'], [{ from: '2026-12-01', to: '2026-12-14' }, '2026-12-01..2026-12-14'], [{ from: '', to: '2026-06-30' }, '..2026-06-30'], [{ from: { relative: '-2d' }, to: { relative: '-1d' } }, '-2d..-1d'], [{ from: '2026-11-01T00:00:00.000Z', to: '' }, '2026-11-01T00:00:00.000Z..'], [anyTime, '']]
    for (const [range, text] of texts) {
      expect(toQuery(range)).toBe(text)
      if (text !== '') expect(fromQuery(text, today)).toEqual(range)
    }
  })

  test('turned round it is put in order, nonsense is no range', () => {
    expect(fromQuery('2026-12-20..2026-03-01', today)).toEqual({ from: '2026-03-01', to: '2026-12-20' })
    for (const text of [undefined, '', '..', 'week', 'x..y', '-7x', ['-7d'], '2026-02-30..2026-03-01', '1..2', 'a..b..c']) expect(fromQuery(text, today)).toBeUndefined()
  })
})

test('the range before, the range after, a year earlier', () => {
  const days = (range: TimeRange | undefined) => range && toQuery(range)
  expect([days(shiftRange(named('thisMonth'), -1)), days(shiftRange(named('thisMonth'), 2)), days(shiftRange(named('thisQuarter'), -1)), days(shiftRange(named('thisYear'), 1))]).toEqual(['2026-11-01..2026-11-30', '2027-02-01..2027-02-28', '2026-07-01..2026-09-30', '2027-01-01..2027-12-31'])
  expect([days(shiftRange(named('last7Days'), -1)), days(shiftRange(named('today'), 1))]).toEqual(['2026-12-15..2026-12-21', '2026-12-29..2026-12-29'])
  expect([shiftRange(relativeRange('-7d'), -1), shiftRange({ from: today, to: '' }, 1), shiftRange(anyTime, 1)]).toEqual([undefined, undefined, undefined])
  expect([days(comparedRange(named('lastMonth'), 'previous')), days(comparedRange(named('lastMonth'), 'year')), comparedRange(named('lastMonth'), 'none')]).toEqual(['2026-10-01..2026-10-31', '2025-11-01..2025-11-30', undefined])
  // February with and without its 29th.
  expect(days(comparedRange({ from: '2029-02-01', to: '2029-02-28' }, 'year'))).toBe('2028-02-01..2028-02-29')
  // One day stays one day, also where the February before is longer.
  expect(days(comparedRange({ from: '2025-02-28', to: '2025-02-28' }, 'year'))).toBe('2024-02-28..2024-02-28')
})

test('a name that a limit has cut keeps its word, and the ones before and after it are whole', () => {
  const cut = (key: CalendarKey): TimeRange => clipRange(named(key), undefined, today)!
  expect(cut('thisMonth')).toEqual({ from: '2026-12-01', to: today, calendar: 'thisMonth' })
  const days = (range: TimeRange | undefined) => range && toQuery(range)
  for (const key of ['thisWeek', 'thisMonth', 'thisQuarter', 'thisYear', 'last12Months', 'last7Days'] as const) {
    expect([key, days(shiftRange(cut(key), -1)), days(comparedRange(cut(key), 'year'))]).toEqual([key, days(shiftRange(named(key), -1)), days(comparedRange(named(key), 'year'))])
  }
})

test('instantOf and sameRange', () => {
  expect([instantOf('', now), instantOf({ relative: '-2h' }, now).getTime(), instantOf({ relative: '+1w' }, now).getTime(), instantOf('2026-12-28', now).getHours()]).toEqual([now, now.getTime() - 7_200_000, now.getTime() + 604_800_000, 0])
  // The name counts: this month is another range in January, December is not.
  expect([sameRange(named('thisMonth'), named('thisMonth')), sameRange(named('thisMonth'), { from: '2026-12-01', to: '2026-12-31' })]).toEqual([true, false])
})

test('moments are kept between the limits, too', () => {
  const moment = (day: number, hour = 0): string => new Date(2026, 11, day, hour).toISOString()
  expect(clipRange({ from: moment(1, 10), to: moment(2, 10) }, '2026-12-28')).toBeUndefined()
  expect(clipRange({ from: moment(27, 10), to: moment(28, 10) }, '2026-12-28')).toEqual({ from: moment(28), to: moment(28, 10) })
  expect(clipRange({ from: moment(27, 10), to: '' }, undefined, '2026-12-28')).toEqual({ from: moment(27, 10), to: moment(29) })
  expect(clipRange({ from: moment(28, 9), to: moment(28, 10) }, '2026-12-28', '2026-12-28')).toEqual({ from: moment(28, 9), to: moment(28, 10) })
  // The last hour moves on: it is there as long as it touches what may be.
  const hour = { from: { relative: '-1h' }, to: '' }
  const now = new Date(2026, 11, 28, 10)
  expect([clipRange(hour, '2026-12-28', undefined, now), clipRange(hour, '2026-12-29', undefined, now), clipRange(hour, undefined, '2026-12-27', now)]).toEqual([hour, undefined, undefined])
})

test('the hour the clocks jump over does not exist', () => {
  process.env['TZ'] = 'Europe/Berlin'
  try {
    expect([isSkipped('2026-03-29', '02:30'), isSkipped('2026-03-29', '03:00'), isSkipped('2026-03-28', '02:30')]).toEqual([true, false, false])
  } finally {
    // What bun test runs in.
    process.env['TZ'] = 'UTC'
  }
})
