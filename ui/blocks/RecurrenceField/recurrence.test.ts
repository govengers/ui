import { expect, test } from 'bun:test'
import { allDates, isComplete, isWeekdays, nextDates, ruleFor, type Recurrence } from './recurrence'

/** Monday, 28.12.2026, 10:30. */
const now = { day: '2026-12-28', time: '10:30' }
const rule = (some: Partial<Recurrence>): Recurrence => ({ every: 'day', days: [], times: [], ...some })
const days = (some: Partial<Recurrence>, n = 3, at: { day: string; time?: string } = now) => nextDates(rule(some), at, n).map(({ day, time }) => (time ? `${day} ${time}` : day))

test('weekdays at 09:30: today it is over, and the weekend is left out', () => {
  const weekdays = { every: 'week' as const, days: [1, 2, 3, 4, 5], times: ['09:30'] }
  expect(days(weekdays, 5)).toEqual(['2026-12-29 09:30', '2026-12-30 09:30', '2026-12-31 09:30', '2027-01-01 09:30', '2027-01-04 09:30'])
  expect(days(weekdays, 1, { day: '2026-12-28', time: '09:29' })).toEqual(['2026-12-28 09:30'])
  expect(isWeekdays(rule(weekdays))).toBe(true)
  expect(isWeekdays(rule({ every: 'week', days: [1, 2, 3, 4, 6] }))).toBe(false)
})

test('several times a day come in their order, whatever order they were written in', () => {
  expect(days({ times: ['15:10', '06:20', '08:40'] }, 4)).toEqual(['2026-12-28 15:10', '2026-12-29 06:20', '2026-12-29 08:40', '2026-12-29 15:10'])
})

test('a whole day counts today', () => {
  expect(days({ every: 'week', days: [1] }, 2)).toEqual(['2026-12-28', '2027-01-04'])
})

test('every second week is counted from the first one, however long ago that was', () => {
  const second = { every: 'week' as const, interval: 2, days: [1, 4], from: '2026-12-31' }
  // The first week has only its Thursday left.
  expect(days(second, 4)).toEqual(['2026-12-31', '2027-01-11', '2027-01-14', '2027-01-25'])
  // 572 weeks before today, and 573.
  expect(days({ ...second, from: '2016-01-11' }, 3)).toEqual(['2026-12-28', '2026-12-31', '2027-01-11'])
  expect(days({ ...second, from: '2016-01-04' }, 1)).toEqual(['2027-01-04'])
  expect(days({ interval: 3, from: '2026-12-27' }, 2)).toEqual(['2026-12-30', '2027-01-02'])
})

test('a month without the 30th uses its last day, and 31 is the last one of every month', () => {
  expect(days({ every: 'month', days: [30] }, 3)).toEqual(['2026-12-30', '2027-01-30', '2027-02-28'])
  expect(days({ every: 'month', days: [31] }, 3)).toEqual(['2026-12-31', '2027-01-31', '2027-02-28'])
  // Both on the 28th of February: once.
  expect(days({ every: 'month', days: [30, 31], from: '2027-02-01' }, 2)).toEqual(['2027-02-28', '2027-03-30'])
})

test('the 1st and the 15th, every quarter', () => {
  expect(days({ every: 'month', days: [15, 1] }, 3)).toEqual(['2027-01-01', '2027-01-15', '2027-02-01'])
  expect(days({ every: 'month', interval: 3, days: [1], from: '2026-10-01' }, 2)).toEqual(['2027-01-01', '2027-04-01'])
})

test('a weekday of the month: the last Friday, the second Tuesday', () => {
  expect(days({ every: 'month', days: [{ nth: -1, weekday: 5 }] }, 3)).toEqual(['2027-01-29', '2027-02-26', '2027-03-26'])
  expect(days({ every: 'month', days: [{ nth: 2, weekday: 2 }] }, 2)).toEqual(['2027-01-12', '2027-02-09'])
})

test('once a year, and the 29th of February', () => {
  expect(days({ every: 'year', month: 12, days: [31] }, 2)).toEqual(['2026-12-31', '2027-12-31'])
  expect(days({ every: 'year', month: 3, days: [1] }, 1)).toEqual(['2027-03-01'])
  expect(days({ every: 'year', month: 2, days: [29] }, 2)).toEqual(['2027-02-28', '2028-02-29'])
})

test('it ends on a day, or after so many times', () => {
  expect(days({ until: '2026-12-29' }, 5)).toEqual(['2026-12-28', '2026-12-29'])
  expect(days({ until: '2026-12-01' }, 5)).toEqual([])
  expect(days({ from: '2026-12-26', count: 4 }, 5)).toEqual(['2026-12-28', '2026-12-29'])
  // Twice a day: the fifth time was this morning.
  expect(days({ from: '2026-12-26', count: 5, times: ['08:00', '18:00'] }, 5)).toEqual([])
  expect(days({ from: '2026-12-26', count: 6, times: ['08:00', '18:00'] }, 5)).toEqual(['2026-12-28 18:00'])
})

test('09:30 stays 09:30 over the change of the clocks', () => {
  expect(days({ times: ['09:30'] }, 2, { day: '2027-03-27', time: '10:00' })).toEqual(['2027-03-28 09:30', '2027-03-29 09:30'])
})

test('a rule without a day has no dates and says that it is not complete', () => {
  expect(isComplete(rule({ every: 'week' }))).toBe(false)
  expect(days({ every: 'week' })).toEqual([])
  expect(days({ every: 'month' })).toEqual([])
})

test('a new rule falls on the day it is made on', () => {
  expect(ruleFor('week', now.day, ['09:00'])).toEqual({ every: 'week', days: [1], times: ['09:00'] })
  expect(ruleFor('month', now.day, [])).toEqual({ every: 'month', days: [28], times: [] })
  expect(ruleFor('year', now.day, [])).toEqual({ every: 'year', days: [28], month: 12, times: [] })
})

test('every second week begins on the day the rule says: Sunday and Monday are together, or a week apart', () => {
  const some = { every: 'week' as const, interval: 2, days: [7, 1], from: '2027-01-03' }
  expect(days(some, 4)).toEqual(['2027-01-03', '2027-01-11', '2027-01-17', '2027-01-25'])
  expect(days({ ...some, firstDay: 7 }, 4)).toEqual(['2027-01-03', '2027-01-04', '2027-01-17', '2027-01-18'])
})

test('all dates of a rule that ends, and none of one that goes on', () => {
  expect(allDates(rule({ every: 'month', interval: 3, days: [1], from: '2027-01-01', count: 8 }), now.day)?.at(-1)).toEqual({ day: '2028-10-01' })
  expect(allDates(rule({ every: 'month', days: [1], from: '2026-01-01', until: '2027-02-10' }), now.day)).toHaveLength(14)
  expect([allDates(rule({}), now.day), allDates(rule({ until: '9999-01-01' }), now.day)]).toEqual([undefined, undefined])
})
