// The letters. A theme is a text with the year and the sender in it; the list in seed/letters.ts
// says who wrote what when. The two on the water damage of 2020 are on hold.
import { company } from '../model/people'
import { partnerOf } from '../model/partners'
import { monthName, parts, plusDays } from '../model/time'
import type { Day, Id } from '../model/types'
import { between } from './chance'
import { printDay, printMoney, printNumber } from './print'
import type { LetterSheet, Sheet } from './types'

interface Content {
  subject: string
  body: string[]
  salutation?: string
  table?: { head: string[]; rows: string[][] }
  after?: string[]
  signature: [name: string, role: string]
  enclosures?: string
  /** Our own letter to them. */
  ours?: true
}
type Theme = (given: { date: Day; year: number; key: string; signer: [name: string, role: string] }) => Content

const ines = 'Dear Ms Kollmar,'
/** Who signs for a company; the same people as in its contracts. */
const signers: Record<Id, [name: string, role: string]> = {
  harkemper: ['Silke Voss', 'Managing director'], quandel: ['Arndt Quandel', 'Management'], cityworks: ['Wiebke Tammen', 'Business customers'], brackmann: ['Kai Brackmann', 'Owner'], norvik: ['Ture Norvik', 'Management'], luedemann: ['Gesa Lüdemann', 'Owner'],
  aldenkamp: ['Harm Aldenkamp', 'Management'], rindorf: ['Ute Rindorf', 'Management'], morvane: ['Isabeau Morvane', 'Management'], ruhnau: ['Dr. Mechthild Ruhnau', 'Quality'], brunnhuber: ['Vroni Brunnhuber', 'Managing director'], stellwagen: ['Dirk Stellwagen', 'Owner'], tessmer: ['Adelheid Tessmer', 'General partner'],
}
/** So many days earlier, on a working day. */
function workdayBefore(date: Day, days: number): Day {
  const day = plusDays(date, -days)
  const weekday = new Date(`${day}T12:00`).getDay()
  return plusDays(day, weekday === 0 ? -2 : weekday === 6 ? -1 : 0)
}
export const themes = {
  prices: ({ year, key, signer }) => ({ subject: `New prices from 1 January ${year + 1}`, salutation: ines, body: [`Wages and energy have become dearer again this year. From 1 January ${year + 1} our prices therefore rise by ${(between(key, 21, 48) / 10).toFixed(1)} per cent.`, 'Offers you already have stay valid until the day printed on them. Everything else in our contract remains as it is.', 'If you want to talk about it, call me. We would like to keep working for you.'], signature: signer }),
  christmas: ({ year, signer }) => ({ subject: `Opening hours at Christmas ${year}`, body: [`From 24 December ${year} until 1 January ${year + 1} our office is closed. The stand-by number is answered day and night.`, 'Orders that reach us by 15 December are delivered this year.', 'Thank you for the good work together. We wish you quiet days.'], signature: signer }),
  tooWarm: ({ date, key, signer }) => ({ subject: `Delivery of ${printDay(workdayBefore(date, 3))}: goods too warm`, body: [`Three of ${between(key, 14, 32)} pallets arrived with \u2212${between(`${key}t`, 11, 14)} \u00b0C at the surface. The other pallets were in order. Our driver has the print-out of his truck: \u221222 \u00b0C all the way.`, 'We ask you to check how long the pallets stood on your dock, and to tell us by the end of next week what you will change.', 'We have taken the goods in with a reservation. A credit note is not needed if the laboratory finds nothing.'], signature: signer }),
  warmAnswer: ({ date }) => ({ ours: true, subject: `Your letter on the delivery of ${printDay(workdayBefore(date, 12))}`, body: ['You are right: the three pallets stood on the dock for 26 minutes, because the first lorry had blocked the gate. That is 11 minutes more than we allow ourselves.', 'Since Monday goods are brought to the dock only when the lorry stands at the gate. The temperature log of the day is enclosed.', 'We are sorry for the trouble.'], signature: ['Ines Kollmar', 'Head of administration'], enclosures: 'Temperature log' }),
  audit: ({ date, signer }) => ({ subject: 'Date for the yearly audit', salutation: ines, body: [`Our auditor would like to see the rooms and the records on ${printDay(plusDays(date, 35))}, from 9:00 until about 13:00.`, 'Please have ready: the temperature logs of the last twelve months, the certificates of the probes, the pest control plan, and the training records of the shift leaders.', 'If the day does not suit you, please send us two others in the same month.'], signature: signer }),
  contact: ({ year, key, signer }) => ({ subject: 'Your new contact', salutation: ines, body: [`From the first of next month ${['Mareike Lüttmann', 'Onno Freese', 'Birte Haverkamp', 'Jelto Ahlrichs'][between(key, 0, 3)]} looks after you. You reach the office under the number you know.`, `Our colleague who has done this until now retires after ${between(`${key}${year}`, 19, 38)} years. Open orders are handed over; you do not have to do anything.`], signature: signer }),
  charges: ({ year, key }) => {
    const rows = [['Property tax', 731200], ['Building insurance', 418600], ['Street cleaning and winter service', 226400], ['Care of the yard and the gate', 187300], ['Drain water from the roof', 143900]] as const
    const sums = rows.map(([label, cents]): [string, number] => [label, Math.round(cents * (1 + (year - 2020) * 0.031)) + between(`${key}${label}`, 0, 9900)])
    const total = sums.reduce((sum, [, cents]) => sum + cents, 0)
    const advance = Math.floor(total / 1200 / 25) * 25 * 1200
    return { subject: `Statement of charges ${year - 1}, cold hall Ostertor`, body: [`Below is the statement of charges for the cold hall Ostertor from 1 January to 31 December ${year - 1}. Your share by floor area is 62.4 per cent; the amounts are your share.`], table: { head: ['Charge', 'EUR'], rows: [...sums.map(([label, cents]) => [label, printMoney(cents)]), ['Total', printMoney(total)], [`Paid in advance, 12 x ${printMoney(advance / 12)}`, printMoney(advance)], ['Still to pay', printMoney(total - advance)]] }, after: ['Please pay the rest within 30 days. The receipts can be seen in our office until the end of the year.'], signature: ['Adelheid Tessmer', 'General partner'] } satisfies Content
  },
  roadworks: ({ date }) => ({ subject: 'Road works on Containerkai', body: [`From ${printDay(plusDays(date, 13))} the road on Containerkai is renewed. For about five weeks lorries reach the cold quay only by Kaiplatz and the old lock bridge (40 tonnes, 4.10 metres high).`, 'Please tell your forwarders. Berth 7 can be used all the time.'], signature: ['Enno Fooken', 'Harbour master'] }),
  pallets: ({ date, year, key }) => {
    const month = parts(date)[1]
    const half = month <= 3 ? `31 December ${year - 1}` : month <= 9 ? `30 June ${year}` : `31 December ${year}`
    const [out, back] = [between(key, 2100, 2600), between(`${key}b`, 2040, 2590)]
    return { subject: `Pallet balance on ${half}`, body: [`We have counted ${printNumber(out)} pallets out and ${printNumber(back)} back. The balance is ${printNumber(Math.abs(out - back))} pallets ${out > back ? 'in our favour' : 'in your favour'}.`, 'If your count is a different one, please send us your list within two weeks. Otherwise the balance is carried forward.'], signature: ['Ture Norvik', 'Management'] }
  },
  alarm: ({ date }) => ({ subject: `Alarm of ${printDay(plusDays(date, -1))}, report`, salutation: ines, body: ['At 02:41 the temperature alarm of hall 2 reached our control room. The guard was on site at 02:58 and found door 3 open by a hand\u2019s width: a strap had been caught in the seal.', 'He closed the door at 03:02. At 03:35 the room was back in its range. Nobody was in the building.', 'Our proposal: a contact on door 3 that reports after five minutes, not after thirty.'], signature: ['Gesa Lüdemann', 'Owner'] }),
  tax: ({ year }) => ({ subject: `Documents for the annual accounts ${year - 1}`, salutation: ines, body: [`For the accounts of ${year - 1} I still need: the bank statements of December, the list of open items on 31 December, the inventory of the oil room, and the new loan contract if there is one.`, 'If they reach me by the end of the month, the draft is on your table in the first week of May.'], signature: ['Dr. Pauline Hartig', 'Tax adviser'] }),
  more: ({ year, key, signer }) => ({ subject: 'More places before Christmas', body: [`From the middle of October until the end of ${year} we need ${between(key, 4, 12) * 10} pallet places more than agreed. Can you offer them at the same temperature, if possible in the same hall?`, 'We need your answer within ten days, otherwise we have to ask elsewhere.'], signature: signer }),
  yard: () => ({ subject: 'Way across the yard', body: ['During the harvest my tractors need the yard gate between six and nine in the evening. Last year a lorry of yours stood there twice, and I had to wait with a full trailer.', 'Please tell the drivers to use the north gate, as we agreed.'], signature: ['Hinrich Grotjahn', ''] }),
  menu: ({ date }) => ({ subject: 'Your summer party on 12 June', salutation: ines, body: [`Here is our proposal of ${printDay(date)} for 64 people in the yard at Nordhafen: smoked mackerel with potato salad, vegetable skewers with herb curd, beef from the grill, bread, and red fruit jelly with vanilla sauce.`, 'The price is 27.50 EUR for each person, with tables, plates and two people of ours until 22:00. Drinks go by what is used.', 'We need your answer by Friday.'], signature: ['Dirk Stellwagen', 'Owner'] }),
  waterReport: () => ({ ours: true, subject: 'Water damage Ostertor, first report', body: ['In the night of 14 June 2020 the roof drain over the machine room at Ostertor was blocked by leaves. About 9 cubic metres of rain water came through the ceiling and into the switch cabinet of the plant.', 'The compressors stood still for 11 hours. Hall 1 rose to \u221216 \u00b0C. 212 pallets of two customers were moved to Nordhafen on the same day; 38 pallets could not be saved.', 'We estimate the damage at 61,400.00 EUR: goods 34,900.00, switch cabinet 18,200.00, transport and work 8,300.00. Photos and the temperature log are enclosed. We ask you to send your assessor.'], signature: ['Marta Wieczorek', 'Managing director'], enclosures: '14 photos, temperature log of 14 June 2020' }),
  waterAnswer: () => ({ subject: 'Your water damage of 14 June 2020, claim HM-20-40718', body: ['We have received your report. The damage to the switch cabinet and the goods is covered by your policy.', 'Whether the landlord has to answer for the roof drain is still open. Until that is settled we pay 40,000.00 EUR in advance.', 'Please keep all papers and the damaged parts until we tell you in writing that the claim is closed.'], signature: ['Halvor Steen', 'Claims'] }),
} satisfies Record<string, Theme>
export type ThemeName = keyof typeof themes
const signerOf = (partner: Id): [string, string] => signers[partner] ?? [partnerOf(partner).name, '']

/** `prices:harkemper:2026-10-14` */
export function letter(key: string): Sheet[] {
  const [theme, partner, date] = key.split(':') as [ThemeName, Id, Day]
  const other = partnerOf(partner)
  const content: Content = themes[theme]({ date, year: parts(date)[0], key, signer: signerOf(partner) })
  const own = content.ours === true
  const para = (text: string, index: number, all: string): { id: string; text: string } => ({ id: `${all}-${index + 1}`, text })
  return [{
    kind: 'letter', from: own ? 'velbrink' : partner, date,
    to: own ? [other.name, ...other.address] : [company.name, ...company.address],
    facts: own || other.customerNumber === undefined ? [] : [{ id: 'customer', label: 'Customer no.', text: other.customerNumber }],
    subject: { id: 'subject', text: content.subject }, salutation: content.salutation ?? 'Dear Sir or Madam,',
    body: content.body.map((text, index) => para(text, index, 'text')),
    ...(content.table ? { table: { head: content.table.head, rows: content.table.rows.map((cells, index) => ({ id: `row-${index + 1}`, cells })) } } : {}),
    ...(content.after ? { after: content.after.map((text, index) => para(text, index, 'after')) } : {}),
    closing: 'Yours sincerely,', signature: { name: content.signature[0], role: content.signature[1] },
    ...(content.enclosures ? { enclosures: content.enclosures } : {}),
  } satisfies LetterSheet]
}
/** What a letter is called in a list. */
export const letterTitle = (theme: ThemeName, partner: Id, date: Day): string => {
  const { subject } = themes[theme]({ date, year: parts(date)[0], signer: signerOf(partner), key: `${theme}:${partner}:${date}` }) as Content
  return subject.includes(String(parts(date)[0])) || subject.length > 40 ? subject : `${subject}, ${monthName(parts(date)[1])} ${parts(date)[0]}`
}
