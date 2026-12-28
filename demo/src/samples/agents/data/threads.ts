// The conversations of the last two days and what was written in them.
import type { Cite, Doc, Message, Thread } from '../model'
import { fuelTable, riskTable } from '../rules/documents'
import { nov } from '../rules/time'
import { atRisk, fuel, litres, riskSum, saturday, windLimit } from './saturday'

const thread = (given: Pick<Thread, 'id' | 'title' | 'agent' | 'people' | 'at'> & Partial<Thread>): Thread => ({ seen: given.at, chosen: {}, run: null, ...given })
export const threads: Thread[] = [
  thread({ id: 'T-1', title: 'Storm on Saturday', agent: 'timetable', people: ['maren'], at: nov(19, '09:12'), seen: nov(19, '09:13') }),
  thread({ id: 'T-2', title: 'Lithium batteries on the car deck', agent: 'handbook', people: ['hanne'], at: nov(19, '09:41') }),
  // Priya's last words have not been read yet.
  thread({ id: 'T-3', title: 'Fuel price since August', agent: 'invoices', people: ['priya', 'maren'], at: nov(18, '15:26'), seen: nov(18, '15:22') }),
]

export const message = (given: Pick<Message, 'id' | 'thread' | 'after' | 'from' | 'at' | 'text'> & Partial<Message>): Message => ({
  about: [], steps: [], step: given.steps?.length ?? 0, cites: [], gap: null, opens: null, version: null, writes: null, request: null, run: null,
  state: 'done', words: given.text.split(' ').length, ended: given.at, breaks: null, next: [], liked: null, why: null, ...given,
})

/** What the sentences about Saturday stand on. */
export const stormCites: Cite[] = [
  { n: 1, source: 'forecast', quote: '| 10:00 | 17 m/s | 23 m/s | NW |\n| 13:00 | 19 m/s | 26 m/s | NW |\n| 16:00 | 18 m/s | 24 m/s | NW |' },
  { n: 2, source: 'manual', quote: 'Ships do not berth at Tarnholm quay from 17 m/s mean wind between west and north.' },
  { n: 3, source: 'bookings', quote: '| 10:10 | 41 | 96 | 29 |\n| 13:20 | 38 | 88 | 26 |\n| 16:30 | 47 | 117 | 33 |' },
]
const rise = fuel.at(-1)!.price - fuel[0]!.price

/** What the Handbook tells Hanne, in the first five seconds. */
export const batteries = {
  steps: ['Read chapter 7 of the operations manual'],
  text: 'Vehicles with a lithium battery stand on the open part of the car deck, at most six side by side [1]. Loose batteries need a declaration, up to 30 kg per vehicle [2].',
  cites: [
    { n: 1, source: 'manual', quote: 'Vehicles with a lithium battery stand on the open part of the car deck, at most six side by side, with one empty lane to the next group.' },
    { n: 2, source: 'manual', quote: 'Up to 30 kg per vehicle are allowed with a declaration.' },
  ],
  gap: 'How many vehicles in all, the manuals do not say. The master of the ship decides that.',
}

export const messages: Message[] = [
  message({ id: 'M-1', thread: 'T-3', after: null, from: 'priya', at: nov(18, '15:21'), text: 'How did the price of our fuel move since August?' }),
  message({
    id: 'M-2', thread: 'T-3', after: 'M-1', from: 'invoices', at: nov(18, '15:21:04'), ended: nov(18, '15:21:19'), opens: 'D-2', version: 1, steps: ['Read 9 invoices of Nordkai Marine Fuel', 'Wrote the table'],
    text: `It went up every month, from €${fuel[0]!.price} in August to €${fuel.at(-1)!.price} per litre in November. That is ${((rise / fuel[0]!.price) * 100).toFixed(1)} %. For ${litres.toLocaleString('en')} litres a month it makes €${(rise * litres).toLocaleString('en', { minimumFractionDigits: 2 })} more. The invoice of November is higher than its order and waits on the Desk.`,
  }),
  message({ id: 'M-3', thread: 'T-3', after: 'M-2', from: 'priya', at: nov(18, '15:26'), text: 'Thank you. Maren, I am calling Nordkai about the invoice that waits on the Desk.' }),
  message({ id: 'M-4', thread: 'T-1', after: null, from: 'maren', at: nov(19, '09:10'), text: 'Which sailings are at risk on Saturday?' }),
  message({
    id: 'M-5', thread: 'T-1', after: 'M-4', from: 'timetable', at: nov(19, '09:10:02'), ended: nov(19, '09:10:20'), opens: 'D-1', version: 1, steps: ['Read the wind forecast', 'Read the operations manual, 4.2', 'Counted the bookings', 'Wrote the table'],
    text: `Three. Wind from the north-west reaches ${atRisk[0]!.wind} m/s at 10:00 and ${Math.max(...atRisk.map(({ wind }) => wind))} m/s at 13:00 [1]. Ships do not berth at Tarnholm from ${windLimit} m/s between west and north [2]. That is the ${atRisk.map(({ sailing }) => sailing).join(', ').replace(/, ([^,]*)$/, ' and $1')}: ${riskSum('bookings')} bookings with ${riskSum('guests')} guests [3].`,
    cites: stormCites,
  }),
  message({ id: 'M-6', thread: 'T-1', after: 'M-5', from: 'maren', at: nov(19, '09:12'), text: 'Add the cars, please.' }),
  message({
    id: 'M-7', thread: 'T-1', after: 'M-6', from: 'timetable', at: nov(19, '09:12:01'), ended: nov(19, '09:12:09'), opens: 'D-1', version: 2, steps: ['Counted the cars', 'Wrote version 2 of the table'],
    text: `Version 2 has the cars: ${riskSum('cars')} on the ${atRisk.length} sailings at risk.`, next: ['Write to the guests', 'Do they fit on the 07:05 and the 19:40?', 'What did we do on 18 Nov?'],
  }),
  message({ id: 'M-8', thread: 'T-2', after: null, from: 'hanne', at: nov(19, '09:41'), text: 'How many lithium batteries may stand on the car deck?' }),
  message({ id: 'M-9', thread: 'T-2', after: 'M-8', from: 'handbook', at: nov(19, '09:41:18'), ended: null, run: 'R-2423', state: 'thinking', step: 0, words: 0, ...batteries }),
]

const all = saturday.map(({ sailing }) => sailing)
export const docs: Doc[] = [
  {
    id: 'D-1', thread: 'T-1', title: 'Saturday, 21 Nov: sailings at risk', kind: 'risk',
    versions: [
      { n: 1, at: nov(19, '09:10:20'), by: 'timetable', markdown: riskTable({ columns: ['bookings'], sailings: all }), what: 'The first one' },
      { n: 2, at: nov(19, '09:12:09'), by: 'timetable', markdown: riskTable({ columns: ['bookings', 'cars'], sailings: all }), what: 'With the cars' },
    ],
  },
  { id: 'D-2', thread: 'T-3', title: 'Fuel price since August', kind: 'fuel', versions: [{ n: 1, at: nov(18, '15:21:19'), by: 'invoices', markdown: fuelTable(), what: 'The first one' }] },
]
