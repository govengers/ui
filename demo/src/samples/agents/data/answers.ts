// What the agents know, one entry per question. A question is matched by its words, the first entry whose
// words all occur wins; `by` says whose answer it is. Whatever moves while the application runs is asked of
// the state, so an answer never says what is no longer true.
import type { Cents, Cite, Id, Run, State, Writing } from '../model'
import { brandtTable, rowOf, wordsIn } from '../rules/documents'
import { fareOf } from '../rules/fares'
import { isWorking } from '../rules/runs'
import { get } from '../rules/tables'
import { count, euros, refunds } from '../rules/words'
import { notice, noticeTitle } from './notice'
import { atRisk, averageFull, brandt, extraSailing, free, fuel, october0705, riskSum, room, safe, safeSum, windLimit } from './saturday'
import { batteries, stormCites } from './threads'
import { cancelled } from './titles'

type Said<T> = T | ((state: State) => T)
export interface Answer {
  by: Id[]
  /** Every one of these has to occur; `a|b` is either. */
  words: string[]
  /** Its words are common ones: who asks somebody else is sent here only for one of these, too. */
  sure?: string
  steps: string[]
  text: Said<string>
  cites?: Cite[]
  /** A document of one conversation, which every other one gets written anew. */
  opens?: Id
  /** A document it writes along with the answer. */
  writes?: Writing
  next?: string[]
  /** It needs the booking system, which is busy until 09:46: how far it gets without it. */
  without?: string
  /** Or what it answers out of what it has counted before. */
  meanwhile?: Pick<Answer, 'steps' | 'text' | 'cites'>
}
export const saidOf = <T extends string>(said: Said<T>, state: State): T => (typeof said === 'function' ? said(state) : said)

const terms = (n: number, quote = 'Guests who take a later sailing within 48 hours get back only a difference in fare.'): Cite => ({ n, source: 'terms', quote })
const manual = (n: number, quote: string): Cite => ({ n, source: 'manual', quote })
const sailings = atRisk.map(({ sailing }) => sailing)
const spoken = (all: readonly string[]): string => all.join(', ').replace(/, ([^,]*)$/, ' and $1')
const paidThisMonth = (state: State): number => state.runs.filter((run) => run.agent === 'refunds').reduce((sum, run) => sum + run.results, 0)
const ofSaturday = `The ${spoken(sailings)}. The wind reaches ${windLimit} to ${Math.max(...atRisk.map(({ wind }) => wind))} m/s from the north-west [1], and ships do not berth at Tarnholm from ${windLimit} m/s [2].`
const costOfSunday = extraSailing.reduce((sum, { cents }) => sum + cents, 0)
const carAndDriver: Cents = fareOf({ adults: 1, cars: 1 })
const lastWeek = (state: State): Run[] => state.runs.filter((run) => run.agent === 'site' && run.results > 0 && new Date(run.startedAt).getDate() >= 9 && new Date(run.startedAt).getDate() <= 15)

export const answers: Answer[] = [
  // ---- Timetable planner ----
  {
    by: ['timetable'], words: ['write|notice|tell', 'guest'], steps: ['Read the table of the sailings at risk', 'Wrote the notice in English and German'],
    text: `The notice about Saturday is ready, ${wordsIn(notice)} words in English and German. The two other sailings have ${free('cars')} places for ${riskSum('cars')} cars, so it asks guests with a car to be quick. I cannot send it: a message to ${riskSum('bookings')} bookings needs your yes.`,
    writes: { document: null, title: noticeTitle, kind: 'notice', markdown: notice, what: 'The first one' }, next: ['Make it shorter', 'Add a phone number'],
  },
  {
    by: ['timetable'], words: ['fit|room|enough'], steps: ['Read the winter timetable', 'Counted the bookings of the 07:05 and the 19:40'],
    without: `The two ships of the ${spoken(safe.map(({ sailing }) => sailing))} carry ${room.guests} guests and ${room.cars} cars each [1].`,
    text: `The guests fit, the cars do not. The two ships of the ${spoken(safe.map(({ sailing }) => sailing))} carry ${room.guests} guests and ${room.cars} cars each [1]. ${safeSum('guests')} guests and ${safeSum('cars')} cars are booked on them already [2]. That leaves ${free('guests')} seats for ${riskSum('guests')} guests, and ${free('cars')} places for ${riskSum('cars')} cars. If everybody moves, ${riskSum('cars') - free('cars')} cars stay on the quay.`,
    cites: [{ n: 1, source: 'timetable', quote: `The Alma and the Birka carry ${room.guests} guests and ${room.cars} cars each.` }, { n: 2, source: 'bookings', quote: safe.map(({ sailing, bookings, guests, cars }) => rowOf(sailing, bookings, guests, cars)).join('\n') }],
    next: ['What does an extra sailing on Sunday cost?', 'Write to the guests'],
  },
  {
    by: ['timetable'], words: ['extra|cost', 'sunday|sailing'], steps: ['Read the winter timetable', 'Read the last invoices for fuel, crew and quays'],
    text: `${euros(costOfSunday)} for one ship there and back:\n\n${extraSailing.map(({ what, cents }) => `- ${what}: ${euros(cents)}`).join('\n')}\n\nA guest with a car pays ${euros(carAndDriver)}, so it takes ${Math.ceil(costOfSunday / carAndDriver)} of them.`,
  },
  {
    by: ['timetable'], words: ['risk|storm|cancel', 'saturday'], steps: ['Read the wind forecast', 'Read the operations manual, 4.2', 'Counted the bookings'], opens: 'D-1',
    text: `${ofSaturday} That concerns ${riskSum('bookings')} bookings with ${riskSum('guests')} guests [3].`,
    meanwhile: { steps: ['Read the wind forecast', 'Read the operations manual, 4.2', 'Read my table of 09:10'], text: `${ofSaturday} That concerns ${riskSum('bookings')} bookings with ${riskSum('guests')} guests, as I counted them at 09:10. The booking system does not answer now.`, cites: stormCites.slice(0, 2) },
    cites: stormCites, next: ['Write to the guests', 'Do they fit on the 07:05 and the 19:40?'],
  },
  {
    by: ['timetable'], words: ['sunday', 'and |about |risk|storm|cancel|sail|ship|wind|guest|car|book'], steps: ['Read the wind forecast', 'Read the winter timetable', 'Read the bookings'],
    text: 'I cannot say that yet. The forecast, the timetable and the bookings I have read are those of Saturday. The next forecast comes tomorrow at 06:00.', next: ['Which sailings are at risk on Saturday?', 'What does an extra sailing on Sunday cost?'],
  },
  {
    by: ['timetable', 'refunds'], words: ['18 nov|18.11|yesterday|wednesday'], sure: 'storm|cancel|sail', steps: ['Read the storm notice, R-2412'],
    text: `We cancelled ${cancelled.length} sailings at 14:38, with ${cancelled.reduce((sum, { bookings }) => sum + bookings, 0)} bookings. All guests were told by 14:44 and had until this morning, 09:00, to choose another sailing or their money.`,
  },
  {
    by: ['timetable'], words: ['full|07:05', 'october|full'], steps: ['Counted the bookings of October'],
    text: `${averageFull}% of the car deck on average. ${october0705[4]!.day} is the fullest day with ${october0705[4]!.full}%, ${october0705[5]!.day} the emptiest with ${october0705[5]!.full}% [1].`,
    cites: [{ n: 1, source: 'bookings', quote: `| Friday | ${october0705[4]!.full}% |\n| Saturday | ${october0705[5]!.full}% |` }],
  },
  {
    by: ['timetable'], words: ['crew'], steps: ['Read the winter timetable', 'Searched the operations manual'],
    text: 'The Alma sails the 10:10 and the 16:30, the Birka the 13:20 [1]. If all three are cancelled, both crews stay at Ormsund until the 19:40.\n\nNothing I read says what that does to their hours. Hanne Birk plans them.',
    cites: [{ n: 1, source: 'timetable', quote: '| 10:10 | 10:55 | Alma |\n| 13:20 | 14:05 | Birka |\n| 16:30 | 17:15 | Alma |' }],
  },
  { by: ['timetable'], words: ['22:40|christmas'], steps: ['Counted the tickets of 24 Dec in the last three years'], text: 'Few. 6 last year, 14 and 9 in the two years before, most of them from the late shift at Skerrin. The last bus from Tarnholm quay leaves at 23:35, and only the 22:40 or an earlier sailing reaches it.' },
  // ---- Refund clerk ----
  {
    by: ['refunds'], words: ['58213|erik|sand'], steps: ['Read booking 58213', 'Read the terms, section 7.3'],
    text: `Erik Sand moved to the 07:05 of today at 18:22 yesterday and checked in at 06:51 [1]. By the terms he gets back only a difference in fare [2], and both sailings cost ${euros(carAndDriver)}. So there is nothing to pay.`,
    cites: [{ n: 1, source: 'bookings', quote: '58213, Erik Sand: moved to 19 Nov 07:05 on 18 Nov at 18:22. Checked in 06:51.' }, terms(2)],
  },
  { by: ['refunds'], words: ['school|58225'], steps: ['Read booking 58225'], text: `Three teachers and eighteen children, ${euros(fareOf({ adults: 3, children: 18 }))}. The school paid by transfer on 3 Nov and has not booked another sailing.` },
  {
    by: ['refunds'], words: ['agnes|ryd|dog'], steps: ['Read booking 58214', 'Read the terms, section 7.3'],
    text: (state) => {
      const { body, state: now } = get(state, 'requests', 'A-322')
      const paid = body.kind === 'payments' && now === 'approved'
      return `She gets all of it. Agnes Ryd travelled with a dog: ${euros(fareOf({ adults: 1 }))} for her and ${euros(fareOf({ dogs: 1 }))} for the dog, ${euros(fareOf({ adults: 1, dogs: 1 }))} in all [1]. ${paid ? 'You approved it with the refunds of the 15:10.' : 'It waits for your yes with the other refunds of the 15:10.'}`
    },
    cites: [terms(1, 'Guests who do not travel get the full fare back.')],
  },
  {
    by: ['refunds'], words: ['refund', 'open|october'], steps: ['Read the payments since 1 Oct'],
    text: (state) => {
      const open = state.runs.filter((run) => run.agent === 'refunds' && (run.state === 'yours' || isWorking(run)))
      return `None from October, the last one was paid on 31 Oct. ${open.length === 0 ? 'Of the storm on Wednesday nothing is open any more.' : `Open are those of the storm on Wednesday:\n\n${open.map((run) => `- ${run.title}: ${run.line.charAt(0).toLowerCase()}${run.line.slice(1)}`).join('\n')}`}`
    },
  },
  { by: ['refunds'], words: ['how long|when|arrive', 'refund|money|arrive'], steps: ['Read the payments of November'], text: (state) => `Two working days by card, one by transfer. That is what the ${count(paidThisMonth(state), refunds)} of this month took.` },
  { by: ['refunds', 'handbook'], words: ['refund|terms|money back|fare'], steps: ['Read the terms, section 7'], text: 'Who does not travel gets the full fare back [1]. Who takes a later sailing within 48 hours gets back only a difference in fare [2]. Taxis and hotels are not paid.', cites: [terms(1, 'Guests who do not travel get the full fare back.'), terms(2)] },
  // ---- Invoice matcher ----
  { by: ['invoices'], words: ['fuel|nordkai|diesel'], steps: ['Read 9 invoices of Nordkai Marine Fuel'], opens: 'D-2', text: `From €${fuel[0]!.price} in August to €${fuel.at(-1)!.price} per litre in November, ${((fuel.at(-1)!.price / fuel[0]!.price - 1) * 100).toFixed(1)}% more. The invoice of November waits on the Desk: it is €483.00 over its order.` },
  {
    by: ['invoices'], words: ['brandt', 'pay|paid|year'], steps: ['Read the payments of 2026', 'Wrote the list'],
    text: `${euros(brandt.reduce((sum, { cents }) => sum + cents, 0))} for ${brandt.length} invoices. The dearest was ${brandt[2]!.what.charAt(0).toLowerCase()}${brandt[2]!.what.slice(1)}, ${euros(brandt[2]!.cents)}. Their next one waits until somebody has confirmed the new bank account.`,
    writes: { document: null, title: 'Brandt Lift Service, paid in 2026', kind: 'text', markdown: brandtTable(), what: 'The first one' },
  },
  { by: ['invoices'], words: ['brandt|account'], steps: ['Compared the letter with the 14 before it'], text: (state) => {
    // The digits of the new account are for the one who hears them on the phone, not for whoever asks here.
    const { body, state: now } = get(state, 'requests', 'A-318')
    const said = body.kind === 'account' ? body.call?.said : undefined
    return `The letter of 17 Nov names an account at another bank. The signature differs from the 14 letters before. ${said ? `On the phone they said: "${said}"` : 'Nobody has called them yet.'}${now === 'pending' ? ' The request is on the Desk.' : ''}`
  } },
  { by: ['invoices'], words: ['older|overdue|30 days'], steps: ['Read the open invoices'], text: 'None. The oldest open one is invoice 88417 of Nordkai Marine Fuel, from 17 Nov.' },
  {
    by: ['invoices'], words: ['invoice'], steps: ['Read the open invoices'],
    text: (state) => {
      const [before, today] = [get(state, 'runs', 'R-2410'), get(state, 'runs', 'R-2420')]
      return `Of 17 Nov: ${before.line.charAt(0).toLowerCase()}${before.line.slice(1)}. Of 18 Nov: ${isWorking(today) ? `${today.results} of 31 are matched, I am at the others` : 'all 31 are matched and released'}.`
    },
  },
  // ---- Freight checker and Handbook ----
  {
    by: ['freight'], words: ['trailer', 'batter'], steps: ['Read 263 declarations of November', 'Read the operations manual, 7.4'],
    text: 'Three. SK 1182 on 4 Nov with 12 kg, TN 2208 on 11 Nov with 26 kg and TN 3017 on 16 Nov with 9 kg. All had a declaration and were under 30 kg [1].', cites: [manual(1, 'Up to 30 kg per vehicle are allowed with a declaration.')],
  },
  { by: ['freight'], words: ['signature'], steps: ['Read 263 declarations of November'], text: 'Lindqvist Haulage: 5 of their 38 came without a signature at first. All others together had 3.' },
  {
    by: ['freight'], words: ['13:20|missing|declaration'], sure: 'missing|declaration|trailer', steps: ['Read the list of the 13:20'],
    text: (state) => {
      const run = get(state, 'runs', 'R-2417')
      return run.state === 'stuck' ? 'The declaration of trailer TN 4471, Lindqvist Haulage. The scan is cut below the weight, so contents and signature are missing. The other 11 are complete.' : `Of trailer TN 4471: ${run.line.charAt(0).toLowerCase()}${run.line.slice(1)}. The other 11 are complete.`
    },
  },
  { by: ['handbook', 'freight'], words: ['batter|lithium|electric'], ...batteries },
  { by: ['handbook', 'timetable'], words: ['wind|limit|skerrin'], steps: ['Read the operations manual, 4.2'], text: `From ${windLimit} m/s at Tarnholm, between west and north [1]. At Skerrin the limit is 19 m/s from any direction [2]. Veddo has none of its own.`, cites: [manual(1, 'Ships do not berth at Tarnholm quay from 17 m/s mean wind between west and north.'), manual(2, 'At Skerrin the limit is 19 m/s from any direction.')] },
  { by: ['handbook'], words: ['ticket|board'], steps: ['Read the operations manual, 2.1'], text: 'Children under four, guide dogs and the crews of our other ships [1]. Everybody else buys a ticket on board, at the same fare [2].', cites: [manual(1, 'Children under four, guide dogs and the crews of our other ships board without a ticket.'), manual(2, 'Everybody else buys one on board, at the same fare.')] },
  { by: ['handbook'], words: ['ramp|veddo|blocked'], steps: ['Read the operations manual, 9.1'], text: 'Wait up to 20 minutes, then sail on; vehicles leave at the next quay [1]. Foot passengers leave by the side door. Operations calls the harbour master [2].', cites: [manual(1, 'the ship waits up to 20 minutes. After that it sails on, and vehicles leave at the next quay.'), manual(2, 'Operations calls the harbour master and writes to the guests of the next sailing.')] },
  // ---- Site mechanic and Night watch ----
  { by: ['site'], words: ['calendar|twice|31 oct'], steps: ['Read R-2413'], text: 'To come to the next day the calendar added 24 hours. On 31 Oct 2027 the clocks go back and that day has 25, so 24 hours later it was still the 31st. Now it counts days, not hours. Six new tests cover both changes of the clock.' },
  {
    by: ['site'], words: ['guests'], sure: 'change|site|payment', steps: ['Read the changes of R-2419'],
    text: (state) => `Nothing they see. Cards and transfers work as before. ${get(state, 'runs', 'R-2419').state === 'working' ? 'I try a payment on the test site before I ask for a review.' : 'On the test site I paid €76.10 with the test card and got €14.80 of it back.'}`,
  },
  { by: ['site'], words: ['checkout|random'], steps: ['Read R-2334 and the change after it'], text: 'It no longer does. The test pressed Pay before the voucher field had loaded. Since 12 Nov it waits for that field, and it has not failed at random again.' },
  {
    by: ['site'], words: ['package|library|out of date'], steps: ['Read the list of packages'],
    text: (state) => { const run = get(state, 'runs', 'R-2419'); return `One, the payment library. I am bringing it from 7.9 to 8.3 in R-2419: ${run.line.charAt(0).toLowerCase()}${run.line.slice(1)}${run.progress ? `, ${run.progress.done} of ${run.progress.of}` : ''}. The six others came up to date at 02:47 today.` },
  },
  { by: ['site'], words: ['last week|changed on the site'], steps: ['Read my runs from 9 to 15 Nov'], text: (state) => `${lastWeek(state).length} changes from 9 to 15 Nov:\n\n${lastWeek(state).map((run) => `- ${run.title}`).join('\n')}` },
  { by: ['night'], words: ['woke|sunday'], sure: 'woke|alert|payment|bank', steps: ['Read the log of the night to 15 Nov'], text: 'My call at 03:12 on Sunday. Payments answered late for 22 minutes, a fault at the bank. It ended by itself at 03:34, and Jonas had nothing to repair.' },
  { by: ['night'], words: ['lost|bookings'], sure: 'lost|payment', steps: ['Compared the bookings with the payments of last night'], text: 'None. There were 23 alerts with two causes, wind on the mast at Veddo and one long query. Every payment between 20:00 and 06:00 has its booking.' },
  {
    by: ['night'], words: ['restart|server'], steps: ['Read the restarts of November'],
    text: (state) => {
      const { used } = get(state, 'agents', 'night').tools.find((tool) => tool.id === 'restart')!
      const asks = state.requests.some((request) => request.body.kind === 'restart' && request.state === 'pending')
      return `${used} times, always with a yes before it. ${asks ? 'It is slow again right now: a request for the next restart waits on the Desk.' : 'I compare the three servers whenever the site answers slowly.'}`
    },
  },
]

/** What one would ask about a run that waits for an answer: ready to press, and each one is known. */
export const questionsAbout: Record<Id, string[]> = {
  'R-2410': ['How did the price of our fuel move since August?', 'What did we pay Brandt Lift Service this year?'],
  'R-2411': ['How many take the 22:40 on Christmas Eve?'],
  'R-2413': ['Why did the calendar show a day twice?'],
  'R-2417': ['What is missing on the declaration?'],
  'R-2418': ['Why is 58213 on the list?', 'What about Tarnholm School?'],
  'R-2419': ['What changes for our guests?'],
  'R-2421': ['How often was a server restarted this month?'],
}
