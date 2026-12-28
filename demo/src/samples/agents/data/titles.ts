// The words of the month's runs: what guests, colleagues and the site gave the agents to do.
import type { Cents, Id, Run } from '../model'

/** Saturdays and Sundays; the 1st is a Sunday. */
export const daysOff = new Set([1, 7, 8, 14, 15])

interface SitePlan { day: number; time: string; minutes: number; cents?: Cents; title: string; by?: Id; from?: Run['from']; makesNothing?: boolean }
const update = (day: number, packages: number): SitePlan => ({ day, time: '02:00', minutes: 41, title: `Weekly updates, ${packages} packages` })
const change = (day: number, time: string, minutes: number, title: string, by: Id = 'jonas'): SitePlan => ({ day, time, minutes, title, by, from: 'person' })
export const siteWork: SitePlan[] = [
  change(2, '10:15', 22, 'Price table cuts long names on phones'),
  update(3, 9), update(5, 4), update(10, 7), update(12, 3), update(17, 5),
  change(4, '10:15', 38, 'Search finds no sailing after 22:00', 'oskar'),
  change(6, '10:15', 51, 'Gift card field refuses numbers with spaces', 'oskar'),
  change(9, '10:15', 33, 'Confirmation names the wrong quay at Veddo'),
  change(10, '14:00', 27, 'Dogs are counted twice in the total'),
  change(11, '10:15', 44, 'Show the weight limit beside the van fare', 'hanne'),
  { ...change(12, '11:08', 224, 'Checkout test fails at random'), cents: 3140, makesNothing: true },
  change(12, '15:35', 31, 'Checkout test waits for the voucher field'),
  change(13, '10:15', 26, 'Booking number is cut on the ticket'),
  change(16, '10:15', 19, 'Winter timetable is missing in the menu', 'maren'),
  change(16, '14:10', 36, 'Fares of the van are missing on Sundays'),
  change(17, '13:10', 47, 'Page of the 10:10 loads slowly'),
]

/** Why sailings were cancelled this month, with the sailing. */
export const cancelledBecause = [
  '19:40 to Skerrin, engine', '07:05 to Tarnholm, fog', '13:20 to Veddo, ramp', '16:30 to Tarnholm, crew ill', '10:10 to Skerrin, fog', '22:40 from Skerrin, few guests',
  '13:20 to Tarnholm, wind', '19:40 to Tarnholm, wind', '07:05 to Veddo, ramp',
]
/** What alerts by day turned out to be. */
export const causes = ['Checkout slow, one long query', 'Server 2 restarts by itself', 'Payments answer late, fault at the bank', 'Pictures missing after an update']

/** What colleagues asked the Handbook. */
export const questions = [
  'Who may board without a ticket?', 'Heaviest trailer on the Skerrin ramp', 'Do guide dogs travel free?', 'What to do with a lost passport', 'Refund for a missed sailing', 'Fuel cans on the car deck',
  'How early do foot passengers board?', 'Life jackets for children, how many?', 'Guest wants to change the car', 'Closing time of the check-in', 'Bicycles when the rack is full', 'Who signs for a late trailer?',
  'Gas bottles in motorhomes', 'Unaccompanied children, from which age?', 'Alarm test, on which day?', 'May the café sell wine before 11:00?', 'Trailer without a number plate', 'Group fares from how many people?',
  'Seat for a guest who feels sick', 'Ramp at Veddo is blocked', 'Commuter pass on a public holiday', 'Drone on the sun deck', 'Which knots for the spare line?', 'Refusing a guest who is drunk',
  'Horses in a trailer', 'First aid, where is the second case?', 'Ticket bought for the wrong day', 'Wind limit at Skerrin', 'Smoking on the outer deck', 'Receipt with the company\'s address',
  'Luggage left on board', 'How long do we keep camera pictures?', 'Deposit for the group cabin', 'Electric cars with a warning light', 'Second driver on a freight booking', 'Fishing rods on deck',
  'Who calls the harbour master?', 'Guest asks for a paper timetable', 'Charging a wheelchair on board', 'Late guest, may we wait?', 'Fares for a car with a roof box', 'Ice on the gangway',
]

/** What the storm of 18 Nov cancelled, with the bookings of each sailing. */
export const cancelled = [
  { sailing: '15:10 to Tarnholm', bookings: 14 }, { sailing: '16:20 from Skerrin', bookings: 12 }, { sailing: '17:40 from Skerrin', bookings: 19 },
  { sailing: '19:40 to Tarnholm', bookings: 17 }, { sailing: '20:40 from Tarnholm', bookings: 9 },
]
