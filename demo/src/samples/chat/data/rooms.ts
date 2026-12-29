// Every other channel of Norrholt.
import type { Message, Thread } from '../types'
import { marked, sayIn, type More } from './say'

const drawings = sayIn('drawings')
const workshop = sayIn('workshop')
const deliveries = sayIn('deliveries')
const lunch = sayIn('lunch-friday')
const allHands = sayIn('all-hands')
const kelder = sayIn('kelder-library')
const quotes = sayIn('quotes')
const answer: More = { thread: 'p1' }
const bench: More = { thread: 'w1' }

export const rooms: readonly Message[] = [
  drawings('p0', 11, '08:10', 'matteo', 'Floor plan rev C. Showcases 1 to 14 and the trolley route.', { files: ['f2'] }),
  drawings('p1', 18, '14:05', 'matteo', 'Plan set 4, release: floor plan rev D and the base joint of showcase 7. The opening schedule is unchanged.', { files: ['f1', 'f3'] }),
  drawings('p2', 18, '14:40', 'kofi', 'Where do the label rails sit in rev D?', answer),
  drawings('p3', 18, '15:10', 'matteo', '25 mm in front of the glass, see detail 3.', answer),
  drawings('p4', 18, '18:36', 'matteo', '@Ines, Kofi and I need one number from you: label centre at 1,050 or 1,150 mm? The loan agreement says readable from a wheelchair.', answer),

  deliveries('d1', 15, '14:55', 'luc', 'Van 2 is back from its inspection and free again.'),
  deliveries('d2', 18, '15:45', 'luc', 'Load list for truck 2. It leaves before seven.', { files: ['f13'], reactions: [marked('agree', 'tobias')] }),
  deliveries('d3', 19, '06:41', 'deliveries-app', 'Truck 2 left the workshop with 3 crates for Harbour Museum, ramp 2. Expected 07:10.'),
  deliveries('d4', 19, '07:05', 'deliveries-app', '3 crates arrived at Harbour Museum, ramp 2. Signed by Seun Adeyi.'),
  deliveries('d5', 19, '08:20', 'luc', 'Ramp 2 is blocked by the caterer until 09:30. Van 1 waits at the quay.'),

  workshop('w1', 18, '09:05', 'tobias', 'Bench plan this week: bench 1 builds frames for Kelder Street, bench 2 trims showcases 12 and 13, bench 3 is closed until the extraction is serviced.'),
  workshop('w2', 18, '09:21', 'kofi', 'Can I have bench 2 for the label rails?', bench),
  workshop('w3', 18, '09:25', 'tobias', 'Not before Wednesday.', bench),
  workshop('w4', 19, '07:12', 'tobias', 'Bench 2 is free from Wednesday 12:00.', bench),
  workshop('w5', 19, '07:20', 'kofi', 'Taking it.', bench),
  workshop('w6', 19, '06:52', 'tobias', 'The extraction service is here. Bench 3 stays closed until about 11:00.'),
  workshop('w7', 19, '07:34', 'tobias', 'Please leave the glass offcuts behind bench 1 alone. I may need them for showcase 7.'),
  workshop('w8', 19, '08:05', 'kofi', 'The 6 mm router bit is worn. New ones arrive on Thursday.'),
  workshop('w9', 19, '08:29', 'tobias', 'The suction lifter is charged and booked for Wednesday, van 1.'),

  lunch('l0', 14, '10:20', 'jonas', 'Tomorrow the noodle place, the usual table?', { reactions: [marked('agree', 'elin', 'kofi', 'seun')] }),
  lunch('l1', 19, '08:02', 'elin', 'On Friday we eat at the museum before the opening. 13:00, the canteen by the quay.'),
  lunch('l2', 19, '08:06', 'jonas', 'Is there something without fish?'),
  lunch('l3', 19, '08:09', 'elin', 'Lentil stew and a pie.'),
  lunch('l4', 19, '08:11', 'kofi', 'That makes eleven of us, if Amira comes.'),
  lunch('l5', 19, '08:14', 'amira', 'I do.'),

  allHands('a1', 11, '08:15', 'elin', 'The new key cards work at both doors from today. The old ones stop on Friday.'),
  allHands('a2', 18, '08:30', 'elin', 'Timesheets for week 2 by Wednesday 12:00, please.'),
  kelder('k1', 13, '16:05', 'matteo', 'I measured the reading room today. The drawing follows after the opening at the museum.'),
  kelder('k2', 14, '08:50', 'ines', 'Good. The library wants one contact on site from the first day. I ask Jonas.'),
  quotes('q1', 14, '11:30', 'petra', 'The price for the Kelder Street oak came in lower. I put it into the next version.'),
  quotes('q2', 15, '16:20', 'petra', 'Kelder Street Library, quote v3: 48,260.00 EUR. It goes out on Wednesday.', { files: ['f12'] }),
  sayIn('safety')('y1', 5, '09:40', 'tobias', 'The suction lifter passed its inspection. The report is here, the sticker is on the frame.', { files: ['f14'], reactions: [marked('thanks', 'seun', 'jonas')] }),
  sayIn('glass-and-light')('g1', 15, '10:35', 'amira', 'Showcase 4 is closed with the new seals. We leave it alone over the weekend.'),
  sayIn('glass-and-light')('g2', 19, '08:12', 'amira', 'The new seals on showcase 4 held 50 % for 48 hours.', { reactions: [marked('wellDone', 'tobias')] }),
  sayIn('apprentices')('j1', 15, '13:10', 'elin', 'Reports for the first half of January are due on the 29th.'),
  sayIn('tender-archive-2026')('t1', 8, '15:38', 'petra', 'The last offer of 2026 is filed. New ones go to #quotes.'),
]

export const roomThreads: readonly Thread[] = [
  { id: 'p1', title: 'Plan set 4, release', followers: ['matteo', 'kofi', 'ines'] },
  { id: 'w1', title: 'Bench plan this week', followers: ['tobias', 'kofi', 'ines'] },
]
