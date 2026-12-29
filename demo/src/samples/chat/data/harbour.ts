// #harbour-museum since yesterday noon, and the thread about the broken pane.
import { on } from '../time'
import type { Decision, Message, Thread } from '../types'
import { marked, sayIn, type More } from './say'

const say = sayIn('harbour-museum')
const reply = (id: string, time: string, from: string, text: string, more: More = {}): Message => say(id, 19, time, from, text, { thread: 'm7', ...more })

export const harbour: readonly Message[] = [
  say('m1', 18, '14:10', 'matteo', 'Plan set 4 is released in #drawings. Showcase 7 moved 120 mm towards the door so the trolley gets past.', { files: ['f1'], reactions: [marked('agree', 'seun', 'jonas', 'tobias')] }),
  say('m2', 18, '15:32', 'kofi', 'Labels for 1 to 6 are cut and mounted. 7 to 14 go on the router tomorrow morning, once the height is settled.'),
  say('m3', 18, '16:47', 'seun', '11 of 14 showcases stand and are levelled. 12 and 13 follow tomorrow, 7 comes with the morning truck.'),
  say('m4', 18, '17:20', 'ines', 'Good. Wiebke\'s team brings the first objects on Thursday at 09:00, so everything has to be closed and clean on Wednesday evening.', { pinned: { by: 'seun', at: on(18, '17:26') } }),
  say('m5', 19, '07:05', 'deliveries-app', '3 crates arrived at Harbour Museum, ramp\u00a02. Signed by Seun Adeyi.'),
  say('m6', 19, '07:19', 'seun', 'Crate 2 took a hit on one corner. Opening it now.', { files: ['f4'] }),
  say('m7', 19, '07:31', 'seun', 'Showcase 7: side panel cracked in transit. The frame and the other three sides are fine.', { files: ['f5', 'f6'] }),
  say('m8', 19, '07:58', 'jonas', '12 and 13 are going up now. We leave the space for 7 open.', { reactions: [marked('onIt', 'seun'), marked('agree', 'tobias', 'luc')] }),
  say('m9', 19, '08:16', 'kofi', 'The router is free until 11:00. I only need the label height, see the thread in #drawings.'),
  say('m10', 19, '08:34', 'luc', 'The damaged crate is photographed and the claim is with the carrier. They want the pane kept until Friday.'),
]

/** 1,240.00 for the pane, 380.00 for the cut today, 220.00 for the courier. */
export const express = [124_000, 38_000, 22_000] as const
/** The same pane with freight, a week later. */
export const standard = [124_000, 9_500] as const

export const order: Decision = {
  title: 'Order the pane for showcase 7, express',
  // What a no leads to stands beside what the yes costs: the opening is on Friday.
  values: [{ label: 'Supplier', value: 'Brenholm Glass' }, { label: 'Arrives', value: 'Wed 20.01.2027, 14:00, ramp\u00a02' }, { label: 'Standard instead', value: '1,335.00 EUR, 505.00 less, but Tue\u00a026.01.2027, four days after the opening' }],
  amount: express.reduce((sum, cents) => sum + cents, 0),
  project: 'harbour-museum',
  of: 'ines',
  until: on(19, '10:00'),
  status: 'open',
  outcome: 'Express pane ordered, arrives Wed 14:00',
}
/** What is left when the express order is not wanted, or its time is over. */
export const slowOrder: Decision = {
  title: 'Order the pane for showcase 7, standard',
  values: [{ label: 'Supplier', value: 'Brenholm Glass' }, { label: 'Arrives', value: 'Tue 26.01.2027, ramp\u00a02, four days after the opening' }],
  amount: standard.reduce((sum, cents) => sum + cents, 0),
  project: 'harbour-museum',
  of: 'ines',
  until: on(19, '15:00'),
  status: 'open',
  outcome: 'Standard pane ordered, arrives Tue 26 January',
}

export const pane: readonly Message[] = [
  reply('r1', '07:38', 'tobias', 'What size? We have two offcuts here, both too short.'),
  reply('r2', '07:40', 'seun', '1,180 x 2,040 mm, 12.76 mm laminated. 74 kg, so two people and the lifter.'),
  reply('r3', '07:52', 'petra', 'Brenholm Glass opens at 08:00. I call them first thing.'),
  reply('r4', '08:09', 'petra', [
    'They can cut it today. Two ways:',
    '',
    '| Order | Arrives | Price |',
    '|:--|:--|--:|',
    '| Express | Wed 20.01., 14:00 | 1,840.00 EUR |',
    '| Standard | Tue 26.01. | 1,335.00 EUR |',
    '',
    'Express is 1,240.00 for the pane, 380.00 for the cut today and 220.00 for the courier.',
  ].join('\n'), { files: ['f9'] }),
  reply('r5', '08:15', 'hanne', 'The project has 2,584.63 EUR of contingency left. Express leaves 744.63.'),
  reply('r6', '08:27', 'seun', 'Standard is four days after the opening. With express we have Wednesday afternoon and evening to fit it.'),
  reply('r7', '08:36', 'tobias', 'I can be on site on Wednesday from 15:00 with the lifter.'),
  reply('r8', '08:41', 'petra', '@Ines, they hold the cutting slot until 10:00. Approve the express order?', { decision: order }),
]

export const paneThread: Thread = { id: 'm7', followers: ['ines', 'seun', 'tobias', 'petra', 'hanne'] }
