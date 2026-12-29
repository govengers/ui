import { describe, expect, test } from 'bun:test'
import { axisOf, clockOptions, elapsedText, headOf, rulesOf } from './axis'
import { addDays, asGiven, calendarOf, clockText, dayText, hour, momentOf } from './time'

const day = (text: string): number => momentOf(text)
const week = calendarOf({ days: [1, 2, 3, 4, 5], hours: ['07:00', '17:00'], closed: ['2027-03-26', '2027-03-29'] })
const every = calendarOf()
const labels = (ticks: readonly { label: string }[]): string[] => ticks.map((tick) => tick.label)

describe('moments and days', () => {
  test('a whole day is part of what ends on it, and comes back in the form it was given in', () => {
    expect(momentOf('2027-02-26', true) - momentOf('2027-02-26')).toBe(24 * hour)
    expect(asGiven('2027-02-26', momentOf('2027-02-26', true), true)).toBe('2027-02-26')
    expect(asGiven('2027-02-26', day('2027-03-01'))).toBe('2027-03-01')
    expect(asGiven('2027-02-26T09:30:00Z', Date.UTC(2027, 1, 27, 9, 30))).toBe('2027-02-27T09:30:00.000Z')
    expect(asGiven(5, 1_700_000_000_000)).toBe(1_700_000_000_000)
    expect([dayText, clockText].map((write) => write(day('2027-02-26') + 9.5 * hour))).toEqual(['2027-02-26', '09:30'])
  })

  test('worked days: weekends and closed days are none', () => {
    // From Thursday before Easter to the Friday after it: the Friday and the Monday are closed.
    expect(week.count(day('2027-03-25'), day('2027-04-03'))).toBe(5)
    expect(dayText(week.worked(day('2027-03-26')))).toBe('2027-03-30')
    expect(dayText(week.worked(day('2027-03-28'), true))).toBe('2027-03-25')
    expect(dayText(week.endAfter(day('2027-03-25'), 2) - 1)).toBe('2027-03-30')
    expect(every.count(day('2027-03-25'), day('2027-04-03'))).toBe(9)
    // Nobody ever works: it ends all the same.
    expect(calendarOf({ days: [] }).worked(day('2027-03-26'))).toBeGreaterThan(0)
  })
})

describe('the lines through all rows', () => {
  test('stand where a month begins, and at the months too when the year stands over them', () => {
    const axis = axisOf({ scale: 'months', from: day('2027-01-11'), to: day('2027-03-31') + 1, calendar: week, compact: true })
    const starts = rulesOf(axis, 8, 'en')
    expect(starts.map((at) => dayText(axis.timeAt(at)))).toEqual(['2027-02-01', '2027-03-01'])
    expect(rulesOf(axis, 3, 'en')).toEqual(starts)
    // From near a week is wide enough for a line of its own.
    expect(rulesOf(axis, 16, 'en')).toEqual(axis.breaks)
  })
})

describe('the axis', () => {
  test('every day is one unit wide, also the ones the clocks change on', () => {
    const axis = axisOf({ scale: 'weeks', from: day('2027-01-01'), to: day('2027-12-31') + 1, calendar: every })
    expect(axis.units).toBe(365)
    for (let index = 0, moment = axis.from; index < 365; index++, moment = addDays(moment, 1)) {
      expect(axis.at(moment)).toBe(index)
      expect(axis.timeAt(index)).toBe(moment)
    }
    expect(axis.at(day('2027-01-01') + 12 * hour)).toBe(0.5)
    expect([axis.at(0), axis.at(day('2029-01-01'))]).toEqual([0, 365])
  })

  test('days without work are shaded as one stretch, or left out and then nothing stands in them', () => {
    const range = { scale: 'days', from: day('2027-03-22'), to: day('2027-04-03'), calendar: week } as const
    expect(axisOf(range).off).toEqual([{ at: 4, size: 4 }])
    const short = axisOf({ ...range, compact: true })
    expect([short.units, short.off]).toEqual([8, []])
    expect(short.at(day('2027-03-30'))).toBe(4)
    // Good Friday stands where the next worked day begins.
    expect(short.at(day('2027-03-27'))).toBe(4)
    expect(dayText(short.timeAt(4))).toBe('2027-03-30')
    // A line stands where days are left out, and nowhere else.
    expect([short.breaks, axisOf(range).breaks]).toEqual([[4], []])
  })

  test('hours: the night is shaded, and the range begins with a full hour', () => {
    const from = day('2027-02-10') + 6.4 * hour
    const axis = axisOf({ scale: 'hours', from, to: day('2027-02-11'), calendar: week })
    expect([axis.units, axis.at(day('2027-02-10') + 7.5 * hour)]).toEqual([18, 1.5])
    expect(axis.off).toEqual([{ at: 0, size: 1 }, { at: 11, size: 7 }])
  })

  test('elapsed: the whole run is one unit', () => {
    const axis = axisOf({ scale: 'elapsed', from: 1000, to: 253_000, calendar: every })
    expect([axis.at(1000), axis.at(127_000), axis.at(253_000), axis.timeAt(0.5)]).toEqual([0, 0.5, 1, 127_000])
  })
})

describe('what is written above it', () => {
  const plan = axisOf({ scale: 'weeks', from: day('2027-01-11'), to: day('2027-02-13'), calendar: week })
  test('as fine as there is room: days, Mondays, months', () => {
    const days = headOf(plan, 60, 'en-GB', day('2027-01-13') + hour)
    expect(labels(days.ticks).slice(0, 3)).toEqual(['Mon 11', 'Tue 12', 'Wed 13'])
    expect(days.ticks.filter((tick) => tick.now).map((tick) => tick.label)).toEqual(['Wed 13'])
    expect(labels(headOf(plan, 30, 'en-GB').ticks).slice(0, 2)).toEqual(['11', '12'])
    const weeks = headOf(plan, 16, 'en-GB')
    expect(labels(weeks.ticks)).toEqual(['11', '18', '25', '1', '8'])
    expect(labels(weeks.groups)).toEqual(['January 2027', 'February 2027'])
    const months = headOf(plan, 3, 'de-DE')
    expect([labels(months.ticks), labels(months.groups)]).toEqual([['Jan', 'Feb'], ['2027']])
  })

  test('days under the number of their week, with the month where there is room for it', () => {
    const wk = (number: number) => `Wk ${number}`
    const compact = axisOf({ scale: 'days', from: day('2026-12-31'), to: day('2027-01-16'), calendar: week, compact: true })
    expect(labels(headOf(compact, 60, 'en-GB', undefined, wk).groups)).toEqual(['Wk 53', 'Wk 1, January 2027', 'Wk 2, January 2027'])
    expect(labels(headOf(compact, 30, 'en-GB', undefined, wk).groups)).toEqual(['Wk 53', 'Wk 1', 'Wk 2'])
    // Where a tick is a week already, the months are what is missing.
    expect(labels(headOf(plan, 16, 'en-GB', undefined, wk).groups)).toEqual(['January 2027', 'February 2027'])
  })

  test('a month too narrow for its name is written short, then not at all', () => {
    const cut = axisOf({ scale: 'weeks', from: day('2027-01-28'), to: day('2027-03-01'), calendar: every })
    expect(labels(headOf(cut, 16, 'en-GB').groups)).toEqual(['Jan', 'February 2027'])
    expect(labels(headOf(cut, 8, 'en-GB').groups)).toEqual(['', 'February 2027'])
  })

  test('a week that begins with a holiday says the first day that is there', () => {
    const easter = axisOf({ scale: 'days', from: day('2027-03-22'), to: day('2027-04-10'), calendar: week, compact: true })
    expect(labels(headOf(easter, 12, 'en-GB').ticks)).toEqual(['22', '30', '5'])
  })

  test('hours: from every five minutes to every third hour', () => {
    const axis = axisOf({ scale: 'hours', from: day('2027-02-10'), to: day('2027-02-11'), calendar: every })
    expect(labels(headOf(axis, 44, 'de-DE').ticks).slice(0, 3)).toEqual(['00:00', '02:00', '04:00'])
    expect(labels(headOf(axis, 220, 'de-DE').ticks).slice(0, 3)).toEqual(['00:00', '00:15', '00:30'])
    expect(labels(headOf(axis, 160, 'en-US').ticks).slice(0, 3).map((label) => label.replace(/\s/g, ' '))).toEqual(['12 AM', '12:30 AM', '1 AM'])
    expect(labels(headOf(axis, 44, 'en-GB').groups)).toEqual(['Wednesday 10 February'])
  })

  test('the time of now is written as the hours beside it', () => {
    const said = (locale: string): string => new Intl.DateTimeFormat(locale, clockOptions(locale)).format(new Date(2027, 1, 10, 9, 42)).replace(/\s/g, ' ')
    expect(['de-DE', 'en-GB', 'en-US'].map(said)).toEqual(['09:42', '09:42', '9:42 AM'])
  })

  test('elapsed: round steps, in the unit that fits', () => {
    const run = axisOf({ scale: 'elapsed', from: 0, to: 252_000, calendar: every })
    expect(labels(headOf(run, 800, 'en-GB').ticks)).toEqual(['0s', '30s', '1m', '1m 30s', '2m', '2m 30s', '3m', '3m 30s', '4m'])
    expect(elapsedText(1840, 'en-GB')).toBe('1.8s')
    expect(['de-DE', 'en-GB'].map((locale) => [250, 1840, 65_000, 9_600_000].map((ms) => elapsedText(ms, locale)))).toEqual([['250ms', '1,8s', '1m 05s', '2h 40m'], ['250ms', '1.8s', '1m 05s', '2h 40m']])
    expect(elapsedText(7_199_000, 'en-GB')).toBe('2h')
  })
})
