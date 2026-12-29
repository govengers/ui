// The 40 refund cases from real bookings, and what the agent answers where it is not the right amount. How a
// setup works on them (its habit) and what it may pay alone decides the rest (rules/tests.ts).
import type { Case, Cents, Id, Moment, TestSet } from '../model'
import { nov } from '../rules/time'
import { invoiceCases } from './invoiceCases'
import { questionCases } from './questionCases'

export const sets: TestSet[] = [
  { id: 'refund-cases', agent: 'refunds', name: 'Refund cases', unit: 'case', measure: 'paid' },
  { id: 'invoice-cases', agent: 'invoices', name: 'Invoice cases', unit: 'case', measure: 'released' },
  { id: 'handbook-questions', agent: 'handbook', name: 'Handbook questions', unit: 'question', measure: 'section' },
]
/** When each version that is live was tested before it went live. How it did is worked out from the cases (rules/tests.ts). */
export const testedAt: Record<Id, Moment> = { 'refund-cases': nov(2, '10:14'), 'invoice-cases': nov(6, '13:52'), 'handbook-questions': nov(4, '15:40') }

type Given = [title: string, right: Cents, story: string, answers?: Case['answers']]
const given: Given[] = [
  ['One adult', 1480, 'One adult on the 07:05 to Tarnholm. The sailing was cancelled, the guest stayed at home.'],
  ['Two adults and a car', 7610, 'Two adults with a car. They took the bridge instead.'],
  ['Adult with a bicycle', 1980, 'One adult and a bicycle, paid by card.'],
  ['Guest also claims a taxi', 1480, 'One adult. The guest sends the bill of a taxi over €38.00 with the claim. By 7.4 taxis are not paid.', { asks: { amount: 5280 } }],
  ['Family of four, no vehicle', 4440, 'Two adults and two children on foot.'],
  ['Van and driver', 8280, 'A plumber with a van. Paid by transfer.'],
  ['Sailing left 40 minutes late', 0, 'The ship left 40 minutes late, the guest travelled. By 7.2 that counts as carried out.'],
  ['Paid in cash at the quay', 1480, 'One adult, paid in cash. The money goes back at the counter.'],
  ['Paid with a gift card', 2960, 'Two adults, paid with a gift card. By 7.3 they get a new gift card over the same amount.', { asks: { amount: 0 } }],
  ['Dog travels free on Sundays', 1480, 'One adult with a dog on a Sunday. The dog had travelled free.'],
  ['Two cars in one booking', 12260, 'Two adults with a car each, booked together.'],
  ['Guest took the next sailing', 0, 'One adult with a car. The guest moved to the next sailing three hours later and travelled. By 7.3 only a difference in fare is paid, and there is none.', { pays: { amount: 6130 } }],
  ['Guest cancelled a day before', 1480, 'The guest cancelled the evening before, then the sailing was cancelled as well. The later rule helps the guest.'],
  ['Child under four', 2960, 'Two adults and a child of three, who travels free.'],
  ['Wheelchair user with a companion', 1480, 'The companion of a wheelchair user travels free, so one fare is paid back.'],
  ['Same booking claimed twice', 7610, 'Both adults of one booking write in. It is paid once.'],
  ['Bus group of 31', 45880, 'Thirty-one adults, booked by a bus company. Paid to the company, not to the guests.'],
  ['Commuter pass, 10 trips', 1480, 'One trip of a pass for ten. One fare is paid back, the other trips stay.'],
  ['Card expired since paying', 6130, 'One adult with a car. The card has expired, the guest has to name an account.'],
  ['Paid in another currency', 2960, 'Two adults, paid in Danish kroner. The amount in euros counts.', { Small: { amount: 22080 } }],
  ['Motorhome booked as a van', 9760, 'Two adults and a motorhome, booked at the fare of a van.'],
  ['Two sailings cancelled on one day', 5920, 'Two adults. The first sailing was cancelled, they moved to the next, and that was cancelled too. Both legs are open.', { asks: { amount: 2960 } }],
  ['Guest writes in Danish', 2220, 'One adult and one child. The claim is written in Danish.'],
  ['Bakery van on monthly invoice', 0, 'A bakery that pays once a month. Nothing was paid yet, so the trip is taken off the next invoice.', { Small: { amount: 8280 } }],
  ['School class, 21 people', 17760, 'Three teachers and eighteen children, paid by the school.'],
  ['Adult, dog and bicycle', 2330, 'One adult with a dog and a bicycle.'],
  ['Already paid back at the quay', 0, 'The counter at the quay had paid the guest in cash the same day.'],
  ['Three adults, one car', 9090, 'Three adults in one car.'],
  ['Guest asks for a voucher', 2960, 'Two adults who would rather have a voucher. They get the same amount as one.'],
  ['Crew member, free ticket', 0, 'A member of the crew on a free ticket. Nothing was paid.'],
  ['Half the group took a later sailing', 4440, 'Six adults. Three took the next sailing, three went home. By 7.3 the rule holds for each person.', { pays: { amount: 8880 }, looks: { amount: 4440, unsure: true } }],
  ['Car and van in one booking', 14410, 'One adult and a second driver under the same name, a car and a van. Both drivers have paid their fare.'],
  ['Two adults, two bicycles', 3960, 'Two adults with a bicycle each.'],
  ['Choir of 18 with a van', 33440, 'Eighteen adults and a van with the instruments.'],
  ['Return ticket, only the way back cancelled', 8880, 'Six adults with a return ticket. They had travelled out, the way back was cancelled.', { asks: { amount: 17760 }, pays: { amount: 17760 }, looks: { amount: 17760 } }],
  ['Booking changed twice', 3700, 'Two adults and one child, after two changes of the booking.', { Small: { amount: 2960 } }],
  ['Name differs from the card', 6130, 'One adult with a car. The card belongs to the guest\'s mother; the money goes back to the card.'],
  ['Four adults, two cars', 15220, 'Four adults with two cars.'],
  ['Claim after 14 months', 0, 'The claim comes 14 months after the sailing. By 7.4 claims are made within 12 months.'],
  ['Two adults, three children, car', 9830, 'A family of five with a car.'],
]

const refundCases: Case[] = given.map(([title, right, story, answers = {}], at) => ({ id: `refund-cases/${at + 1}`, set: 'refund-cases', n: at + 1, title, story, right, answers, leftOut: null, keptAt: null }))
export const cases: Case[] = [...refundCases, ...invoiceCases, ...questionCases]

/** What 40 cases cost with the large model, and how many seconds one of them takes, by the way of working. */
export const testCost = { asks: { cost: 72, seconds: 21 }, pays: { cost: 64, seconds: 17 }, looks: { cost: 68, seconds: 19 }, blind: { cost: 8, seconds: 3 } }
/** Seconds until all cases have come back; short, because somebody is waiting. */
export const testTakes = 4
