// What waits for Ines at 08:52, and what she put aside for later. A test holds the first list to what
// follows from the unread messages: whatever addresses her waits.
import { on } from '../time'
import type { Item } from '../types'

const waiting = (id: string, conversation: string, thread?: string): Item => ({ id, conversation, ...(thread === undefined ? {} : { thread }), state: 'waiting' })
const later = (id: string, conversation: string, since: string, until?: string): Item => ({ id, conversation, message: id, state: 'later', since, ...(until === undefined ? {} : { until }) })

export const items: readonly Item[] = [
  waiting('m7', 'harbour-museum', 'm7'),
  waiting('seun', 'seun'),
  waiting('p1', 'drawings', 'p1'),
  waiting('wiebke', 'wiebke'),
  waiting('opening-night', 'opening-night'),
  later('a2', 'all-hands', on(18, '09:02'), on(19, '16:00')),
  later('n1', 'hanne', on(15, '13:30'), on(20, '08:00')),
  later('q2', 'quotes', on(15, '16:31')),
]
