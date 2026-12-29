// What a tool gave back in full, where one sentence is not all of it: the names of the tests, the bookings.
import type { Party, RefundLine } from '../model'

const pairs = (left: readonly string[], right: readonly string[]): string[] => left.flatMap((first) => right.map((second) => `${first} ${second}`))

/** The 218 checkout tests of the booking site. The 187th is the one that fails with the new payment library. */
export const checkoutTests: string[] = [
  ...pairs(pairs(['pays', 'pays after a reload', 'pays after a refused card', 'pays from the phone', 'pays in two parts'], ['with a card', 'with a voucher', 'with a voucher and a card', 'by invoice', 'by transfer', 'with a saved card']), ['as a guest', 'signed in', 'for a group']),
  ...pairs(['one adult', 'a family', 'a car and its driver', 'a van', 'a bicycle', 'a dog', 'a group of 20'], ['has the fare of the timetable', 'has the fare both ways', 'gets a receipt', 'gets a confirmation', 'keeps its place while paying', 'gives its place back after 15 minutes']),
  ...pairs(['an expired card', 'a card without cover', 'a wrong security code', 'a blocked card', 'a used voucher', 'a voucher of another line', 'a second press on Pay'], ['is refused with a reason', 'leaves the booking open', 'is not charged', 'can be tried again']),
  ...pairs(['refund of a whole order', 'refund of one guest of four', 'refund of a car', 'refund of a return trip', 'refund of a van', 'refund of a dog', 'refund of a bicycle', 'refund of an order by invoice', 'refund of an order by transfer', 'refund of an order changed twice', 'refund of an order of last year', 'refund of a cancelled sailing', 'refund of a missed sailing'], ['pays back the fare', 'is paid once']),
  'refund of a partly paid order',
  ...pairs(['the receipt in English', 'the receipt in German', 'the receipt in Norwegian', 'the list of the day', 'the list of the month'], ['adds up', 'names the sailing', 'names the tax', 'names the booking', 'counts a refund', 'fits on one page']),
  'the day closes without an open payment',
]
/** 164 of the parts alone, which take six minutes. */
export const unitTests: string[] = pairs(['fare', 'timetable', 'calendar', 'voucher', 'receipt', 'address', 'deck plan', 'tax'], [
  'takes an empty input', 'takes the smallest input', 'takes the largest input', 'refuses a negative number', 'refuses a date in the past', 'rounds to whole cents', 'keeps the order', 'sorts by time', 'finds by number',
  'finds by name', 'compares two of a kind', 'copies without a trace', 'writes a date', 'writes an amount', 'reads what it wrote', 'reads an old version', 'survives midnight', 'survives the clocks going back', 'survives a leap year', 'says what is wrong', 'has no two of one number',
]).slice(0, 164)
/** What Site mechanic wrote for the days with 23 and 25 hours (data/files.ts, calendar.test.ts). */
export const calendarTests: string[] = ['the clocks go back', 'the clocks go forward', 'a leap year', 'a common year', 'a short month', 'the turn of the year'].map((month) => `every day once: ${month}`)
/** The 54 around the voucher that Site mechanic ran 38 times on 12 Nov. */
export const voucherTests: string[] = pairs(['pays with', 'counts the rest of', 'shows', 'refuses an old', 'refuses a second use of', 'takes back', 'prints', 'gives a receipt for', 'finds by number'], ['a voucher', 'a gift card', 'a voucher and a card', 'two vouchers', 'a voucher worth more', 'a voucher for a car'])

export interface OutputLine { text: string; result?: 'passed' | 'failed' }
export const passed = (tests: readonly string[], count = tests.length): OutputLine[] => tests.slice(0, count).map((text) => ({ text, result: 'passed' }))
/** Up to the one that failed, and under it why, and where it stands. */
export const failing = (tests: readonly string[], at: number, why: readonly string[] = []): OutputLine[] => [...tests.slice(0, at).map((text, index): OutputLine => ({ text, result: index === at - 1 ? 'failed' : 'passed' })), ...why.map((text) => ({ text: `    ${text}` }))]

const names: Record<keyof Party, [string, string]> = { adults: ['adult', 'adults'], children: ['child', 'children'], cars: ['car', 'cars'], vans: ['van', 'vans'], bicycles: ['bicycle', 'bicycles'], dogs: ['dog', 'dogs'] }
export const partyOf = ({ party }: RefundLine): string => (Object.keys(names) as (keyof Party)[]).flatMap((key) => (party[key] ? [`${party[key]} ${names[key][party[key] === 1 ? 0 : 1]}`] : [])).join(', ')
