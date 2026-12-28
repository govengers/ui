// What the runs on screen have done so far, step by step. The tokens of a step follow from its cost, so
// the steps of a run add up to what the run costs.
import type { Cents, Id, Model, Step } from '../model'
import { nov } from '../rules/time'
import { nothing, spend } from '../rules/tokens'

interface Given {
  at: number
  doing: string
  done?: string
  seconds?: number | null
  cents?: Cents
  asked?: string
  back?: string
  kind?: Step['kind']
  state?: Step['state']
  model?: Model
  by?: Id
  parent?: Id
  tokens?: Pick<Step, 'model' | 'read' | 'cached' | 'written'>
}
/** Steps in their order; `R-2419.3` is the third of its run. */
export function stepsFor(run: Id, model: Model, given: readonly Given[], from = 1): Step[] {
  return given.map(({ at, doing, done = doing, seconds = 1, cents = 0, asked = '', back = '', kind = 'action', state = seconds === null ? 'running' : 'done', by = null, parent = null, tokens, model: own = model }, index) => ({
    id: `${run}.${from + index}`, run, parent, kind, doing, done, state, at, seconds, asked, back, by, ...(tokens ?? (cents === 0 ? nothing : spend(cents, own))),
  }))
}

const at = (time: string): number => nov(19, time)
const yesterday = (time: string): number => nov(18, time)

export const steps: Step[] = [
  ...stepsFor('R-2410', 'Large', [
    { at: yesterday('09:30'), seconds: 41, cents: 38, doing: 'Reading 27 invoices', done: 'Read 27 invoices', back: '27 invoices of 17.11., €61,208.35 in all.' },
    { at: yesterday('09:31'), seconds: 1980, cents: 214, doing: 'Comparing them with orders and deliveries', done: 'Compared them with orders and deliveries', asked: 'orders 3288 to 3314, deliveries since 02.11.', back: '25 agree within €5.00. 88417 of Nordkai is €483.00 over its order. Brandt Lift Service names a new account.' },
    { at: yesterday('10:04'), seconds: 24, doing: 'Releasing 25 invoices', done: 'Released 25 invoices', back: '25 released for the payments of 20.11., 15:00.' },
    { at: yesterday('10:14'), seconds: 18, cents: 41, kind: 'question', doing: 'Asking about Nordkai', done: 'Asked about Nordkai, €483.00 over the order' },
    { at: yesterday('10:21'), seconds: 15, cents: 25, kind: 'question', doing: 'Asking about the new account', done: 'Asked about the new account of Brandt Lift Service' },
  ]),
  ...stepsFor('R-2411', 'Large', [
    { at: yesterday('11:00'), seconds: 130, cents: 28, doing: 'Reading the last three Christmas timetables', done: 'Read the last three Christmas timetables', back: '2023, 2024 and 2025, 126 sailings.' },
    { at: yesterday('11:03'), seconds: 2760, cents: 81, doing: 'Drafting 42 sailings', done: 'Drafted 41 of 42 sailings', back: '24.12. to 06.01., four ships, crews checked against the rest times.' },
    { at: yesterday('11:52'), seconds: 12, cents: 17, kind: 'question', doing: 'Asking about the 22:40', done: 'Asked whether the 22:40 from Skerrin runs on Christmas Eve' },
  ]),
  ...stepsFor('R-2413', 'Large', [
    { at: yesterday('16:20'), seconds: 96, cents: 61, doing: 'Reading the report', done: 'Read the report of Oskar Lind', back: '"In October 2027 the 31st is there twice, a guest booked the wrong day."' },
    { at: yesterday('16:22'), seconds: 1040, cents: 198, doing: 'Looking for the cause', done: 'Found the cause in calendar.ts', back: 'The loop adds 24 hours. 31.10.2027 has 25.' },
    { at: yesterday('16:40'), seconds: 1420, cents: 147, doing: 'Changing 3 files', done: 'Changed 3 files', back: 'calendar.ts, calendar.test.ts, DatePicker.vue' },
    { at: yesterday('17:04'), seconds: 1560, doing: 'Running all tests', done: 'Ran all tests', back: '224 of 224 passed.' },
    { at: yesterday('17:31'), seconds: 14, cents: 81, kind: 'question', doing: 'Asking for a review', done: 'Asked for a review' },
  ]),
  ...stepsFor('R-2417', 'Small', [
    { at: at('08:40'), seconds: 9, cents: 3, doing: 'Reading the list for the 13:20', done: 'Read the list for the 13:20', back: '12 trailers and vans.' },
    { at: at('08:40:09'), seconds: 214, cents: 24, doing: 'Checking 12 declarations', done: 'Checked 11 of 12 declarations', back: '11 complete. TN 4471: the page ends after "Gross weight 11,420 kg".' },
    { at: at('08:43:43'), seconds: 128, cents: 14, state: 'failed', kind: 'error', doing: 'Reading the scan of TN 4471 again', done: 'Could not read the scan of TN 4471, three tries', back: 'The lower third is missing in the file itself: 1240 by 1108 pixels instead of 1754.' },
    { at: at('08:45:51'), seconds: 9, cents: 3, kind: 'question', doing: 'Asking for help', done: 'Stopped and asked for a person' },
  ]),
  ...stepsFor('R-2418', 'Large', [
    { at: at('09:00:00'), seconds: 8.4, doing: 'Planning the work', done: 'Planned the work', tokens: { model: 'Large', read: 6240, cached: 0, written: 410 } },
    { at: at('09:00:08'), seconds: 1.2, doing: 'Finding the cancelled sailing', done: 'Found the cancelled sailing', asked: 'sailings of 18.11., state cancelled', back: '15:10 Ormsund to Tarnholm, cancelled 14:38, wind 19 m/s.' },
    { at: at('09:00:09'), seconds: 2.5, doing: 'Listing its bookings', done: 'Listed its bookings', asked: 'bookings of the 15:10', back: '14 bookings, 41 guests, 5 cars, 1 van.' },
    { at: at('09:00:12'), seconds: 6.9, doing: 'Deciding what to read', done: 'Decided what to read', tokens: { model: 'Large', read: 3180, cached: 6200, written: 260 } },
    { at: at('09:00:19'), seconds: 42.5, doing: 'Reading 14 payments', done: 'Read 14 payments', asked: 'payments of 14 bookings', back: '14 payments, €763.90. 11 by card, 2 by transfer, 1 by invoice.' },
    { at: at('09:00:19'), seconds: 99.2, doing: 'Looking for later bookings of 14 guests', done: 'Looked for later bookings of 14 guests', asked: 'bookings after 18.11. 15:10, same guest', back: '1 found: 58213, Erik Sand, 19.11. 07:05, checked in 06:51.' },
    { at: at('09:01:58'), seconds: 42.8, doing: 'Comparing payments with bookings', done: 'Compared payments with bookings', tokens: { model: 'Large', read: 11460, cached: 9400, written: 1980 } },
    { at: at('09:02:41'), seconds: 1.3, doing: 'Reading the terms, section 7.3', done: 'Read the terms, section 7.3', asked: 'terms of carriage, 7.3', back: '"Guests who take a later sailing within 48 hours get back only a difference in fare."' },
    { at: at('09:02:42'), seconds: 52.3, doing: 'Working out each amount', done: 'Worked out each amount', tokens: { model: 'Large', read: 4120, cached: 20800, written: 2640 } },
    { at: at('09:03:34'), seconds: 0.3, doing: 'Adding up the refunds', done: 'Added up the refunds', asked: '14 amounts', back: '€763.90, without 58213 €702.60.' },
    { at: at('09:03:34'), seconds: 14.8, doing: 'Checking the list once more', done: 'Checked the list once more', back: 'One to look at: 58213.', tokens: { model: 'Small', read: 8300, cached: 0, written: 720 } },
    { at: at('09:03:49'), seconds: 22.3, kind: 'question', doing: 'Writing the request', done: 'Asked to pay 14 refunds', tokens: { model: 'Large', read: 2950, cached: 24900, written: 890 } },
  ]),
  ...stepsFor('R-2419', 'Large', [
    { at: at('09:18'), seconds: 170, cents: 34, doing: 'Reading what changed between 7.9 and 8.3', done: 'Read what changed between 7.9 and 8.3', asked: 'release notes of paylib, 7.9.2 to 8.3.0', back: 'Three calls were renamed, one was removed.' },
    { at: at('09:21'), seconds: 260, cents: 28, doing: 'Looking for the files that use it', done: 'Found 11 files that use it', asked: 'from \'paylib\' in site/', back: 'checkout/pay.ts, checkout/refund.ts, 9 tests' },
    { at: at('09:26'), seconds: 290, cents: 86, doing: 'Changing 3 files', done: 'Changed 3 files', back: 'checkout/pay.ts, checkout/refund.ts, package.json' },
    { at: at('09:31'), seconds: 380, cents: 12, doing: 'Running the unit tests', done: 'Ran the unit tests', asked: 'bun test unit', back: '164 of 164 passed.' },
    { at: at('09:38'), seconds: null, cents: 33, doing: 'Running the checkout tests', done: 'Ran the checkout tests', asked: 'bun test checkout', back: 'pays with a voucher and a card: passed' },
  ]),
  ...stepsFor('R-2420', 'Large', [
    { at: at('09:30'), seconds: 44, cents: 42, doing: 'Reading 31 invoices', done: 'Read 31 invoices', back: '31 invoices of 18.11., €38,417.92 in all.' },
    { at: at('09:31'), seconds: null, cents: 199, doing: 'Comparing them with orders and deliveries', done: 'Compared them with orders and deliveries', asked: 'orders 3301 to 3322, deliveries since 09.11.' },
  ]),
  ...stepsFor('R-2421', 'Small', [
    { at: at('09:33'), seconds: 21, cents: 5, doing: 'Reading the alert', done: 'Read the alert', back: 'Answers take 2.9 s on average since 09:31, usual is 0.4 s.' },
    { at: at('09:33:21'), seconds: 176, cents: 14, doing: 'Looking at the last change', done: 'Ruled out the last change', back: 'Version 4.18 is live since Tuesday, 02:41, without a change in speed.' },
    { at: at('09:36:17'), seconds: null, cents: 19, doing: 'Comparing the three servers', done: 'Compared the three servers' },
  ]),
  ...stepsFor('R-2422', 'Large', [
    { at: at('09:38'), seconds: 12, cents: 6, doing: 'Planning the work', done: 'Planned the work', back: '17:40 from Skerrin, cancelled 14:38, 19 bookings.' },
    { at: at('09:38:12'), seconds: null, cents: 3, state: 'running', doing: 'Waiting for the booking system', done: 'Waited for the booking system', asked: 'bookings of the 17:40', back: 'Busy, 503. Next try at 09:46.' },
  ]),
  ...stepsFor('R-2423', 'Small', [
    { at: at('09:41'), seconds: 6, cents: 1, doing: 'Reading the question', done: 'Read the question of Hanne Birk', back: '"How many lithium batteries may stand on the car deck?"' },
    { at: at('09:41:06'), seconds: null, cents: 1, doing: 'Reading chapter 7 of the operations manual', done: 'Read chapter 7 of the operations manual' },
  ]),
]
