// What the agents say in the chat. A question is matched by its words; the first entry whose words all
// occur wins. `opens` names a document that comes with the answer.
import type { Cite, Id } from '../model'
import { atRisk, riskSum } from './threads'

export interface Answer {
  /** Every one of these has to occur; `a|b` is either. */
  words: string[]
  steps: string[]
  text: string
  cites?: Cite[]
  opens?: Id
  next?: string[]
}

export const notice = {
  title: 'Notice to guests',
  markdown: [
    '**Saturday, 21 Nov 2026: strong wind, sailings at risk**',
    `We expect wind of up to 19 m/s. The ${atRisk.map(({ sailing }) => sailing).join(', ').replace(/, ([^,]*)$/, ' and $1')} from Ormsund to Tarnholm may not take place. We decide on Friday at 16:00 and write to you again.`,
    'You can move to the 07:05 or the 19:40 now, free of charge, or get your money back.',
    '---',
    '**Samstag, 21.11.2026: starker Wind, Fahrten unsicher**',
    `Wir erwarten Wind bis 19 m/s. Die Fahrten um ${atRisk.map(({ sailing }) => sailing).join(', ').replace(/, ([^,]*)$/, ' und $1')} Uhr von Ormsund nach Tarnholm fallen möglicherweise aus. Wir entscheiden am Freitag um 16:00 Uhr und schreiben Ihnen erneut.`,
    'Sie können jetzt kostenlos auf 07:05 oder 19:40 Uhr umbuchen oder Ihr Geld zurückbekommen.',
  ].join('\n\n'),
  short: [
    '**Saturday, 21 Nov: strong wind**',
    `The ${atRisk.map(({ sailing }) => sailing).join(', ').replace(/, ([^,]*)$/, ' and $1')} to Tarnholm may be cancelled. We decide on Friday at 16:00. Move to the 07:05 or 19:40 for free, or get your money back.`,
    '---',
    '**Samstag, 21.11.: starker Wind**',
    `Die Fahrten um ${atRisk.map(({ sailing }) => sailing).join(', ').replace(/, ([^,]*)$/, ' und $1')} Uhr nach Tarnholm fallen vielleicht aus. Wir entscheiden am Freitag um 16:00 Uhr. Umbuchen auf 07:05 oder 19:40 Uhr ist kostenlos, oder Sie bekommen Ihr Geld zurück.`,
  ].join('\n\n'),
}

const terms = (n: number): Cite => ({ n, source: 'terms', quote: 'Guests who take a later sailing within 48 hours get back only a difference in fare.' })

export const answers: Answer[] = [
  { words: ['write|notice|tell', 'guest'], steps: ['Read the table', 'Wrote the notice in English and German'], opens: 'notice', text: `The notice is ready, in English and German. I cannot send it: a message to ${riskSum('bookings')} bookings needs your yes. You can ask for that in the menu of the document.`, next: ['Make it shorter'] },
  { words: ['risk|storm|cancel', 'saturday'], steps: ['Read the wind forecast', 'Read the operations manual, 4.2'], opens: 'D-1', text: 'The 10:10, 13:20 and 16:30. The wind reaches 17 to 19 m/s from the north-west [1], and ships do not berth at Tarnholm from 17 m/s [2].', cites: [{ n: 1, source: 'forecast', quote: 'Wind from the north-west, freshening from the morning on, strongest in the early afternoon.' }, { n: 2, source: 'manual', quote: 'Ships do not berth at Tarnholm quay from 17 m/s mean wind between west and north.' }] },
  { words: ['18 nov|18.11|yesterday|wednesday'], steps: ['Read the storm notice, R-2412'], text: 'Five sailings were cancelled at 14:38, with 71 bookings. All guests were told by 14:44 and had until this morning, 09:00, to choose. 14 bookings of the 15:10 are now up for a refund.', next: ['Write to the guests'] },
  { words: ['crew'], steps: ['Searched the operations manual', 'Searched the winter timetable'], text: 'The Alma sails the 10:10 and the 16:30, the Birka the 13:20 [1]. If all three are cancelled, both crews stay at Ormsund. No source for what that does to their hours; Hanne Birk plans them.', cites: [{ n: 1, source: 'timetable', quote: '| 10:10 | 10:55 | Alma |' }] },
  { words: ['58213|sand'], steps: ['Read booking 58213', 'Read the terms, section 7.3'], text: 'Erik Sand moved to the 07:05 of today at 18:22 yesterday and checked in at 06:51 [1]. By the terms he gets back only a difference in fare [2], and both sailings cost €61.30. So there is nothing to pay.', cites: [{ n: 1, source: 'bookings', quote: '58213, Erik Sand: moved to 19 Nov 07:05 on 18 Nov at 18:22. Checked in 06:51.' }, terms(2)] },
  { words: ['tarnholm school|school'], steps: ['Read booking 58225'], text: 'Three teachers and eighteen children, €177.60. The school paid by transfer on 3 Nov and has not booked another sailing.' },
  { words: ['how long|when', 'refund|money|arrive'], steps: ['Read the last 62 payments'], text: 'Two working days by card, one by transfer. That is what the 62 payments of this month took.' },
  { words: ['agnes|ryd|dog'], steps: ['Read booking 58214'], text: 'Agnes Ryd travels with a dog, one adult €14.80 and one dog €3.50. She gets the full fare back, €18.30.' },
  { words: ['refund|terms|money back'], steps: ['Read the terms, section 7'], text: 'Guests who do not travel get the full fare back. Who takes a later sailing within 48 hours gets back only a difference in fare [1]. Taxis and hotels are not paid.', cites: [terms(1)] },
  { words: ['fuel|nordkai|diesel'], steps: ['Read 9 invoices of Nordkai Marine Fuel'], opens: 'D-2', text: 'From €0.742 in August to €0.801 per litre in November, 8.0 % more. The invoice of November waits on the Desk: it is €483.00 over its order.' },
  { words: ['brandt|account'], steps: ['Read 14 letters of Brandt Lift Service'], text: 'The letter of 17 Nov names a new account that ends in 0926. The signature differs from the 14 letters before. Nobody has called them yet; the request is on the Desk.' },
  { words: ['invoice'], steps: ['Read the open invoices'], text: 'Of the 27 invoices of 17 Nov two are open: Nordkai, €483.00 over its order, and Brandt Lift Service with a new bank account. The 31 of 18 Nov are being compared now.' },
  { words: ['batter|lithium|electric'], steps: ['Read chapter 7 of the operations manual'], text: 'At most six vehicles with a lithium battery side by side, on the open part of the car deck, with an empty lane to the next group [1]. A vehicle with a warning light for its battery stays ashore.', cites: [{ n: 1, source: 'manual', quote: 'Vehicles with a lithium battery stand on the open part of the car deck, at most six side by side, with one empty lane to the next group.' }] },
  { words: ['wind|limit|skerrin'], steps: ['Read the operations manual, 4.2'], text: 'From 17 m/s at Tarnholm, between west and north [1]. At Skerrin the limit is 19 m/s from any direction. Veddo has none of its own.', cites: [{ n: 1, source: 'manual', quote: 'Ships do not berth at Tarnholm quay from 17 m/s mean wind between west and north.' }] },
]
export const otherwise: Answer = { words: [], steps: [], text: 'My sources say nothing about that. Ask me about Saturday, refunds, invoices or batteries.', next: ['Which sailings are at risk on Saturday?', 'How long does a refund take to arrive?', 'What is open among the invoices?'] }
