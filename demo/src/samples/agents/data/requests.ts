// The six things that wait for Maren at 09:42, and the two that come while she works.
import type { Body, Odd, RefundLine, Request } from '../model'
import { nov } from '../rules/time'
import { sumOf } from '../rules/fares'
import { count, euros, refunds } from '../rules/words'
import { calendarFiles, paymentFiles } from './files'

const line = (id: string, guest: string, party: RefundLine['party'], doubt: Odd | null = null): RefundLine => ({ id, guest, party, doubt, choice: doubt === null ? 'pay' : 'open' })

export const refundLines: RefundLine[] = [
  line('58201', 'Karin Holt', { adults: 2, cars: 1 }),
  line('58203', 'Tor Aasen', { adults: 1 }),
  line('58206', 'Lena Brandt', { adults: 2, children: 2, cars: 1 }),
  line('58207', 'Mikkel Dahl', { adults: 1, bicycles: 1 }),
  line('58209', 'Vestholm Bakery', { adults: 1, vans: 1 }),
  line('58210', 'Ida Lorenz', { adults: 2 }),
  line('58213', 'Erik Sand', { adults: 1, cars: 1 }, { what: 'He travelled after all', why: 'Yesterday at 18:22 he moved to the 07:05 of today, and he was on board. By the terms, 7.3, he gets nothing back.' }),
  line('58214', 'Agnes Ryd', { adults: 1, dogs: 1 }),
  line('58216', 'Paul Winter', { adults: 2, cars: 1, dogs: 1 }),
  line('58219', 'Sofie Lund', { adults: 1, children: 1 }),
  line('58220', 'Jan Moberg', { adults: 1, cars: 1 }),
  line('58222', 'Nora Feld', { adults: 1 }),
  line('58225', 'Tarnholm School', { adults: 3, children: 18 }),
  line('58226', 'Hugo Berg', { adults: 1 }),
]

type Given = Pick<Request, 'id' | 'run' | 'short' | 'title' | 'lead' | 'askedAt' | 'rule' | 'did'> & { body: Body } & Partial<Request>
export const request = (given: Given): Request => ({
  due: null, tool: null, danger: false, cites: [], state: 'pending', decidedBy: null, decidedAt: null, answer: null, reason: null, ...given,
})

export const requests: Request[] = [
  request({
    id: 'A-317', run: 'R-2410', askedAt: nov(18, '10:14'), due: nov(20, '12:00'), tool: 'pay',
    short: 'Pay Nordkai Marine Fuel', title: 'Pay invoice 88417 of Nordkai Marine Fuel',
    lead: 'It is €483.00 over the order. Nordkai wants it settled by tomorrow noon, before it delivers again.',
    rule: 'It asks when an invoice is more than €5.00 off its order.',
    did: 'Compared the invoice with order 3306 and the delivery note of 16 Nov. The litres agree, the price does not.',
    body: {
      kind: 'difference', supplier: 'Nordkai Marine Fuel', invoice: '88417', order: '3306',
      fields: [{ label: 'Marine diesel', ordered: 23000, invoiced: 23000, unit: 'litres' }, { label: 'Price per litre', ordered: 0.78, invoiced: 0.801, unit: 'perLitre' }],
    },
  }),
  request({
    id: 'A-318', run: 'R-2410', askedAt: nov(18, '10:21'), due: nov(20, '15:00'), tool: 'account', danger: true,
    short: 'New bank account of Brandt Lift Service', title: 'Change the bank account of Brandt Lift Service',
    lead: 'Their next invoice, €1,284.60, goes out with the payments of tomorrow, 15:00.',
    rule: 'It never changes a bank account by itself.',
    did: 'Compared the letter with the 14 before it and looked up who was called about it: nobody yet.',
    body: {
      kind: 'account', supplier: 'Brandt Lift Service', before: 'DK76 0040 0440 1144 17', after: 'DK93 7230 0008 2209 26', invoice: 128460,
      odd: { what: 'The signature is not his', why: 'Paper and address are those of the 14 letters before it. The name under it is written by another hand.' },
      // No Danish number begins with a 0.
      onFile: { phone: '+45 08 14 62 30', name: 'Jens Brandt', since: 2019, says: 'We have not changed our bank. That letter is not from us.' },
      letter: 'Dear customer, we have changed our bank. From 17 Nov 2026 please pay all invoices to our new account DK93 7230 0008 2209 26. Kind regards, J. Brandt',
    },
  }),
  request({
    id: 'A-319', run: 'R-2411', askedAt: nov(18, '11:52'), due: nov(23, '16:00'), tool: 'publish',
    short: 'Christmas Eve: run the 22:40?', title: 'Decide about the 22:40 from Skerrin on Christmas Eve',
    lead: 'The Christmas timetable goes to the printer on Monday, 23 Nov.',
    rule: 'It asks before a sailing of the year before is dropped or moved.',
    did: 'Counted the last three years: 6, 14 and 9 passengers. Drafted the other 41 sailings from 24 Dec to 6 Jan.',
    body: {
      kind: 'question', note: 'The last bus from Tarnholm quay leaves at 23:35.',
      options: [
        { id: 'keep', label: 'Run it at 22:40', effect: 'As every year. Last year 6 passengers, the crew ends at 23:50.' },
        { id: 'earlier', label: 'Run it at 20:10', effect: 'One crew does the whole evening. Saves a change of crew, €412.00.' },
        { id: 'cancel', label: 'Leave it out', effect: 'The 18:30 is the last one. Guests of the late shift at Skerrin have to stay.' },
      ],
    },
  }),
  request({
    id: 'A-320', run: 'R-2413', askedAt: nov(18, '17:31'), tool: 'merge',
    short: 'Review: calendar shows a day twice', title: 'Review the fix for the calendar that shows 31 Oct 2027 twice',
    lead: 'Three files changed. Nothing is live before the next version, Tuesday 02:00.',
    rule: 'By itself it merges only the weekly updates.',
    did: 'Found the cause, changed the calendar, added 6 tests for days with 23 and 25 hours.',
    body: { kind: 'review', cause: 'The calendar added 24 hours. On 31 Oct 2027 the clocks go back and the day has 25.', checks: '224 of 224 tests passed', files: calendarFiles, comments: [] },
  }),
  request({
    id: 'A-321', run: 'R-2417', askedAt: nov(19, '08:46'), due: nov(19, '13:20'), tool: 'mail',
    short: 'Scan of a declaration is cut', title: 'Get a readable declaration for trailer TN 4471',
    lead: 'The other 11 for the 13:20 to Tarnholm are fine. Without this one the trailer stays on the quay.',
    rule: 'It stops when it cannot read a scan three times.',
    did: 'Read the scan three times. Weight and trailer are there, the lower third with contents and signature is missing.',
    body: {
      kind: 'scan', trailer: 'TN 4471', haulier: 'Lindqvist Haulage', fine: 11, of: 12,
      mail: {
        to: 'dispatch@lindqvist.example', subject: 'Declaration for trailer TN 4471, sailing 13:20 today',
        text: 'Good morning,\n\nthe scan of the declaration for trailer TN 4471 is cut off below the weight. Please send us the whole page before 12:30, so that the trailer can board the 13:20 to Tarnholm.\n\nMaren Toft\nOrmsund Ferries',
      },
    },
  }),
  request({
    id: 'A-322', run: 'R-2418', askedAt: nov(19, '09:04'), due: nov(19, '10:00'), tool: 'pay',
    short: 'Pay {n} refunds', title: 'Pay {n} refunds for the cancelled 15:10 to Tarnholm',
    lead: 'Guests were told they hear from us by 10:00.',
    rule: 'It asks before every refund.',
    did: 'Read 14 payments, looked for later bookings of all 14 guests and applied the terms, 7.3.',
    cites: [
      { n: 1, source: 'terms', quote: 'Guests who take a later sailing within 48 hours get back only a difference in fare.' },
      { n: 2, source: 'bookings', quote: '58213, Erik Sand: moved to 19 Nov 07:05 on 18 Nov at 18:22. Checked in 06:51.' },
    ],
    body: { kind: 'payments', sailing: '15:10 to Tarnholm', lines: refundLines, paid: 0 },
  }),
]

/** Who had booked the 17:40 from Skerrin and travelled later is not in it. */
export const skerrinLines: RefundLine[] = [
  line('58231', 'Ingrid Solheim', { adults: 2 }),
  line('58232', 'Skerrin Rowing Club', { adults: 9, vans: 1 }),
  line('58234', 'Per Nygaard', { adults: 1, cars: 1 }),
  line('58235', 'Aleksandra Wiśniewska-Kowalczyk', { adults: 2, children: 1, cars: 1 }),
  line('58237', 'Bo Li', { adults: 1 }),
  line('58238', 'Fenna de Wit', { adults: 1, bicycles: 1 }),
  line('58240', 'Haldor Kvist', { adults: 1, vans: 1 }),
  line('58241', 'Yusuf Demir', { adults: 2, children: 3, cars: 1 }),
  line('58243', 'Greta Lunde', { adults: 1, dogs: 1 }),
  line('58244', 'Marek Zielinski', { adults: 2, bicycles: 2 }),
  line('58247', 'Veddo Fish Market', { adults: 1, vans: 1 }),
  line('58249', 'Astrid Moen', { adults: 1 }),
  line('58250', 'Tomas Rehn', { adults: 2, cars: 1 }),
  line('58252', 'Elin Wahl', { adults: 1, children: 1 }),
  line('58255', 'Jonna Berglund', { adults: 1, cars: 1 }),
]
/** Refund clerk asks this once the booking system has told it about all 19 guests of the 17:40. */
export const skerrinRefunds = (id: string, at: number, bookings: number): Request => request({
  id, run: 'R-2422', askedAt: at, due: nov(19, '12:00'), tool: 'pay',
  short: 'Pay {n} refunds', title: 'Pay {n} refunds for the cancelled 17:40 from Skerrin',
  lead: 'Guests were told they hear from us by 12:00.',
  rule: 'It asks before every refund.',
  did: `Read ${bookings} payments and looked for later bookings of all ${bookings} guests. ${bookings - skerrinLines.length} of them travelled this morning. By the terms, 7.3, they get nothing back, so they are not on the list.`,
  cites: [{ n: 1, source: 'terms', quote: 'Guests who take a later sailing within 48 hours get back only a difference in fare.' }],
  body: { kind: 'payments', sailing: '17:40 from Skerrin', lines: skerrinLines, paid: 0 },
})

/** Night watch asks this 45 seconds in. */
export const restart = (id: string, at: number): Request => request({
  id, run: 'R-2421', askedAt: at, tool: 'restart',
  short: 'Restart server 2 of the booking site', title: 'Restart server 2 of the booking site',
  lead: 'It takes about 40 seconds. The other two servers carry on, guests notice nothing.',
  rule: 'It asks before it restarts anything.',
  did: 'Compared the three servers and the last change, version 4.18 of Tuesday. Only server 2 is slow.',
  body: {
    kind: 'restart', what: 'server 2', seconds: 40,
    findings: [
      { label: 'Server 1', value: '0.4 s, memory 61%' },
      { label: 'Server 2', value: '6.8 s, memory 97%', odd: true },
      { label: 'Server 3', value: '0.4 s, memory 58%' },
    ],
  },
})
/** Site mechanic asks this once all tests have passed. `tried`: a payment on the test site; `asked`: what somebody put into its plan. */
export const paymentReview = (id: string, at: number, tried: boolean, asked: readonly string[]): Request => request({
  id, run: 'R-2419', askedAt: at, tool: 'merge',
  short: 'Review: payment library 8.3', title: 'Review the update of the payment library to 8.3',
  lead: `Three files changed. ${tried ? 'A payment on the test site went through and was refunded.' : 'No payment was tried on the test site.'}`,
  rule: 'By itself it merges only the weekly updates.',
  did: ['Renamed three calls, replaced the one that is gone, and corrected the refund of a partly paid order after a test had failed.', ...asked.map((text) => `As you told it: "${text}".`)].join(' '),
  body: { kind: 'review', cause: 'Version 8.3 counts a refund against what was paid, not against the order. One test caught it.', checks: '218 of 218 tests passed', files: paymentFiles, comments: [] },
})

/** A payment did not go through. What was paid stays paid; the others wait for what becomes of this one. */
export const refusedRefund = ({ id, run, at, of, line: { id: line, guest }, paid, left: open }: { id: string; run: string; at: number; of: Pick<Request, 'id' | 'due'>; line: RefundLine; paid: readonly RefundLine[]; left: readonly RefundLine[] }): Request => {
  const left = open.length
  const others = left === 0 ? 'No other refund is left.' : left === 1 ? 'The other one is paid now.' : `The other ${left} refunds are paid now.`
  return request({
    // The guests wait for the same time as before.
    id, run, askedAt: at, due: of.due, tool: 'pay',
    short: `The bank refused refund ${line}`, title: `Decide about refund ${line}, which the bank has refused`,
    lead: `${paid.length === 0 ? 'None is paid' : `${paid.length} ${paid.length === 1 ? 'is' : 'are'} paid, ${euros(sumOf(paid))}`}. ${left === 0 ? 'It is the last one.' : `The other ${count(left, refunds)}, ${euros(sumOf(open))}, ${left === 1 ? 'waits' : 'wait'} for your answer.`}`,
    rule: 'It stops when a payment does not go through.',
    did: 'Tried it twice, 5 seconds apart. Paid nothing after it.',
    body: {
      kind: 'question', note: `The bank says: "Card replaced on 12 Nov, no payment to the old one."`, stopped: { request: of.id, line },
      options: [
        { id: 'leave', label: 'Leave it out', effect: `${others} ${guest} gets nothing.` },
        { id: 'transfer', label: 'Ask for an account', effect: `${others} ${guest} gets an e-mail and is paid as soon as the answer names one.` },
      ],
    },
  })
}
