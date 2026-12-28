// The conversations of the last two days and what was written in them.
import type { Doc, Message, Thread } from '../model'
import { nov } from '../rules/time'

/** Ormsund to Tarnholm on Saturday: the forecast beside the bookings. */
export const saturday = [
  { sailing: '07:05', wind: 11, bookings: 22, guests: 37, cars: 14 },
  { sailing: '10:10', wind: 17, bookings: 41, guests: 96, cars: 29 },
  { sailing: '13:20', wind: 19, bookings: 38, guests: 88, cars: 26 },
  { sailing: '16:30', wind: 18, bookings: 47, guests: 117, cars: 33 },
  { sailing: '19:40', wind: 14, bookings: 19, guests: 41, cars: 12 },
]
/** Operations manual, 4.2. */
export const windLimit = 17
export const atRisk = saturday.filter(({ wind }) => wind >= windLimit)
export const riskSum = (of: 'bookings' | 'guests' | 'cars'): number => atRisk.reduce((sum, sailing) => sum + sailing[of], 0)

function riskTable(cars: boolean): string {
  const row = (...cells: (string | number)[]): string => `| ${(cars ? cells : cells.slice(0, 3)).join(' | ')} |`
  return [
    row('Sailing', 'Wind', 'Bookings', 'Cars'), row('---', '---:', '---:', '---:'),
    ...saturday.map(({ sailing, wind, bookings, cars: count }) => (wind >= windLimit ? row(`**${sailing}**`, `**${wind} m/s**`, bookings, count) : row(sailing, `${wind} m/s`, '', ''))),
    row(`**${atRisk.length} at risk**`, '', `**${riskSum('bookings')}**`, `**${riskSum('cars')}**`),
  ].join('\n')
}
/** Fuel, euros per litre without tax, as invoiced by Nordkai. */
export const fuel = [{ month: 'August', price: 0.742 }, { month: 'September', price: 0.755 }, { month: 'October', price: 0.78 }, { month: 'November', price: 0.801 }]

export const threads: Thread[] = [
  { id: 'T-1', title: 'Storm on Saturday', agent: 'timetable', people: ['maren'], at: nov(19, '09:12') },
  { id: 'T-2', title: 'Lithium batteries on the car deck', agent: 'handbook', people: ['hanne'], at: nov(19, '09:41') },
  { id: 'T-3', title: 'Fuel price since August', agent: 'invoices', people: ['priya', 'maren'], at: nov(18, '15:26') },
]

export const message = (given: Pick<Message, 'id' | 'thread' | 'from' | 'at' | 'text'> & Partial<Message>): Message => ({
  steps: [], cites: [], opens: null, state: 'done', words: given.text.split(' ').length, next: [], liked: null, ...given,
})

export const messages: Message[] = [
  message({ id: 'M-1', thread: 'T-3', from: 'priya', at: nov(18, '15:21'), text: 'How did the price of our fuel move since August?' }),
  message({
    id: 'M-2', thread: 'T-3', from: 'invoices', at: nov(18, '15:21:40'), opens: 'D-2', steps: ['Read 9 invoices of Nordkai Marine Fuel'],
    text: 'It went up every month, from €0.742 in August to €0.801 per litre in November. That is 8.0 %. For 23,000 litres a month it makes €1,357.00 more. The invoice of November is higher than its order and waits on the Desk.',
  }),
  message({ id: 'M-3', thread: 'T-3', from: 'priya', at: nov(18, '15:26'), text: 'Thank you. Maren, please have a look at the one on the Desk before we pay.' }),
  message({ id: 'M-4', thread: 'T-1', from: 'maren', at: nov(19, '09:10'), text: 'Which sailings are at risk on Saturday?' }),
  message({
    id: 'M-5', thread: 'T-1', from: 'timetable', at: nov(19, '09:10:20'), opens: 'D-1', steps: ['Read the wind forecast', 'Read the operations manual, 4.2', 'Counted the bookings'],
    text: `Three. Wind from the north-west reaches 17 m/s at 10:00 and 19 m/s at 13:00 [1]. Ships do not berth at Tarnholm from 17 m/s between west and north [2]. That is the 10:10, 13:20 and 16:30: ${riskSum('bookings')} bookings with ${riskSum('guests')} guests [3].`,
    cites: [
      { n: 1, source: 'forecast', quote: 'Wind from the north-west, freshening from the morning on, strongest in the early afternoon.' },
      { n: 2, source: 'manual', quote: 'Ships do not berth at Tarnholm quay from 17 m/s mean wind between west and north.' },
      { n: 3, source: 'bookings', quote: '| 10:10 | 41 | 96 | 29 |' },
    ],
  }),
  message({ id: 'M-6', thread: 'T-1', from: 'maren', at: nov(19, '09:12'), text: 'Add the cars, please.' }),
  message({ id: 'M-7', thread: 'T-1', from: 'timetable', at: nov(19, '09:12:09'), opens: 'D-1', steps: ['Counted the cars'], text: `Done, ${riskSum('cars')} cars on the three sailings. It is version 2 of the table.`, next: ['Write to the guests', 'What did we do on 18.11.?'] }),
  message({ id: 'M-8', thread: 'T-2', from: 'hanne', at: nov(19, '09:41'), text: 'How many lithium batteries may stand on the car deck?' }),
  message({ id: 'M-9', thread: 'T-2', from: 'handbook', at: nov(19, '09:41:06'), text: '', state: 'thinking', words: 0, steps: ['Reading chapter 7 of the operations manual'] }),
]

/** What the Handbook tells Hanne, five seconds after the application has opened. */
export const batteryAnswer: Pick<Message, 'text' | 'cites' | 'steps'> = {
  steps: ['Read chapter 7 of the operations manual'],
  text: 'Vehicles with a lithium battery stand on the open part of the car deck, at most six side by side [1]. Loose batteries need a declaration, up to 30 kg per vehicle [2]. How many vehicles in all, the manual does not say. Hanne, that would be a question for the master.',
  cites: [
    { n: 1, source: 'manual', quote: 'Vehicles with a lithium battery stand on the open part of the car deck, at most six side by side, with one empty lane to the next group.' },
    { n: 2, source: 'manual', quote: 'Up to 30 kg per vehicle are allowed with a declaration.' },
  ],
}

export const docs: Doc[] = [
  {
    id: 'D-1', thread: 'T-1', title: 'Saturday, 21.11.: sailings at risk',
    versions: [{ n: 1, at: nov(19, '09:10:20'), by: 'timetable', markdown: riskTable(false) }, { n: 2, at: nov(19, '09:12:09'), by: 'timetable', markdown: riskTable(true) }],
  },
  {
    id: 'D-2', thread: 'T-3', title: 'Fuel price since August',
    versions: [{ n: 1, at: nov(18, '15:21:40'), by: 'invoices', markdown: ['| Month | € per litre |', '|---|---:|', ...fuel.map(({ month, price }) => `| ${month} | ${price.toFixed(3)} |`)].join('\n') }],
  },
]
