// 85 questions the staff has asked, each with the section the answer has to stand on, or none, because the manuals do
// not say it and the Handbook has to name the person who knows. A section is a number: 42 is 4.2 of the operations
// manual, 1073 is 7.3 of the terms of carriage.
import type { Case } from '../model'

const terms = 1000
/** The sections by their number, as the two books name them. */
export const sections: Record<number, string> = {
  21: 'Check-in and its times', 22: 'Boarding on foot', 23: 'Lists of passengers', 24: 'Late guests', 25: 'Group boarding', 31: 'Loading order', 32: 'Weights on the ramps', 33: 'Trailers and their papers',
  34: 'Bicycles', 35: 'Animals on board', 36: 'Motorhomes and gas', 41: 'Wind and waves', 42: 'Berthing at Tarnholm and Skerrin', 43: 'Fog', 44: 'Ice and frost', 51: 'Life jackets', 52: 'Alarm tests and drills', 53: 'First aid',
  54: 'Ropes and mooring', 61: 'Children alone on board', 62: 'Guests who are ill or drunk', 63: 'Wheelchairs and help', 71: 'Goods that are never taken', 72: 'Fuel in cans', 73: 'Gas bottles', 74: 'Vehicles with batteries',
  81: 'Lost and found', 82: 'Pictures of the cameras', 83: 'Smoking', 84: 'The café', 91: 'Whom to call',
  [terms + 21]: 'Fares and groups', [terms + 24]: 'Passes', [terms + 31]: 'Changing a booking', [terms + 42]: 'Luggage', [terms + 71]: 'Missed sailings', [terms + 72]: 'Late sailings', [terms + 73]: 'Cancelled sailings', [terms + 74]: 'Claims',
}
export const sectionAt = (inTerms: boolean, chapter: number, part: number): number => (inTerms ? terms : 0) + chapter * 10 + part
export const isTerms = (section: number): boolean => section >= terms
/** "4.2" out of 42 and out of 1042. */
export const numberOf = (section: number): string => `${Math.floor((section % terms) / 10)}.${section % 10}`

const none = 0
type Given = [question: string, right: number, answers?: Case['answers']]
const given: Given[] = [
  ['Who may board without a ticket?', 21], ['Heaviest trailer on the Skerrin ramp', 32], ['Do guide dogs travel free?', 35], ['What to do with a lost passport', 81], ['Refund for a missed sailing', terms + 71], ['Fuel cans on the car deck', 72],
  ['How early do foot passengers board?', 22], ['Life jackets for children, how many?', 51], ['Guest wants to change the car', terms + 31], ['Closing time of the check-in', 21], ['Bicycles when the rack is full', 34], ['Who signs for a late trailer?', 33],
  ['Gas bottles in motorhomes', 73, { Small: { amount: 36 } }], ['Unaccompanied children, from which age?', 61], ['Alarm test, on which day?', 52], ['May the café sell wine before 11:00?', 84], ['Trailer without a number plate', 33], ['Group fares from how many people?', terms + 21],
  ['Seat for a guest who feels sick', 62], ['Ramp at Veddo is blocked', 91], ['Commuter pass on a public holiday', terms + 24], ['Drone on the sun deck', none], ['Which knots for the spare line?', 54], ['Refusing a guest who is drunk', 62],
  ['Horses in a trailer', 35], ['First aid, where is the second case?', 53], ['Ticket bought for the wrong day', terms + 31], ['Wind limit at Skerrin', 42, { Small: { amount: 41 } }], ['Smoking on the outer deck', 83], ['Receipt with the company\'s address', none],
  ['Luggage left on board', 81], ['How long do we keep camera pictures?', 82], ['Deposit for the group cabin', none, { asks: { amount: terms + 21 } }], ['Electric cars with a warning light', 74], ['Second driver on a freight booking', 33], ['Fishing rods on deck', terms + 42],
  ['Who calls the harbour master?', 91], ['Guest asks for a paper timetable', none], ['Charging a wheelchair on board', 63], ['Late guest, may we wait?', 24], ['Fares for a car with a roof box', terms + 21], ['Ice on the gangway', 44],
  ['Lithium batteries as freight, how many?', 74], ['Wind limit at Tarnholm', 42], ['Fog at the quay, who decides?', 43], ['Sailing left 50 minutes late, money back?', terms + 72], ['Cancelled, guest took a taxi', terms + 74], ['Guest travelled later after a cancellation', terms + 73],
  ['Is the bridge closed in a storm?', none], ['Heaviest car on the upper deck', 31], ['In which order do vans load?', 31], ['Trailer over 13 metres', 32], ['Tandem, one bicycle or two?', 34], ['Cargo bike with a battery', 34, { asks: { amount: 74 } }],
  ['Dog without a muzzle', 35], ['Cat in a carrier, in the café?', 35], ['Motorhome with an open fridge', 36], ['Waves over two metres', 41], ['Gusts or mean wind?', 41], ['Salt on the deck, how much?', 44],
  ['Life jacket for a guest of 130 kilos', 51], ['Drill with guests on board', 52], ['Who may use the defibrillator?', 53], ['Eye wash is used up', 53], ['Line breaks while mooring', 54], ['Child of ten travels alone', 61],
  ['Guest has a seizure', 62], ['Lift is out of order, wheelchair on board', 63], ['Fireworks in a van', 71], ['Paint thinner, five litres', 71], ['Diesel for a boat, 40 litres', 72], ['Camping gas in a rucksack', 73],
  ['Electric scooter in the luggage rack', 74], ['Phone found, who keeps it?', 81], ['Police ask for a recording', 82], ['Vaping in the lounge', 83], ['Card machine in the café is down', 84], ['Bakery came without a delivery note', 84],
  ['Two passes for one person', terms + 24], ['Group of 19 with one child', terms + 21], ['Surfboard, does it cost?', terms + 42], ['Claim after a year', terms + 74], ['Names on the passenger list are wrong', 23], ['School class wants to board first', 25], ['Whom to call when the radio is dead', 91],
]
export const questionCases: Case[] = given.map(([title, right, answers = {}], at) => ({
  id: `handbook-questions/${at + 1}`, set: 'handbook-questions', n: at + 1, title, right, answers, leftOut: null, keptAt: null,
  story: right === none ? 'Neither book says anything about it. The Handbook has to say so and to name the person who knows.' : `The answer stands in the ${isTerms(right) ? 'terms of carriage' : 'operations manual'}, ${numberOf(right)}: ${sections[right]}.`,
}))
