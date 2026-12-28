// The week before in #harbour-museum: what comes when somebody scrolls up, and two threads that led to something.
import { on } from '../time'
import type { Id, Message, Thread } from '../types'
import { marked, sayIn } from './say'

const say = sayIn('harbour-museum')
const pinned = (day: number, time: string, by: Id): Pick<Message, 'pinned'> => ({ pinned: { by, at: on(day, time) } })

export const earlier: readonly Message[] = [
  say('e1', 11, '08:12', 'matteo', 'Rev C is in #drawings. It has the trolley route the museum asked for.'),
  say('e2', 11, '08:40', 'seun', 'Thank you. I walk it with Wiebke this afternoon.'),
  say('e3', 11, '15:55', 'seun', 'We walked it. The trolley gets past everywhere except at showcase 7.'),
  say('e4', 11, '16:10', 'matteo', 'Then showcase 7 has to move. I look at it for the next plan set.', { reactions: [marked('thanks', 'seun')] }),
  say('e5', 11, '16:31', 'wiebke', 'Please keep the distance to the window. The loan agreement is strict about daylight.'),
  say('e6', 12, '07:48', 'tobias', 'The frames for 8 to 11 are out of the paint shop. They dry until tomorrow.'),
  say('e7', 12, '09:05', 'kofi', 'I have the label texts for 1 to 6 from the museum. When do the others come?'),
  say('e8', 12, '13:20', 'wiebke', 'The texts for 7 to 14 are with our translator. You have them this week.'),
  say('e9', 12, '14:02', 'luc', 'Van 1 is booked for the museum every morning until the opening.', { reactions: [marked('agree', 'seun', 'jonas')] }),
  say('e10', 13, '07:25', 'jonas', '8 and 9 stand. The floor is not level, we shim every base.'),
  say('e11', 13, '10:15', 'amira', 'The light in gallery 1 is set. Wiebke measured it and is happy.'),
  say('e12', 13, '11:40', 'seun', 'School classes are in the house after lunch all week. The museum asks us to be quiet then.'),
  say('e13', 13, '11:52', 'jonas', 'Fine. We do the carrying in the morning.'),
  say('e14', 14, '08:33', 'kofi', 'Proof for the labels 1 to 6. Please read it once more, the router does not forgive.', { files: ['f8'] }),
  say('e15', 14, '09:10', 'wiebke', 'Read. One date is wrong on label 4, the rest is good.'),
  say('e16', 14, '09:24', 'kofi', 'Corrected. I cut them on Monday morning.', { reactions: [marked('thanks', 'wiebke')] }),
  say('e17', 14, '15:45', 'jonas', '10, 11 and 14 stand and are levelled.', { reactions: [marked('wellDone', 'seun', 'tobias')] }),
  say('e18', 15, '09:30', 'ines', 'The opening schedule, second version. The speeches are before the tour now.', { files: ['f11'], ...pinned(15, '09:31', 'ines') }),
  say('e19', 15, '09:52', 'wiebke', 'Thank you. I pass it on to the press office.'),
  say('e20', 15, '14:20', 'seun', 'We leave the gallery clean for the weekend. The museum has the keys.'),
]

export const answers: readonly Message[] = [
  say('e4a', 11, '16:34', 'wiebke', 'Towards the door is fine with us. Towards the window is not.', { thread: 'e4' }),
  say('e4b', 11, '16:52', 'seun', 'At the door there is room. The doors open outwards.', { thread: 'e4' }),
  say('e4c', 12, '08:20', 'matteo', 'Showcase 7 moves towards the door. It comes with plan set 4.', { thread: 'e4', reactions: [marked('thanks', 'wiebke')] }),
  say('e10a', 13, '07:40', 'ines', 'How much does it fall? Nobody touches the floor, it belongs to the house.', { thread: 'e10' }),
  say('e10b', 13, '07:52', 'jonas', 'One finger over the length of a base. Shims are enough, and the plinth covers them.', { thread: 'e10' }),
  say('e10c', 13, '08:01', 'ines', 'Shims under every base, the floor stays as it is.', { thread: 'e10' }),
]
export const answered: readonly Thread[] = [
  { id: 'e4', followers: ['matteo', 'seun', 'wiebke'], outcome: { message: 'e4c', text: 'Showcase 7 moves towards the door', by: 'matteo', at: on(12, '08:21') } },
  { id: 'e10', followers: ['jonas', 'ines'], outcome: { message: 'e10c', text: 'Shims under every base, the floor stays as it is', by: 'ines', at: on(13, '08:02') } },
]
