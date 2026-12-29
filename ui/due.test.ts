import { describe, expect, test } from 'bun:test'
import { doneAt, dueIn } from './due'

/** Tuesday, 12 January 2027, 09:42 by the reader's clock. */
const now = new Date(2027, 0, 12, 9, 42)
const at = (day: number, hours: number, minutes = 0): string => new Date(2027, 0, day, hours, minutes).toISOString()

describe('dueIn', () => {
  test('a date counts to the end of its day', () => {
    expect(dueIn('2027-01-12', 'en', now)).toEqual({ text: 'today', state: 'soon' })
    expect(dueIn('2027-01-12', 'en', new Date(2027, 0, 12, 23, 59)).state).toBe('soon')
    expect(dueIn('2027-01-12', 'en', new Date(2027, 0, 13, 0, 1))).toEqual({ text: 'yesterday', state: 'late' })
    expect(dueIn('2027-01-13', 'de', now)).toEqual({ text: 'morgen', state: 'ahead' })
    expect(dueIn('2027-01-15', 'en', now).text).toBe('in 3 days')
    expect(dueIn('2027-01-22', 'en', now).text).toBe('Jan 22')
    expect(dueIn('2026-12-30', 'de', now)).toEqual({ text: '30. Dez. 2026', state: 'late' })
  })

  test('a time counts to the minute, in minutes only when it is close', () => {
    expect(dueIn(at(12, 10), 'en', now)).toEqual({ text: 'in 18 minutes', state: 'soon' })
    expect(dueIn(at(12, 9, 30), 'en', now)).toEqual({ text: '12 minutes ago', state: 'late' })
    expect(dueIn(at(12, 16), 'de', now)).toEqual({ text: '16:00', state: 'ahead' })
    expect(dueIn(at(13, 10), 'de', now).text).toBe('morgen, 10:00')
    expect(dueIn(at(11, 10), 'de', now)).toEqual({ text: 'gestern, 10:00', state: 'late' })
    expect(dueIn(at(20, 10), 'de', now).text).toBe('20. Jan., 10:00')
    expect(dueIn(new Date(2028, 0, 20, 10).toISOString(), 'en', now).text).toBe('Jan 20, 2028, 10:00\u00a0AM')
  })
})

test('what is no date stands there as it was written, and takes no page down', () => {
  for (const due of ['2027-02-29', '2027-13-01', 'end of the month', '']) expect(dueIn(due, 'en', now)).toEqual({ text: due, state: 'ahead' })
  expect(dueIn('2028-02-29', 'en', now).text).toBe('Feb 29, 2028')
  expect(doneAt('unknown', 'en', now)).toBe('unknown')
})

test('doneAt: the day only when it was another one, the year only when it was another one', () => {
  expect(doneAt(at(12, 8, 5), 'de', now)).toBe('08:05')
  expect(doneAt(at(5, 14, 20), 'en', now)).toBe('Jan 5, 2:20\u00a0PM')
  expect(doneAt(at(5, 14, 20), 'en', now, true)).toBe('Jan 5')
  expect(doneAt(at(12, 8, 5), 'de', now, true)).toBe('08:05')
  expect(doneAt(new Date(2026, 11, 16, 14, 20).toISOString(), 'en', now)).toBe('Dec 16, 2026, 2:20\u00a0PM')
})
