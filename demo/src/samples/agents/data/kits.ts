// What a new agent can be given: the tools of one part of the company, all of them on Never at first.
import type { Id, ToolRule } from '../model'

const tool = (id: Id, name: string, money = false): ToolRule => ({ id, name, mode: 'never', upTo: null, money, used: 0, asked: null })
export const kits: { id: Id; reads: Id[]; tools: ToolRule[] }[] = [
  { id: 'guests', reads: ['bookings', 'terms', 'timetable'], tools: [tool('read', 'Read bookings and payments'), tool('search', 'Search the handbook'), tool('mail', 'E-mail a guest'), tool('book', 'Change a booking'), tool('pay', 'Pay a refund', true)] },
  { id: 'freight', reads: ['manual', 'bookings'], tools: [tool('read', 'Read scans and bookings'), tool('clear', 'Mark a declaration as complete'), tool('mail', 'Write to a haulier'), tool('block', 'Refuse a trailer')] },
  { id: 'office', reads: ['orders', 'manual', 'terms'], tools: [tool('read', 'Read orders and deliveries'), tool('draft', 'Write a draft'), tool('mail', 'Write to a supplier')] },
]
