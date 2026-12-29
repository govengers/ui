// What people type for a day: "28.12.", "2812", "28 dec", "tomorrow", "next fri", "+14". The answer
// is a day or nothing, never a guess that hides itself: DateField shows what it read while they type.
//
// The idea of one table of words per language is from frappe-ui, src/components/DatePicker/naturalDate.ts
// (https://github.com/frappe/frappe-ui, MIT); the rules and the German table are our own.
import { dayFrom, dayShape, daysBetween, endOf, formatClock, isDay, monthNames, plus, startOf, today as now, weekdayNames, weekdayOf, type Day } from '../dates'
import { fold } from '../listbox'

export interface Reading {
  locale: string
  /** Whose order the digits have, where it is not that of the language: `de` in an English application. */
  region?: string | undefined
  /** The day "tomorrow" counts from; today when it is left out. */
  today?: Day | undefined
  /** Without a year the nearest day between these is meant. */
  min?: Day | undefined
  max?: Day | undefined
  /** The end of a span whose beginning is known: without a year the first day from here on, and "+14" counts from it. */
  after?: Day | undefined
  /** Its beginning, while the end is known: the last day until here. */
  before?: Day | undefined
}

type Unit = 'days' | 'weeks' | 'months' | 'years'
interface Words {
  /** Days from today. */
  days: Record<string, number>
  /** 1 forward, -1 back: "next fri", "last week". */
  turn: Record<string, 1 | -1>
  /** Before a weekday, and says nothing: "on fri". */
  on: string[]
  ahead: string[]
  ago: string[]
  units: Record<string, Unit>
  first: string[]
  last: string[]
}

// Folded as the typed text is: lower case, no accents.
const words: Record<'en' | 'de', Words> = {
  en: {
    days: { today: 0, tod: 0, t: 0, now: 0, yesterday: -1, yes: -1, y: -1, tomorrow: 1, tom: 1 },
    turn: { next: 1, last: -1, previous: -1, prev: -1 },
    on: ['on', 'this'],
    ahead: ['in'],
    ago: ['ago'],
    units: { d: 'days', day: 'days', days: 'days', w: 'weeks', wk: 'weeks', week: 'weeks', weeks: 'weeks', m: 'months', month: 'months', months: 'months', y: 'years', year: 'years', years: 'years' },
    first: ['bom', 'start of month', 'beginning of month', 'start of the month', 'beginning of the month'],
    last: ['eom', 'end of month', 'end of the month', 'month end'],
  },
  de: {
    days: { heute: 0, h: 0, jetzt: 0, gestern: -1, g: -1, vorgestern: -2, morgen: 1, m: 1, ubermorgen: 2, uebermorgen: 2 },
    turn: { nachste: 1, nachsten: 1, nachster: 1, nachstes: 1, naechsten: 1, naechste: 1, kommende: 1, kommenden: 1, letzte: -1, letzten: -1, letzter: -1, letztes: -1, vorige: -1, vorigen: -1 },
    on: ['am', 'diesen'],
    ahead: ['in'],
    ago: ['vor'],
    units: { t: 'days', tag: 'days', tage: 'days', tagen: 'days', w: 'weeks', woche: 'weeks', wochen: 'weeks', m: 'months', monat: 'months', monate: 'months', monaten: 'months', j: 'years', jahr: 'years', jahre: 'years', jahren: 'years' },
    first: ['monatsanfang', 'anfang des monats'],
    last: ['monatsende', 'ende des monats', 'ultimo'],
  },
}

/** English is understood everywhere, the language of the page goes first. */
function tables(locale: string): Words[] {
  return locale.startsWith('de') ? [words.de, words.en] : [words.en]
}

const count = (text: string | undefined): number | undefined => (text !== undefined && /^\d{1,4}$/.test(text) ? Number(text) : undefined)

/** The place of a name that begins with what was typed, at least three letters: "dec", "dez", "thurs". */
function named(text: string, names: readonly string[]): number | undefined {
  const typed = text.replace(/\.$/, '')
  const index = names.findIndex((name) => fold(name).replace(/\.$/, '') === typed || (typed.length >= 3 && fold(name).startsWith(typed)))
  return index < 0 ? undefined : index + 1
}

/** ٢٨ is 28: the figures of every alphabet stand in tens. Without the invisible marks some languages write between them. */
const latin = (text: string): string => text.replace(/[\u200e\u200f\u061c]/g, '').replace(/\p{Nd}/gu, (figure) => {
  let zero = figure.codePointAt(0)!
  while (/\p{Nd}/u.test(String.fromCodePoint(zero - 1))) zero--
  return String((figure.codePointAt(0)! - zero) % 10)
})

export function parseDay(text: string, { locale, region = locale, today = now(), ...limits }: Reading): Day | undefined {
  // "28.12.2026 г.": the word for the year that Bulgarian and Macedonian write behind it.
  const typed = fold(latin(text)).replace(/(\d\.?)(?=\p{L}{3})/gu, '$1 ').replace(/[,\s]+/g, ' ').trim().replace(/(\d{4}) ?г\.?$/, '$1')
  if (typed === '') return undefined
  if (isDay(typed)) return typed
  const day = said(typed, locale, today, limits) ?? written(typed, locale, region, today, limits)
  // "+9999y" ends where four figures do.
  return day && isDay(day) ? day : undefined
}

/** In words, or as a distance from today. */
function said(typed: string, locale: string, today: Day, { after = today, before = today }: Pick<Reading, 'after' | 'before'>): Day | undefined {
  const parts = typed.split(' ')
  for (const table of tables(locale)) {
    if (Object.hasOwn(table.days, typed)) return plus(today, { days: table.days[typed]! })
    if (table.first.includes(typed)) return startOf(today, 'month')
    if (table.last.includes(typed)) return endOf(today, 'month')

    // +14, -2w, + 3 months: from the other end of a span, where there is one
    const [, sign, amount, letter] = /^([+-]) ?(\d{1,4}) ?([a-z]*)$/.exec(typed) ?? []
    const unit = letter === '' ? 'days' : table.units[letter ?? '']
    if (sign && unit) return plus(sign === '+' ? after : before, { [unit]: Number(`${sign}${amount}`) })

    // in 3 days, 3 days ago, vor 3 Tagen
    if (parts.length === 3) {
      const [head, middle, tail] = parts as [string, string, string]
      const ago = table.ago.includes(head) || table.ago.includes(tail)
      if (ago || table.ahead.includes(head)) {
        const [number, name] = table.ago.includes(tail) ? [count(head), middle] : [count(middle), tail]
        const by = table.units[name]
        if (number !== undefined && by) return plus(today, { [by]: ago ? -number : number })
      }
    }

    // fri, next fri, last friday, next week
    const name = parts.at(-1)!
    const plain = parts.length === 1 || (parts.length === 2 && table.on.includes(parts[0]!))
    const turn = plain ? 1 : parts.length === 2 ? table.turn[parts[0]!] : undefined
    if (turn === undefined) continue
    const weekday = named(name, weekdayNames(locale, 'short')) ?? named(name, weekdayNames(locale)) ?? named(name, weekdayNames('en'))
    // The next one that comes, never today: "fri" on a Friday is in a week.
    if (weekday) return plus(today, { days: turn * (((turn * (weekday - weekdayOf(today)) + 6) % 7 + 7) % 7 + 1) })
    if (!plain && table.units[name]) return plus(today, { [table.units[name]]: turn })
  }
  return undefined
}

/** In digits, or with the name of a month. */
function written(typed: string, locale: string, region: string, today: Day, { min, max, after, before }: Omit<Reading, 'locale' | 'region' | 'today'>): Day | undefined {
  const within = (day: Day): boolean => (min === undefined || day >= min) && (max === undefined || day <= max)
  /** Where a text that leaves something out counts from: the other end of a span, or the limit that is nearest to it. */
  const beside = after ?? before ?? today
  const around = min && beside < min ? min : max && beside > max ? max : beside
  /** Of the days it may be, the nearest: one between `min` and `max` first, and on the right side of the other end of a span. */
  const nearest = (days: Day[]): Day | undefined => {
    const fitting = days.filter(within)
    const known = fitting.length > 0 ? fitting : days
    const beyond = known.filter((day) => (after !== undefined ? day >= after : before !== undefined && day <= before))
    const [from, those] = beyond.length > 0 ? [beside, beyond] : [today, known]
    const far = (each: Day): number => Math.abs(daysBetween(from, each))
    return those.sort((a, b) => far(a) - far(b))[0]
  }
  const settle = (year: string | undefined, month: number, day: number): Day | undefined => {
    const among = (years: number[]): Day[] => years.flatMap((each) => dayFrom(each, month, day) ?? [])
    const here = Number(around.slice(0, 4))
    // Four years around, for the 29th of February.
    if (year === undefined) return nearest(among(Array.from({ length: 9 }, (_, index) => here - 4 + index)))
    if (year.length === 4) return dayFrom(Number(year), month, day)
    return year.length === 2 ? inCentury(among([-100, 0, 100].map((by) => Math.floor(Number(today.slice(0, 4)) / 100) * 100 + by + Number(year)))) : undefined
  }
  /** Two figures of a year: at most twenty years ahead, and what the limits allow. One that is about now is meant also where
      they forbid it, and the other end of a span has no say: a slip is said, not moved by a century. */
  const inCentury = (days: Day[]): Day | undefined => {
    const known = days.filter((each) => each <= plus(today, { years: 20 })).sort((a, b) => Math.abs(daysBetween(today, a)) - Math.abs(daysBetween(today, b)))
    return known.find((each) => Math.abs(daysBetween(today, each)) < 2 * 366) ?? known.find(within) ?? known[0]
  }
  const inOrder = (order: string, first: string, second: string, year: string | undefined): Day | undefined => {
    const swapped = order === 'mdy'
    const [day, month] = (swapped ? [second, first] : [first, second]).map(Number) as [number, number]
    // 28/12 where the month goes first can only mean one day.
    return settle(year, month, day) ?? (month > 12 ? settle(year, day, month) : undefined)
  }
  const { order } = dayShape(region)

  // 28 dec, 28. Dezember 2026, dec 28, december 28th 2026
  const parts = typed.split(' ')
  if (/\p{L}{3}/u.test(typed) && parts.length <= 3) {
    const month = parts.map((part) => named(part, monthNames(locale)) ?? named(part, monthNames(locale, 'short')) ?? named(part, monthNames('en')))
    const at = month.findIndex((each) => each !== undefined)
    const [day, year] = parts.filter((_, index) => index !== at)
    if (at < 0 || at > 1 || !/^\d{1,2}(\.|st|nd|rd|th)?$/.test(day ?? '')) return undefined
    return settle(year, month[at]!, Number.parseInt(day!, 10))
  }
  // 28, 28., 3rd: a day of this month; of the nearest one that has it where this month may not be
  if (/^\d{1,2}(\.|st|nd|rd|th)?$/.test(typed)) {
    const inMonth = (by: number): Day | undefined => {
      const [year, month] = plus(startOf(around, 'month'), { months: by }).split('-').map(Number) as [number, number]
      return dayFrom(year, month, Number.parseInt(typed, 10))
    }
    const here = inMonth(0)
    return here && !after && !before && within(here) ? here : nearest([-2, -1, 0, 1, 2].flatMap((by) => inMonth(by) ?? []))
  }
  // 2812, 281226, 28122026, 20261228
  if (/^(\d{4}|\d{6}|\d{8})$/.test(typed)) {
    const [a, b, c] = [typed.slice(0, 2), typed.slice(2, 4), typed.slice(4)]
    if (order === 'ymd' && c !== '') return c.length === 2 ? settle(a, Number(b), Number(c)) : dayFrom(Number(a + b), Number(c.slice(0, 2)), Number(c.slice(2)))
    const day = inOrder(order === 'ymd' ? 'mdy' : order, a, b, c || undefined)
    // 20011231 is not the 20th of January 1231.
    return (c.length === 4 && !(day && day >= '1800') && dayFrom(Number(a + b), Number(c.slice(0, 2)), Number(c.slice(2)))) || day
  }
  // 28.12., 28/12/26, 2026/12/28, 1-3
  const [, first, separator, second, year] = /^(\d{1,4}) ?([./\- ]) ?(\d{1,2})(?: ?[./\- ] ?(\d{1,4}))?\.?$/.exec(typed) ?? []
  if (!first || !second) return undefined
  if (first.length > 2) return first.length === 4 && year ? dayFrom(Number(first), Number(second), Number(year)) : undefined
  // Points stand between a day and a month in this order wherever they are used.
  return inOrder(separator === '.' ? 'dmy' : order === 'ymd' ? 'mdy' : order, first, second, year)
}

/** Whether the clock of a language has two halves, and a time a word for its own. */
export const twelveHours = (locale: string): boolean => !latin(formatClock('21:15', locale)).includes('21')

/** What people type for a time: "9", "930", "9:30", "9.30", "9 pm", "21 Uhr". The answer is 'HH:mm'. With the time a span begins
    at, "5" is the one `after` it where nothing says which half of the day is meant. */
export function parseTime(text: string, locale = 'en', after?: string): string | undefined {
  // The points of "p.m." say nothing. A space between figures is a colon: "12 5 pm" is not 1:25.
  const typed = fold(latin(text)).trim().replace(/\.(?!\d)/g, '').replace(/(\d)(?:\s+|\s*uhr\s*)(?=\d)/g, '$1:').replace(/\s+/g, '').replace(/(\d)(?:uhr|h)$/, '$1')
  const [, hours, minutes = '00', half] = /^(\d{1,2})(?:[:.,h]?(\d{2}))?(a|am|p|pm)?$/.exec(typed) ?? []
  if (hours === undefined) return inWords(typed, locale)
  let hour = Number(hours)
  // 24:00 is the midnight of who writes it, 24:45 only where a clock says so itself.
  const latest = minutes === '00' || latin(formatClock('00:00', locale)).startsWith('24') ? 24 : 23
  if (Number(minutes) > 59 || hour > latest || (half && (hour < 1 || hour > 12))) return undefined
  if (half) hour = (hour % 12) + (half.startsWith('p') ? 12 : 0)
  const at = (each: number): string => `${String(each % 24).padStart(2, '0')}:${minutes}`
  if (after && !half && !hours.startsWith('0') && hour < 12 && at(hour) <= after && at(hour + 12) > after && twelveHours(locale)) hour += 12
  return at(hour)
}

/** "오후 9:30", "9:30 م": with the word the language of the page has for that half of the day, or that part of it.
    "21:30 ч.": with the one it puts behind every time. */
function inWords(typed: string, locale: string): string | undefined {
  const round = twelveHours(locale) ? 12 : 24
  for (let hour = 0; hour < 24; hour++) {
    const two = String(hour).padStart(2, '0')
    const word = fold(latin(formatClock(`${two}:00`, locale))).replace(/[\s\d:.]/g, '')
    const [, hours, minutes = '00'] = word && typed.includes(word) ? /^(\d{1,2})(?:[:.]?([0-5]\d))?$/.exec(typed.replace(word, '')) ?? [] : []
    if (hours && Number(hours) <= round && Number(hours) % round === hour % round) return `${two}:${minutes}`
  }
  return undefined
}
