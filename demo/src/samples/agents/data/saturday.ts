// Ormsund to Tarnholm on Saturday, 21 Nov 2026: the forecast beside the bookings, and what else an agent
// counts with when somebody asks about it.
import type { Cents } from '../model'

export interface Crossing { sailing: string; ship: string; wind: number; bookings: number; guests: number; cars: number }
export const saturday: readonly Crossing[] = [
  { sailing: '07:05', ship: 'Alma', wind: 11, bookings: 22, guests: 37, cars: 14 },
  { sailing: '10:10', ship: 'Alma', wind: 17, bookings: 41, guests: 96, cars: 29 },
  { sailing: '13:20', ship: 'Birka', wind: 19, bookings: 38, guests: 88, cars: 26 },
  { sailing: '16:30', ship: 'Alma', wind: 18, bookings: 47, guests: 117, cars: 33 },
  { sailing: '19:40', ship: 'Birka', wind: 14, bookings: 19, guests: 41, cars: 12 },
]
/** The strongest gust of that day, which the forecast has beside the mean wind. */
export const strongestGust = 26
/** Operations manual, 4.2. */
export const windLimit = 17
/** Winter timetable: what the Alma and the Birka carry, each. */
export const room = { guests: 220, cars: 48 }

export const isAtRisk = ({ wind }: Crossing): boolean => wind >= windLimit
export const atRisk = saturday.filter(isAtRisk)
export const safe = saturday.filter((each) => !isAtRisk(each))
type Counted = 'bookings' | 'guests' | 'cars'
const sum = (of: Counted, all: readonly Crossing[]): number => all.reduce((total, each) => total + each[of], 0)
export const riskSum = (of: Counted): number => sum(of, atRisk)
export const safeSum = (of: Counted): number => sum(of, safe)
/** Whether the guests of the sailings at risk fit on the two others. */
export const free = (of: 'guests' | 'cars'): number => safe.length * room[of] - safeSum(of)

/** How full the car deck of the 07:05 was in October 2026, in percent, and how often the day came. */
export const october0705: readonly { day: string; full: number; times: number }[] = [
  { day: 'Monday', full: 58, times: 4 }, { day: 'Tuesday', full: 52, times: 4 }, { day: 'Wednesday', full: 55, times: 4 },
  { day: 'Thursday', full: 61, times: 5 }, { day: 'Friday', full: 79, times: 5 }, { day: 'Saturday', full: 43, times: 5 },
]
export const averageFull = Math.round(october0705.reduce((all, { full, times }) => all + full * times, 0) / october0705.reduce((all, { times }) => all + times, 0))

/** Fuel, euros per litre without tax, as invoiced by Nordkai. */
export const fuel: readonly { month: string; price: number }[] = [{ month: 'August', price: 0.742 }, { month: 'September', price: 0.755 }, { month: 'October', price: 0.78 }, { month: 'November', price: 0.801 }]
/** Litres a month. */
export const litres = 23000

/** What one more crossing there and back on a Sunday costs. */
export const extraSailing: readonly { what: string; cents: Cents }[] = [
  { what: 'Fuel, 640 litres at €0.801', cents: Math.round(640 * fuel.at(-1)!.price * 100) },
  { what: 'Crew, five people for five hours at €38.00', cents: 5 * 5 * 3800 },
  { what: 'Quays at Ormsund and Tarnholm, €96.00 each', cents: 2 * 9600 },
]

/** What Brandt Lift Service was paid in 2026. */
export const brandt: readonly { day: string; invoice: string; what: string; cents: Cents }[] = [
  { day: '14 Jan', invoice: '26-009', what: 'Yearly inspection of the car lift, Alma', cents: 41250 },
  { day: '26 Feb', invoice: '26-031', what: 'Yearly inspection of the car lift, Birka', cents: 41250 },
  { day: '9 Apr', invoice: '26-058', what: 'New hydraulic hoses, ramp at Skerrin', cents: 218640 },
  { day: '17 Jun', invoice: '26-092', what: 'Call at night, ramp at Veddo', cents: 78400 },
  { day: '2 Sep', invoice: '26-127', what: 'Seals of the ramp at Veddo', cents: 96315 },
  { day: '21 Oct', invoice: '26-150', what: 'Oil change, both car lifts', cents: 52980 },
]
