// What stands in the documents of Norrholt, page by page. Sums are added up, not typed: the offer is the
// one the question in the thread is about, the quote is the amount Petra names in #quotes.
import type { Id } from '../types'
import { express as expressCents, standard as standardCents } from './harbour'

/** Cents, with the words on the paper before them. */
interface Line { what: string; count?: string; each?: number; amount: number }
export type Block =
  | { kind: 'heading'; text: string }
  | { kind: 'text'; text: string }
  | { kind: 'note'; text: string }
  | { kind: 'facts'; facts: readonly (readonly [name: string, value: string])[] }
  | { kind: 'table'; head: readonly string[]; rows: readonly (readonly string[])[] }
  | { kind: 'sum'; lines: readonly Line[]; total: string }
  | { kind: 'labels'; labels: readonly { number: number; title: string; text: string }[] }
export interface Paper { from: string; address: string; title: string; date: string; pages: readonly (readonly Block[])[] }

const euros = (amount: number): number => Math.round(amount * 100)
export const totalOf = (lines: readonly Line[]): number => lines.reduce((sum, { amount }) => sum + amount, 0)
const each = (what: string, count: number, unit: string, price: number): Line => ({ what, count: `${count.toLocaleString('en-GB')} ${unit}`.trim(), each: euros(price), amount: Math.round(count * euros(price)) })

const pane: Line = { what: 'Laminated safety glass 12.76 mm, anti-reflective, 1,180 x 2,040 mm, edges polished', amount: expressCents[0] }
const express: readonly Line[] = [pane, { what: 'Cut today', amount: expressCents[1] }, { what: 'Courier, Wed 20.01.2027, 14:00', amount: expressCents[2] }]
const standard: readonly Line[] = [pane, { what: 'Freight, Tue 26.01.2027', amount: standardCents[1] }]
export const quote: readonly Line[] = [
  each('Wall showcase, oak base, 2,100 x 1,900 mm', 4, 'pcs', 6480),
  each('Table showcase for maps, oak base', 2, 'pcs', 3940),
  each('Laminated glass, anti-reflective', 26.4, 'm²', 215),
  each('Light rail, dimmable, 50 lux at the object', 6, 'pcs', 485),
  each('Delivery and installation from 08.02.2027', 6, 'days', 979),
]

const norrholt = { from: 'Norrholt Exhibition Works', address: 'Slipway 9, Harbour East' }

export const papers: Readonly<Record<Id, Paper>> = {
  f8: {
    ...norrholt, title: 'Label proof, showcases 1 to 6', date: '14.01.2027',
    pages: [[
      { kind: 'note', text: 'Engraved in 3 mm brass laminate, 210 x 60 mm. Please read every word: what is cut stays cut.' },
      {
        kind: 'labels', labels: [
          { number: 1, title: 'The quay before the cranes', text: 'Glass negative, 1868' },
          { number: 2, title: 'A pilot\'s sextant', text: 'Brass and ivory, in use until 1911' },
          { number: 3, title: 'Tools of the ropewalk', text: 'Beech and iron, about 1840' },
          { number: 4, title: 'Plan of the new harbour', text: 'Ink on linen, 1891' },
          { number: 5, title: 'Diver\'s helmet', text: 'Copper, twelve bolts, 1926' },
          { number: 6, title: 'The log of the Marten', text: 'Paper in calf, 1903 to 1907' },
        ],
      },
      { kind: 'text', text: 'Lettering 7 mm, upper edge of the text 14 mm below the edge of the plate. 7 to 14 follow when the texts are translated.' },
    ]],
  },
  f9: {
    from: 'Brenholm Glass', address: 'Kiln Road 31', title: 'Offer 2027-0093', date: '19.01.2027',
    pages: [[
      { kind: 'facts', facts: [['For', 'Norrholt Exhibition Works, Petra Halloran'], ['Your job', 'HM-311, showcase 7, side pane'], ['Weight', '74 kg, two people and a lifter']] },
      { kind: 'heading', text: 'Express' },
      { kind: 'sum', lines: express, total: 'Express, net' },
      { kind: 'heading', text: 'Standard' },
      { kind: 'sum', lines: standard, total: 'Standard, net' },
      { kind: 'text', text: 'The slot on the cutting table is held for you until 10:00 today. After that the next one is on Friday.' },
      { kind: 'note', text: 'Prices in EUR, without value added tax. Payable within 14 days.' },
    ]],
  },
  f11: {
    ...norrholt, title: 'Opening of the permanent exhibition, schedule', date: '15.01.2027, revision 2',
    pages: [[
      { kind: 'text', text: 'Harbour Museum, galleries 1 and 2. Changed since revision 1: the speeches are before the tour.' },
      { kind: 'heading', text: 'Wednesday, 20 January' },
      { kind: 'table', head: ['Time', 'What', 'Who'], rows: [['until 20:00', 'All 14 showcases closed and clean', 'Seun Adeyi']] },
      { kind: 'heading', text: 'Thursday, 21 January' },
      { kind: 'table', head: ['Time', 'What', 'Who'], rows: [['09:00', 'First objects, gallery 1', 'Wiebke Ohm'], ['13:00', 'First objects, gallery 2', 'Wiebke Ohm'], ['16:30', 'Light checked with the objects', 'Amira Tolan']] },
      { kind: 'heading', text: 'Friday, 22 January' },
      { kind: 'table', head: ['Time', 'What', 'Who'], rows: [['11:00', 'Press tour', 'Museum, Ines Varga'], ['17:30', 'Doors open', 'Museum'], ['18:00', 'Speeches, gallery 1', 'Museum'], ['18:40', 'Tour, galleries 1 and 2', 'Wiebke Ohm, Ines Varga'], ['20:30', 'End', 'Museum']] },
      { kind: 'note', text: 'On site for Norrholt on Friday: Seun Adeyi, Jonas Weidt.' },
    ]],
  },
  f12: {
    ...norrholt, title: 'Quote, version 3', date: '15.01.2027',
    pages: [
      [
        { kind: 'facts', facts: [['For', 'Kelder Street Library'], ['Job', 'Reading room, six showcases'], ['Valid until', '26.02.2027']] },
        { kind: 'sum', lines: quote, total: 'Total, net' },
        { kind: 'note', text: 'Prices in EUR, without value added tax. Changed since version 2: the oak came in lower.' },
      ],
      [
        { kind: 'heading', text: 'What is in it' },
        { kind: 'text', text: 'Showcases with silent hinges and one key for all. Oak from one trunk per showcase, oiled, so that the reading room has one colour. Glass that opens without tools for the staff of the library and for nobody else.' },
        { kind: 'heading', text: 'What the library does' },
        { kind: 'text', text: 'It clears the room by Friday, 05.02.2027, and names one contact who is there from the first day. Two sockets per wall are in place before we come.' },
        { kind: 'heading', text: 'Payment' },
        { kind: 'text', text: 'Forty per cent with the order, forty when the showcases leave the workshop, twenty when the room is handed over.' },
      ],
    ],
  },
  f14: {
    from: 'Office for Lifting Gear', address: 'Test bay 4', title: 'Inspection of a vacuum lifter', date: '21.12.2026',
    pages: [[
      { kind: 'facts', facts: [['Owner', 'Norrholt Exhibition Works'], ['Device', 'Suction lifter with four cups, 2019'], ['May carry', '120 kg, upright and flat'], ['Next inspection', 'December 2027']] },
      { kind: 'table', head: ['Test', 'Asked for', 'Found'], rows: [['Vacuum held for 10 minutes', '0.60 bar', '0.63 bar'], ['Warning when it falls', 'below 0.55 bar', 'at 0.56 bar'], ['Trial load', '150 kg', 'held, no slip'], ['Cups and hoses', 'no cracks', 'cup 3 replaced'], ['Hook and frame', 'no play', 'no play']] },
      { kind: 'heading', text: 'Passed' },
      { kind: 'text', text: 'The lifter may be used until the next inspection. The sticker is on the frame, beside the gauge.' },
    ]],
  },
}
