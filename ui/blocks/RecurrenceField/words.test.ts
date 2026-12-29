import { expect, test } from 'bun:test'
import { createI18n } from 'vue-i18n'
import { messages } from '../../messages'
import type { Recurrence } from './recurrence'
import { ordinal, recurrenceText, type Translate } from './words'

const said = (locale: 'en' | 'de') => {
  const { t } = createI18n({ legacy: false, locale, messages }).global
  return (some: Partial<Recurrence>, options?: Parameters<typeof recurrenceText>[3]) => recurrenceText({ every: 'day', days: [], times: [], ...some }, t as unknown as Translate, locale, options)
}
const [en, de] = [said('en'), said('de')]

test('as people say it', () => {
  expect(en({ every: 'week', days: [5, 4, 3, 2, 1], times: ['09:30'] })).toBe('Every weekday at 9:30\u00a0AM')
  expect(en({ times: ['15:10', '06:20', '08:40'] })).toBe('Every day at 6:20\u00a0AM, 8:40\u00a0AM, and 3:10\u00a0PM')
  expect(en({ every: 'week', days: [4, 2], times: ['02:00'] })).toBe('Every Tuesday and Thursday at 2:00\u00a0AM')
  expect(en({ every: 'week', days: [1, 2, 3, 4, 5, 6, 7] })).toBe('Every day')
  expect(en({ every: 'week', interval: 2, days: [5] })).toBe('Every 2 weeks on Friday')
  expect(en({ every: 'month', days: [1], times: ['04:00'] })).toBe('On the 1st of every month at 4:00\u00a0AM')
  expect(en({ every: 'month', days: [31, 15] })).toBe('On the 15th and the last day of every month')
  expect(en({ every: 'month', interval: 3, days: [{ nth: -1, weekday: 5 }] })).toBe('Every 3 months on the last Friday')
  expect(en({ every: 'year', month: 12, days: [31] })).toBe('Every year on December 31')
  expect(en({ every: 'year', month: 11, days: [{ nth: 4, weekday: 4 }] })).toBe('Every year on the 4th Thursday of November')
})

test('in German', () => {
  expect(de({ every: 'week', days: [1, 2, 3, 4, 5], times: ['09:30'] })).toBe('Montag bis Freitag um 09:30 Uhr')
  expect(de({ times: ['06:20', '08:40', '15:10'] })).toBe('Jeden Tag um 06:20, 08:40 und 15:10 Uhr')
  expect(de({ every: 'week', days: [2, 4] })).toBe('Jeden Dienstag und Donnerstag')
  expect(de({ every: 'month', days: [1, 15] })).toBe('Jeden Monat am 1. und am 15.')
  expect(de({ every: 'month', interval: 2, days: [{ nth: -1, weekday: 5 }] })).toBe('Alle 2 Monate am letzten Freitag')
  expect(de({ every: 'year', month: 11, days: [{ nth: -1, weekday: 5 }] })).toBe('Jedes Jahr am letzten Freitag im November')
  expect(de({ every: 'year', month: 3, days: [1] })).toBe('Jedes Jahr am 1. März')
})

test('a day that February does not have, or not always, is its last one', () => {
  expect(en({ every: 'year', month: 2, days: [31] })).toBe('Every year on the last day of February')
  expect(en({ every: 'year', month: 2, days: [29] })).toBe('Every year on the last day of February')
  expect(en({ every: 'year', month: 2, days: [28] })).toBe('Every year on February 28')
  expect(en({ every: 'year', month: 4, days: [31] })).toBe('Every year on the last day of April')
})

test('from when, until when, how often, and switched off', () => {
  expect(en({ from: '2027-01-04' }, { today: '2026-12-28' })).toBe('Every day, from 01/04/2027')
  expect(en({ from: '2026-01-04' }, { today: '2026-12-28' })).toBe('Every day')
  expect(de({ until: '2027-06-30' })).toBe('Jeden Tag, bis 30.06.2027')
  expect(en({ count: 12 })).toBe('Every day, 12 times')
  expect(en({ every: 'week', days: [5], times: ['16:00'] }, { off: true })).toBe('Every Friday at 4:00\u00a0PM, off')
  expect(en({ every: 'week' })).toBe('')
})

test('the endings of English numbers', () => {
  expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 30].map((n) => ordinal(n, 'en'))).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '30th'])
  expect(ordinal(3, 'de')).toBe('3.')
})
