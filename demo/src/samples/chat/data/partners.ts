// The second workspace: the museum and those who build for it. Four people of the first one are in it.
import type { Channel, Message, Seat } from '../types'
import { marked, sayIn } from './say'

const room = (id: string, purpose: string, createdAt: string, members: string[]): Channel => ({ kind: 'channel', id, name: id, workspace: 'partners', purpose, private: false, createdBy: 'wiebke', createdAt, members })
export const partnerChannels: readonly Channel[] = [
  room('opening-night', 'Friday 22.01.2027: guests, speeches, light, food', '2026-12-01T10:00:00.000', ['wiebke', 'ines', 'seun', 'amira', 'adele', 'selma', 'katrin', 'miriam', 'owen', 'lars', 'dana', 'theo', 'ute']),
  room('loans', 'Objects on loan, who signs and when they travel', '2026-09-14T09:00:00.000', ['wiebke', 'ines', 'seun', 'johan', 'nils', 'adele', 'owen', 'lars', 'viktor']),
  room('press', 'Texts, pictures and tours for the press', '2026-12-01T10:05:00.000', ['wiebke', 'ines', 'katrin', 'adele', 'miriam', 'selma', 'pia']),
]
export const partnerSeats: readonly Seat[] = partnerChannels.map(({ id }, index) => ({ id, section: 'Harbour Museum', rank: index + 1, followed: index === 0 }))

const opening = sayIn('opening-night')
export const partnerMessages: readonly Message[] = [
  opening('u1', 15, '10:12', 'wiebke', 'The director speaks first, then the mayor, then the tour.'),
  opening('u2', 15, '10:40', 'ines', 'We are out of the gallery by noon on Friday. One of us stays until the last guest has left.'),
  opening('u3', 18, '11:05', 'amira', 'I set two scenes: one for the speeches, one for the tour.'),
  opening('u4', 18, '11:18', 'wiebke', 'Thank you. The caterer needs the quay side from 15:00.', { reactions: [marked('agree', 'seun')] }),
  opening('u5', 19, '07:55', 'seun', 'Gallery 2 has power on both sides since this morning.'),
  opening('u6', 19, '08:05', 'wiebke', '@Ines, does the lighting stay on during the speeches?'),
  sayIn('loans')('v1', 14, '14:30', 'wiebke', 'The first objects travel on Thursday morning. Two of our people come with them.'),
  sayIn('loans')('v2', 14, '14:52', 'ines', 'Everything is closed and clean by then.'),
  sayIn('press')('z1', 18, '16:15', 'wiebke', 'The newsletter goes out on Wednesday. We still look for a picture of gallery 2.'),
]
