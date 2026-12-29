import { describe, expect, test } from 'bun:test'
import { aroundNumbers, countryOptions, formatAge, formatBytes, formatCountry, formatCurrency, formatDate, formatDateTime, formatSpan, formatTime, inSentence, phoneHref } from './format'

describe('format', () => {
  test('a time of the day never ends a line before its AM', () => {
    const at = new Date(2027, 0, 19, 9, 6)
    expect(formatTime(at, 'en')).toBe('9:06\u00a0AM')
    expect(formatDateTime(at, 'en')).toEndWith(' 9:06\u00a0AM')
    expect(formatDateTime(at, 'en', { hour: 'numeric' })).toBe('9\u00a0AM')
    expect([formatTime(at, 'de'), formatTime(at, 'en-GB'), formatDate(at, 'en')]).toEqual(['09:06', '09:06', 'Jan 19, 2027'])
  })

  test('formatSpan picks the two leading units', () => {
    expect(formatSpan(12)).toBe('12s')
    expect(formatSpan(65)).toBe('1m 05s')
    expect(formatSpan(3900)).toBe('1h 05m')
    expect(formatSpan(-3)).toBe('0s')
  })

  test('formatBytes steps through units', () => {
    expect(formatBytes(512, 'en')).toBe('512 B')
    expect(formatBytes(1536, 'en')).toBe('1.5 kB')
    expect(formatBytes(5 * 1024 ** 3, 'en')).toBe('5 GB')
    // Beside another size it takes the unit of that one.
    expect(formatBytes(650_000, 'en', 3 * 1024 ** 2)).toBe('0.6 MB')
    expect(formatBytes(0, 'en', 3 * 1024 ** 2)).toBe('0 MB')
    expect(formatBytes(2.99 * 1024 ** 2, 'en', 3 * 1024 ** 2)).toBe('2.9 MB')
    // The whole is rounded, too: 4 kB before the end it is not all of it.
    expect([formatBytes(3 * 1024 ** 2, 'en', 3_150_000), formatBytes(3_150_000, 'en')]).toEqual(['2.9 MB', '3 MB'])
    expect([formatBytes(1.55 * 1024 ** 2, 'en'), formatBytes(-1536, 'en'), formatBytes(0, 'en', 1.04 * 1024 ** 2)]).toEqual(['1.6 MB', '-1.5 kB', '0 MB'])
  })

  test('formatCurrency takes number options, never another style or currency', () => {
    expect(formatCurrency(1234.5, 'en', 'EUR')).toBe('€1,234.50')
    expect(formatCurrency(12.5, 'en', 'EUR', { signDisplay: 'exceptZero' })).toBe('+€12.50')
    expect(formatCurrency(-3, 'en', 'EUR', { signDisplay: 'exceptZero' })).toBe('-€3.00')
    expect(formatCurrency(0, 'en', 'EUR', { signDisplay: 'exceptZero' })).toBe('€0.00')
    expect(formatCurrency(12, 'en', 'EUR', { style: 'percent', currency: 'USD' })).toBe('€12.00')
  })

  test('formatAge is relative to a given now', () => {
    const now = new Date('2026-11-02T12:00:00Z')
    expect(formatAge('2026-11-02T11:57:00Z', 'en', now)).toBe('3 minutes ago')
    expect(formatAge('2026-11-04T12:00:00Z', 'en', now)).toBe('in 2 days')
    expect(formatAge(now, 'en', now)).toBe('now')
  })

  test('formatAge counts no seconds, rounds nothing up and turns into a date after a week', () => {
    const now = new Date('2026-11-24T12:00:00Z')
    const ago = (seconds: number, locale = 'en') => formatAge(now.getTime() - seconds * 1000, locale, now)
    expect([ago(1), ago(59), ago(60), ago(119)]).toEqual(['now', 'now', '1 minute ago', '1 minute ago'])
    expect([ago(100 * 60), ago(24 * 3600 - 1), ago(24 * 3600)]).toEqual(['1 hour ago', '23 hours ago', 'yesterday'])
    expect([ago(6 * 86400), ago(7 * 86400), ago(35 * 86400)]).toEqual(['6 days ago', 'Nov 17, 2026', 'Oct 20, 2026'])
    expect([ago(5, 'de'), ago(2 * 86400, 'de'), ago(35 * 86400, 'de')]).toEqual(['jetzt', 'vorgestern', '20.10.2026'])
    expect([ago(-30), ago(-90 * 60), ago(-90 * 86400)]).toEqual(['now', 'in 1 hour', 'Feb 22, 2027'])
  })
})

test('formatAge counts days by the calendar: what happened on Sunday evening is not "yesterday" on Tuesday', () => {
  const tuesday = new Date('2026-12-29T16:00:00')
  const say = (at: string, locale = 'en'): string => formatAge(new Date(at), locale, tuesday)
  expect([say('2026-12-28T17:00:00'), say('2026-12-28T09:00:00'), say('2026-12-27T17:00:00'), say('2026-12-27T17:00:00', 'de')]).toEqual(['23 hours ago', 'yesterday', '2 days ago', 'vorgestern'])
  expect([say('2026-12-31T09:00:00'), say('2026-12-22T17:00:00'), say('2026-12-23T01:00:00')]).toEqual(['in 2 days', 'Dec 22, 2026', '6 days ago'])
})

test('inSentence: a word that began a line goes on small, a letter, a code and a name in capitals stay', () => {
  expect(['This month', 'Newest first', 'A to Z', 'Q3 2026', 'CSV', '14.12.2026', ''].map((text) => inSentence(text, 'en'))).toEqual(['this month', 'newest first', 'A to Z', 'Q3 2026', 'CSV', '14.12.2026', ''])
  expect(inSentence('Ältestes zuerst', 'de')).toBe('ältestes zuerst')
})

test('the number of a record is a part of its own, so that a line cannot end at its hyphen', () => {
  const numbers = (text: string): string[] => aroundNumbers(text).filter((_, at) => at % 2 === 1)
  expect(aroundNumbers('One delivery of SO-4141 shipped.')).toEqual(['One delivery of ', 'SO-4141', ' shipped.'])
  expect(numbers('SO-4121, V6-1118 und A-03-2, dazu die Rechnung 2026-0118.')).toEqual(['SO-4121', 'V6-1118', 'A-03-2', '2026-0118'])
  expect(aroundNumbers('Shut-off valve of the E-class, half-10, LF-M10')).toHaveLength(1)
})

test('a phone number calls what was meant: no trunk zero behind a country code, an extension of its own', () => {
  expect(['+49 171 39200 05', '+49 (0)40 1234-56', '040 1234 ext. 56', '+44 20 7946 0958 x12', '+49 40 1234 Durchwahl 7', '(040) 12 34'].map(phoneHref))
    .toEqual(['tel:+491713920005', 'tel:+4940123456', 'tel:0401234;ext=56', 'tel:+442079460958;ext=12', 'tel:+49401234;ext=7', 'tel:0401234'])
})

describe('countries', () => {
  test('a code reads as a name; anything else comes back instead of throwing', () => {
    expect(formatCountry('DE', 'en')).toBe('Germany')
    expect(formatCountry('DE', 'de')).toBe('Deutschland')
    for (const text of ['Germany', '', 'de', 'D']) expect(formatCountry(text, 'en')).toBe(text)
  })
  test('options are sorted by name and keep a stored value that is not in the list', () => {
    expect(countryOptions(['US', 'DE'], 'en', 'Germania').map(option => option.label)).toEqual(['Germania', 'Germany', 'United States'])
    expect(countryOptions(['DE'], 'en', 'DE')).toHaveLength(1)
  })
})
