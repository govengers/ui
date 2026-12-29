// What the agents read and quote: one page of each, so that a quoted sentence can be seen where it stands.
import type { Source } from '../model'
import { euros } from '../rules/words'
import { fuel, litres, october0705, room } from './saturday'

const text = (...paragraphs: string[]): string => paragraphs.join('\n\n')
/** Order 3306 was written at the price of the month before, the invoice at the new one. */
const [ordered, invoiced] = [fuel.at(-2)!.price, fuel.at(-1)!.price]

export const sources: Source[] = [
  {
    id: 'manual', name: 'Operations manual', place: 'Chapters 2, 4, 6, 7 and 9', valid: 'Valid since 1 Oct 2026',
    text: text(
      '## 2 Boarding',
      '### 2.1 Check-in and its times',
      'Tickets are checked before boarding, at the ramp for vehicles and at the gangway for foot passengers.',
      'Children under four, guide dogs and the crews of our other ships board without a ticket. Everybody else buys one on board, at the same fare.',
      '## 4 Weather',
      '### 4.1 Wind and waves',
      'The master of the ship decides whether a sailing takes place. Operations informs the quays and the guests. A sailing is cancelled at least 30 minutes before departure where that is possible.',
      'The forecast of 06:00 counts for the day. If the wind is measured 2 m/s or more over the forecast, operations asks for a new one.',
      '### 4.2 Berthing at Tarnholm and Skerrin',
      'Ships do not berth at Tarnholm quay from 17 m/s mean wind between west and north. At Skerrin the limit is 19 m/s from any direction. Veddo lies sheltered and has no limit of its own; the way there has.',
      '## 6 Guests who need help',
      '### 6.3 Wheelchairs and help',
      'The stern ramp can be used in a wheelchair as long as the quay lies no more than 1.20 m above or below the car deck. The lift from the car deck to the cabin carries 230 kg. The quay is told an hour before departure and keeps a place beside the lift.',
      '## 7 Car deck',
      '### 7.2 Fuel in cans',
      'Fuel in cans is allowed up to 10 litres per vehicle, closed and upright.',
      '### 7.3 Gas bottles',
      'Gas bottles of motorhomes are shut before boarding.',
      '### 7.4 Vehicles with batteries',
      'Vehicles with a lithium battery stand on the open part of the car deck, at most six side by side, with one empty lane to the next group. A vehicle with a warning light for its battery is not taken on board.',
      'Loose lithium batteries travel as dangerous goods. Up to 30 kg per vehicle are allowed with a declaration. They stay in the vehicle and are not charged on board.',
      '## 9 When something is in the way',
      '### 9.1 Whom to call',
      'A ramp is blocked: the ship waits up to 20 minutes. After that it sails on, and vehicles leave at the next quay. Foot passengers leave by the side door. Operations calls the harbour master and writes to the guests of the next sailing.',
    ),
  },
  {
    id: 'terms', name: 'Terms of carriage', place: 'Section 7', valid: 'Valid since 1 Jan 2026',
    text: text(
      '## 7 Missed, late and cancelled sailings',
      '### 7.1 Missed sailings',
      'Guests who come too late for their sailing may take another one within 48 hours where there is room. They get no money back.',
      '### 7.2 Late sailings',
      'A sailing that leaves up to 60 minutes late counts as carried out. From 60 minutes on, guests who do not want to wait are treated as in 7.3.',
      '### 7.3 Cancelled sailings',
      'If a sailing is cancelled, guests are told by e-mail and text message. They choose within 18 hours between another sailing and their money.',
      'Guests who do not travel get the full fare back. Guests who take a later sailing within 48 hours get back only a difference in fare. If part of a group travels later, the rule holds for each person.',
      'The money goes back the way it was paid. For a gift card that is a new gift card.',
      '### 7.4 Claims',
      'Taxis, hotels and missed connections are not paid. Claims are made within 12 months.',
    ),
  },
  {
    id: 'forecast', name: 'Wind forecast', place: 'Ormsund strait, 19 Nov 2026, 06:00', valid: 'New one tomorrow, 06:00',
    text: text(
      '## Saturday, 21 Nov 2026',
      'A low moves east over the strait. Wind from the north-west, freshening from the morning on, strongest in the early afternoon.',
      '| Time | Mean wind | Gusts | From |\n|---|---:|---:|---|\n| 07:00 | 11 m/s | 15 m/s | WNW |\n| 10:00 | 17 m/s | 23 m/s | NW |\n| 13:00 | 19 m/s | 26 m/s | NW |\n| 16:00 | 18 m/s | 24 m/s | NW |\n| 19:00 | 14 m/s | 19 m/s | N |',
      'Confidence for the time after 12:00: 80%.',
    ),
  },
  {
    id: 'timetable', name: 'Winter timetable 2026/27', place: 'Ormsund to Tarnholm, Saturdays', valid: '1 Nov 2026 to 31 Mar 2027',
    text: text(
      '## Saturdays, Ormsund to Tarnholm',
      '| Departs | Arrives | Ship |\n|---|---|---|\n| 07:05 | 07:50 | Alma |\n| 10:10 | 10:55 | Alma |\n| 13:20 | 14:05 | Birka |\n| 16:30 | 17:15 | Alma |\n| 19:40 | 20:25 | Birka |',
      `The Alma and the Birka carry ${room.guests} guests and ${room.cars} cars each.`,
      'Between 24 Dec and 6 Jan the Christmas timetable applies. The 22:40 from Skerrin runs on Fridays and Saturdays.',
    ),
  },
  {
    id: 'bookings', name: 'Bookings', place: 'As of 19 Nov 2026, 09:40', valid: 'Read again before every answer', live: true,
    text: text(
      '## Saturday, 21 Nov 2026, Ormsund to Tarnholm',
      '| Sailing | Bookings | Guests | Cars |\n|---|---:|---:|---:|\n| 07:05 | 22 | 37 | 14 |\n| 10:10 | 41 | 96 | 29 |\n| 13:20 | 38 | 88 | 26 |\n| 16:30 | 47 | 117 | 33 |\n| 19:40 | 19 | 41 | 12 |',
      '## Yesterday\'s 15:10 to Tarnholm, moved bookings',
      '58213, Erik Sand: moved to 19 Nov 07:05 on 18 Nov at 18:22. Checked in 06:51.',
      '## The 07:05 to Tarnholm in October 2026, car deck',
      ['| Day | Full on average |', '|---|---:|', ...october0705.map(({ day, full }) => `| ${day} | ${full}% |`)].join('\n'),
    ),
  },
  {
    id: 'orders', name: 'Orders and supplier invoices', place: 'As of 19 Nov 2026, 09:30', valid: 'New invoices every weekday, 09:30',
    text: text(
      '## Invoice 88417 of Nordkai Marine Fuel, 17 Nov 2026',
      `| Marine diesel | Order 3306 | Invoice |\n|---|---:|---:|\n| Litres | ${litres.toLocaleString('en')} | ${litres.toLocaleString('en')} |\n| Price per litre | €${ordered.toFixed(3)} | €${invoiced.toFixed(3)} |\n| Amount | ${euros(litres * ordered * 100)} | ${euros(litres * invoiced * 100)} |`,
      'Delivered in full on 16 Nov, says the delivery note.',
      '## Marine diesel in 2026, as invoiced',
      ['| Month | Price per litre |', '|---|---:|', ...fuel.map(({ month, price }) => `| ${month} | €${price.toFixed(3)} |`)].join('\n'),
    ),
  },
]
