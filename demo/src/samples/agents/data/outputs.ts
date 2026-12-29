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
/** The 164 of the parts alone: what each part is asked, and of what. */
export const unitTests: string[] = [
  ...pairs(['fare of an adult', 'fare of a child', 'fare of a car', 'fare of a van', 'fare of a bicycle', 'fare of a dog', 'fare of a group of 20'], ['one way', 'both ways', 'on a holiday']),
  ...pairs(['timetable of a weekday', 'timetable of a Sunday', 'timetable of a holiday'], ['lists every sailing once', 'is in the order of departure', 'leaves out what is cancelled', 'keeps a sailing after midnight on its day', 'names the quay', 'names the ship', 'says when it is full']),
  ...pairs(['calendar of a leap year', 'calendar of a common year', 'calendar of a month that begins on a Sunday', 'calendar of October', 'calendar of March'], ['has every day once', 'begins the week on Monday', 'marks today']),
  ...pairs(['voucher that is new', 'voucher that was used in part', 'voucher that was used up', 'voucher that is too old', 'voucher of another line'], ['shows what is left', 'says how long it is valid', 'is found with and without its hyphens', 'is taken or refused with a reason']),
  ...pairs(['receipt of a card payment', 'receipt of a voucher', 'receipt of a refund'], ['adds up', 'names the tax', 'names the booking', 'names the day of payment', 'is written in English', 'is written in German', 'is written in Norwegian']),
  ...pairs(['address in Norway', 'address in Germany', 'address in Denmark', 'address without a street'], ['is written as the post wants it', 'has a postcode of the right length', 'keeps its accents', 'is read back as it was written']),
  ...pairs(['deck plan with cars only', 'deck plan with a van', 'deck plan with a trailer', 'deck plan of a full sailing'], ['has room for every length', 'keeps vans off the ramp', 'keeps dangerous goods on the open deck', 'counts what is left', 'is the same after a reload']),
  ...pairs(['tax of a fare', 'tax of a meal', 'tax of a cabin', 'tax of a voucher', 'tax of a refund'], ['has the rate of the country', 'is rounded to a cent', 'is the same as on the receipt', 'is nothing outside of the country']),
  ...pairs(['booking number'], ['has five digits', 'is given once', 'is found after a year', 'is refused with a letter in it']),
  ...pairs(['guest of an old booking'], ['is found by e-mail', 'is found by phone', 'is shown once', 'is forgotten after three years', 'can ask what is kept', 'can change the address']),
]
/** What Site mechanic wrote for the days with 23 and 25 hours (data/files.ts, calendar.test.ts). */
export const calendarTests: string[] = ['the clocks go back', 'the clocks go forward', 'a leap year', 'a common year', 'a short month', 'the turn of the year'].map((month) => `every day once: ${month}`)
/** The 54 around the voucher that Site mechanic ran 38 times on 12 Nov. */
export const voucherTests: string[] = [
  ...pairs(['pays with'], ['a voucher', 'a gift card', 'a voucher and a card', 'two vouchers', 'a voucher worth more than the fare', 'a voucher for a car']),
  ...pairs(['a voucher', 'a gift card', 'a voucher worth more than the fare', 'a voucher for a car'], ['is found by its number', 'shows what is left on it', 'shows until when it is valid', 'is on the receipt', 'comes back with a refund', 'counts for the return trip too']),
  ...pairs(['a voucher that is too old', 'a voucher that was used up', 'a voucher of another line', 'a voucher with a wrong number', 'a gift card that was blocked', 'the same voucher twice'], ['is refused with a reason', 'leaves the booking open', 'is not charged']),
  ...pairs(['the field "Voucher"'], ['takes the number with and without hyphens', 'takes a number that is pasted', 'can be reached by keyboard', 'says what is wrong in its own line', 'is empty after a reload', 'is there on the phone']),
]

export interface OutputLine { text: string; result?: 'passed' | 'failed' }
export const passed = (tests: readonly string[], count = tests.length): OutputLine[] => tests.slice(0, count).map((text) => ({ text, result: 'passed' }))
/** Up to the one that failed, and under it why, and where it stands. */
export const failing = (tests: readonly string[], at: number, why: readonly string[] = []): OutputLine[] => [...tests.slice(0, at).map((text, index): OutputLine => ({ text, result: index === at - 1 ? 'failed' : 'passed' })), ...why.map((text) => ({ text: `    ${text}` }))]

const names: Record<keyof Party, [string, string]> = { adults: ['adult', 'adults'], children: ['child', 'children'], cars: ['car', 'cars'], vans: ['van', 'vans'], bicycles: ['bicycle', 'bicycles'], dogs: ['dog', 'dogs'] }
export const partyOf = ({ party }: RefundLine): string => (Object.keys(names) as (keyof Party)[]).flatMap((key) => (party[key] ? [`${party[key]} ${names[key][party[key] === 1 ? 0 : 1]}`] : [])).join(', ')
