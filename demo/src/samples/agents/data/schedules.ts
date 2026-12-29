// When the agents run by themselves.
import type { Schedule } from '../model'

const plan = (given: Omit<Schedule, 'on' | 'skipped' | 'moved' | 'bookings'> & Partial<Schedule>): Schedule => ({ on: true, skipped: [], moved: [], bookings: false, ...given })

export const schedules: Schedule[] = [
  plan({ id: 'S-1', agent: 'invoices', title: 'Match the supplier invoices of the day before', rule: { every: 'week', days: [1, 2, 3, 4, 5], times: ['09:30'] }, minutes: 34 }),
  plan({ id: 'S-2', agent: 'night', title: 'Watch the booking site', rule: { every: 'day', days: [], times: ['20:00'] }, minutes: 600, bookings: true, watch: true }),
  plan({ id: 'S-3', agent: 'site', title: 'Weekly updates', rule: { every: 'week', days: [2, 4], times: ['02:00'] }, minutes: 47, bookings: true }),
  plan({ id: 'S-4', agent: 'freight', title: 'Check the declarations of the next sailing', rule: { every: 'day', days: [], times: ['06:20', '08:40', '15:10'] }, minutes: 5 }),
  plan({ id: 'S-5', agent: 'timetable', title: 'Sailings at risk in the next 7 days', rule: { every: 'week', days: [1, 3], times: ['11:00'] }, minutes: 26 }),
  plan({ id: 'S-6', agent: 'refunds', title: 'Pay back the guests', rule: { event: 'When a sailing is cancelled, after the guests have chosen' }, minutes: 6 }),
  plan({ id: 'S-7', agent: 'handbook', title: 'Read the manuals again', rule: { every: 'month', days: [1], times: ['04:00'] }, minutes: 12 }),
  plan({ id: 'S-8', agent: 'reviews', title: 'What guests wrote this week', rule: { every: 'week', days: [5], times: ['16:00'] }, minutes: 12, on: false }),
]
