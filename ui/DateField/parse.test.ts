// What people type for a day and a time, in German, English and Swedish order. Today is Monday, 28.12.2026.
import { describe, expect, test } from 'bun:test'
import { formatClock, formatDay } from '../dates'
import { parseDay, parseTime } from './parse'

const today = '2026-12-28'
const de = (text: string, more = {}) => parseDay(text, { locale: 'de', today, ...more })
const en = (text: string, more = {}) => parseDay(text, { locale: 'en', today, ...more })
const table = (read: (text: string) => string | undefined, rows: Record<string, string | undefined>): void => {
  expect(Object.fromEntries(Object.keys(rows).map((text) => [text, read(text)]))).toEqual(rows)
}

describe('parseDay', () => {
  test('digits as Germans type them', () => table(de, {
    '28.12.2026': '2026-12-28', '28.12.26': '2026-12-28', '28.12.': '2026-12-28', '28.12': '2026-12-28', '3.2.': '2027-02-03', '2812': '2026-12-28', '281226': '2026-12-28', '28122026': '2026-12-28',
    '1,3': '2027-03-01', '28 12 2026': '2026-12-28', '28/12/26': '2026-12-28', '2026-12-28': '2026-12-28', '20261228': '2026-12-28', '28.': '2026-12-28', '3': '2026-12-03', '12/28/2026': '2026-12-28',
  }))

  test('digits as Americans type them; points stand between day and month everywhere', () => table(en, {
    '12/28/2026': '2026-12-28', '12/28/26': '2026-12-28', '1/3': '2027-01-03', '1228': '2026-12-28', '28.12.': '2026-12-28', '28/12/2026': '2026-12-28', '12-28': '2026-12-28', '3rd': '2026-12-03',
  }))

  test('the year first', () => {
    for (const text of ['2026-12-28', '2026/12/28', '20261228', '261228', '12-28', '12/28']) expect(parseDay(text, { locale: 'sv', today })).toBe(today)
  })

  test('without a year the nearest day is meant, one between min and max first', () => {
    expect([de('5.1.'), de('1.9.'), de('29.2.')]).toEqual(['2027-01-05', '2026-09-01', '2028-02-29'])
    expect(de('5.1.', { max: today })).toBe('2026-01-05')
    expect(de('1.9.', { min: today })).toBe('2027-09-01')
    // Nothing fits: the nearest, so that the field can say why it may not be.
    expect(de('1.9.', { min: '2026-12-01', max: '2026-12-31' })).toBe('2026-09-01')
  })

  test('of a span the other end says which year and which month', () => {
    // From the 1st of March 2026 until the 15th of April: not the one of 2027, though that is nearer to today.
    expect([de('15.4.', { after: '2026-03-01' }), de('28.2.', { after: '2026-03-01' }), de('3', { after: '2026-03-01' }), de('1', { after: '2026-03-02' })]).toEqual(['2026-04-15', '2027-02-28', '2026-03-03', '2026-04-01'])
    expect([en('3/1', { before: '2026-12-31' }), en('1/5', { before: '2027-01-10' }), en('3/1', { before: '2019-06-30' })]).toEqual(['2026-03-01', '2027-01-05', '2019-03-01'])
    // The limits come first.
    expect(de('15.4.', { after: '2026-03-01', min: '2027-01-01' })).toBe('2027-04-15')
  })

  test('a day alone is one of this month, and of the next where this one is over', () => {
    expect([de('3'), de('3', { min: today }), de('30', { max: today }), de('30.', { min: '2027-02-01' })]).toEqual(['2026-12-03', '2027-01-03', '2026-11-30', '2027-03-30'])
    // From today on, also where the span begins today; and as far ahead as the limits lie.
    expect([de('3', { after: today }), de('28', { after: today }), de('3', { before: today }), de('3', { min: '2027-04-01' }), de('1.3.', { min: '2032-01-01' }), de('1.3.', { max: '1990-06-30' })])
      .toEqual(['2027-01-03', '2026-12-28', '2026-12-03', '2027-04-03', '2032-03-01', '1990-03-01'])
    expect(parseDay('31', { locale: 'de', today: '2026-11-12' })).toBe('2026-10-31')
  })

  test('two digits of a year: at most twenty years ahead', () => {
    expect([de('1.5.74'), de('1.5.46'), de('1.5.47'), de('1.5.26')]).toEqual(['1974-05-01', '2046-05-01', '1947-05-01', '2026-05-01'])
    expect(de('1.5.40', { max: today })).toBe('1940-05-01')
  })

  test('names of months', () => {
    table(en, { '28 dec': '2026-12-28', 'dec 28': '2026-12-28', 'December 28, 2026': '2026-12-28', '4 may 25': '2025-05-04', 'may 4th': '2027-05-04', '28dec': '2026-12-28' })
    table(de, { '28. Dezember': '2026-12-28', '28. Dez. 2026': '2026-12-28', '1. März': '2027-03-01', '1. maerz': undefined, '4 mai 2025': '2025-05-04', '28.dez': '2026-12-28' })
    expect(parseDay('14 juillet 2026', { locale: 'fr', today })).toBe('2026-07-14')
  })

  test('words', () => {
    table(en, { 'today': '2026-12-28', 'T': '2026-12-28', 'yesterday': '2026-12-27', 'tomorrow': '2026-12-29', 'next fri': '2027-01-01', 'fri': '2027-01-01', 'on Friday': '2027-01-01', 'mon': '2027-01-04', 'last friday': '2026-12-25', 'next week': '2027-01-04', 'eom': '2026-12-31', 'start of month': '2026-12-01' })
    table(de, { 'heute': '2026-12-28', 'morgen': '2026-12-29', 'übermorgen': '2026-12-30', 'gestern': '2026-12-27', 'nächsten Freitag': '2027-01-01', 'letzten fr': '2026-12-25', 'mo': '2027-01-04', 'Monatsende': '2026-12-31', 'tomorrow': '2026-12-29' })
  })

  test('so many days, weeks, months from today', () => {
    table(en, { '+14': '2027-01-11', '-3': '2026-12-25', '+2w': '2027-01-11', '+1m': '2027-01-28', '- 1 year': '2025-12-28', 'in 3 days': '2026-12-31', '3 days ago': '2026-12-25', 'in 2 weeks': '2027-01-11' })
    table(de, { '+14': '2027-01-11', '+2w': '2027-01-11', '+3t': '2026-12-31', '+1j': '2027-12-28', 'in 3 Tagen': '2026-12-31', 'vor 2 Wochen': '2026-12-14' })
  })

  test('what is no day is nothing', () => {
    for (const text of ['', ' ', '30.2.2026', '32.12.', '13/13/2026', '1999', 'x', 'dec', 'dec 2026', '312', '1.2.3', '28.12.202', 'this week', '99999999', 'constructor']) expect([text, en(text), de(text)]).toEqual([text, undefined, undefined])
  })
})

test('parseTime', () => {
  const read = (rows: Record<string, string | undefined>) => table(parseTime, rows)
  read({ '9': '09:00', '09': '09:00', '930': '09:30', '0930': '09:30', '9:30': '09:30', '9.30': '09:30', '9,30': '09:30', '21 Uhr': '21:00', '9h30': '09:30', '9 pm': '21:00', '930p': '21:30', '12 am': '00:00', '12pm': '12:00', '24:00': '00:00', '9:75': undefined, '13 pm': undefined, '': undefined, 'nine': undefined })
})

test('a year of two digits that means this year is this year, also where the limit forbids it', () => {
  const read = (text: string, more: object = {}) => parseDay(text, { locale: 'en', today: '2026-12-28', ...more })
  // Tomorrow by mistake in a date of birth: said, not moved by a century.
  expect(read('12/29/26', { max: '2026-12-28' })).toBe('2026-12-29')
  expect(read('5/4/87', { max: '2026-12-28' })).toBe('1987-05-04')
  expect(read('3/1/30', { max: '2026-12-28' })).toBe('1930-03-01')
})

test('a distance counts from the other end of a span, where there is one', () => {
  const read = (text: string, more: object = {}) => parseDay(text, { locale: 'en', today: '2026-12-28', ...more })
  expect(read('+14', { after: '2026-12-01' })).toBe('2026-12-15')
  expect(read('-7', { before: '2026-12-31' })).toBe('2026-12-24')
  expect([read('+14'), read('+14', { before: '2026-12-01' }), read('in 14 days', { after: '2026-12-01' })]).toEqual(['2027-01-11', '2027-01-11', '2027-01-11'])
})

test('what a field writes it can read again, in other alphabets and with their words for the half of the day', () => {
  for (const locale of ['en', 'de', 'th-TH', 'ar-EG', 'fa-IR', 'ko-KR', 'ja-JP', 'es-MX', 'zh-TW', 'sq-AL', 'bg-BG', 'mk-MK', 'so-SO', 'en-US-u-hc-h24']) {
    expect([locale, parseDay(formatDay('2026-12-28', locale), { locale, today: '2026-12-28' })]).toEqual([locale, '2026-12-28'])
    for (const time of ['09:30', '21:30', '00:05', '00:45', '12:00']) expect([locale, parseTime(formatClock(time, locale), locale)]).toEqual([locale, time])
  }
})

test('the other end of a span never moves a year by a century, a limit does', () => {
  const read = (text: string, more: object = {}) => parseDay(text, { locale: 'en', today: '2026-12-28', ...more })
  // The first day of a report of November, two years ahead by a slip.
  expect(read('01/01/28', { before: '2026-11-30' })).toBe('2028-01-01')
  expect(read('01/01/28', { before: '2026-11-30', max: '2026-12-28' })).toBe('2028-01-01')
  expect(read('5/4/28', { after: '1950-01-01' })).toBe('2028-05-04')
  expect(read('5/4/36', { max: '2026-12-28' })).toBe('1936-05-04')
})

test('eight digits with the year first are that year, not one of the Middle Ages', () => {
  for (const locale of ['en', 'de']) {
    const read = (text: string) => parseDay(text, { locale, today: '2026-12-28' })
    expect([locale, read('20011231'), read('20120101'), read('19991130')]).toEqual([locale, '2001-12-31', '2012-01-01', '1999-11-30'])
  }
  expect([parseDay('28122026', { locale: 'de' }), parseDay('12282026', { locale: 'en' }), parseDay('04051987', { locale: 'de' })]).toEqual(['2026-12-28', '2026-12-28', '1987-05-04'])
})

test('no day beyond the year 9999', () => {
  expect([parseDay('+9999y', { locale: 'en', today: '2026-12-28' }), parseDay('+9999w', { locale: 'en', today: '2026-12-28' })]).toEqual([undefined, '2218-08-17'])
})

test('a space between the figures of a time stands for the colon', () => {
  const read = (rows: Record<string, string | undefined>) => table(parseTime, rows)
  read({ '12 05 pm': '12:05', '12 5 pm': undefined, '1 2': undefined, '9 30': '09:30', '21 uhr 30': '21:30', '9 p.m.': '21:00', '9.30 p.m.': '21:30' })
})

test('an hour alone is the one after the beginning, where a clock has twelve', () => {
  const read = (text: string, after = '08:15', locale = 'en') => parseTime(text, locale, after)
  expect([read('5'), read('445'), read('9'), read('5 am'), read('05:00'), read('17')]).toEqual(['17:00', '16:45', '09:00', '05:00', '05:00', '17:00'])
  expect([read('5', '22:00'), read('5', '08:15', 'de')]).toEqual(['05:00', '05:00'])
})

test('a day ends at 24:00, and has no time after it', () => {
  expect(['24', '24:00', '2400', '24:30', '2430', '24.59'].map((text) => parseTime(text, 'de'))).toEqual(['00:00', '00:00', '00:00', undefined, undefined, undefined])
  // A clock that begins with 24 itself.
  expect(parseTime('24:45', 'en-US-u-hc-h24')).toBe('00:45')
})
