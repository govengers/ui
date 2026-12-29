// What a planned run does, stage by stage, and how it ends. The first stage is what one reads while it
// begins; `share` is its part of the time the whole run takes.
import type { Cents, Id, Moment, State } from '../model'
import { addDays, minute, nov } from '../rules/time'
import { share } from '../rules/share'
import { clock, count, date, euros } from '../rules/words'
import { atRisk, saturday, windLimit } from './saturday'

export interface Stage {
  /** The line of the plan. */
  text: string
  doing: string
  done: string
  back: string
  cents: Cents
  share: number
  /** The tool it cannot be done without, and what it is about in money: the right to it decides whether it asks first. */
  needs?: Id
  amounts?: readonly Cents[]
}
export interface Programme { title: string; stages: Stage[]; line: string; results: number }
interface Asked { state: State; at: Moment; /** Somebody pressed Start now; it looks at what has come in since. */ byHand: boolean }

/** What the invoices of a morning come to, none of them dear. */
const morning = share(5430618, Array.from({ length: 28 }, (_, n) => 3 + ((n * 7) % 11)))
/** The sailings to Tarnholm that take trailers, with the declarations of a working day. */
const freight: Record<string, number> = { '07:05': 9, '13:20': 12, '16:30': 8 }

export const programmes: Record<Id, (asked: Asked) => Programme> = {
  'S-1': ({ at, byHand }) => {
    const amounts = byHand ? [61240, 118420, 38800] : morning
    const invoices = amounts.length
    return {
      title: byHand ? 'Match the invoices that came in since 09:30' : `Match ${invoices} supplier invoices of ${date(addDays(at, -1))}`,
      stages: [
        { text: 'Read the invoices', doing: `Reading ${invoices} invoices`, done: `Read ${invoices} invoices`, back: `${invoices} invoices, ${euros(amounts.reduce((sum, amount) => sum + amount, 0))} in all.`, cents: byHand ? 4 : 36, share: 0.1 },
        { text: 'Compare them with orders and deliveries', doing: 'Comparing them with orders and deliveries', done: 'Compared them with orders and deliveries', back: `All ${invoices} agree within €5.00.`, cents: byHand ? 21 : 212, share: 0.8, needs: 'read' },
        { text: 'Release what agrees', doing: `Releasing ${invoices} invoices`, done: `Released ${invoices} invoices`, back: 'They go out with the next payments on Friday, 15:00.', cents: 3, share: 0.1, needs: 'match', amounts },
      ],
      line: `${invoices} of ${invoices} matched and released`, results: invoices,
    }
  },
  'S-2': ({ state, at, byHand }) => {
    const slow = state.requests.some((request) => request.body.kind === 'restart' && request.state !== 'approved') || state.runs.some(({ id, state: now }) => id === 'R-2421' && now === 'working')
    if (byHand) return {
      title: 'Is the booking site well?',
      stages: [
        { text: 'Measure the three servers', doing: 'Measuring the three servers', done: 'Measured the three servers', back: slow ? 'Servers 1 and 3 answer in 0.4 s, server 2 in 6.8 s.' : 'All three answer in 0.4 s.', cents: 2, share: 0.6, needs: 'compare' },
        { text: 'Try a booking', doing: 'Trying a booking', done: 'Tried a booking and took it back', back: slow ? 'It went through in 9 s.' : 'It went through in 2 s.', cents: 3, share: 0.4 },
      ],
      line: slow ? 'Server 2 is slow, the two others are well' : 'All three servers answer in 0.4 s', results: 0,
    }
    return {
      title: `Night of ${date(at)}`,
      stages: [
        { text: 'Watch the booking site', doing: 'Watching the booking site', done: 'Watched the booking site', back: '600 measurements, the slowest answer took 1.3 s.', cents: 226, share: 0.98, needs: 'logs' },
        { text: 'Write down the night', doing: 'Writing down the night', done: 'Wrote down the night', back: '4 alerts between 02:10 and 02:25, all from the nightly backup.', cents: 12, share: 0.02 },
      ],
      line: '4 alerts, one cause: the nightly backup', results: 4,
    }
  },
  'S-3': () => ({
    title: 'Weekly updates, 5 packages',
    stages: [
      { text: 'Look for new versions', doing: 'Looking for new versions', done: 'Looked for new versions', back: '5 packages have a newer one, none changes how it is used.', cents: 41, share: 0.1 },
      { text: 'Update them one by one', doing: 'Updating 5 packages', done: 'Updated 5 packages', back: 'Each in a commit of its own.', cents: 168, share: 0.5, needs: 'code' },
      { text: 'Run all tests', doing: 'Running all tests', done: 'Ran all tests', back: '224 of 224 passed.', cents: 93, share: 0.3, needs: 'tests' },
      { text: 'Merge the change', doing: 'Merging the change', done: 'Merged the change', back: 'It goes live with the next version on Tuesday.', cents: 4, share: 0.1, needs: 'merge' },
    ],
    line: 'Merged, all tests passed', results: 1,
  }),
  'S-4': ({ state, at }) => {
    // The next one a lorry can still catch.
    const sailing = Object.keys(freight).find((time) => time >= clock(at + 25 * minute)) ?? '07:05'
    const all = freight[sailing]!
    // The scan nobody has settled yet is still cut.
    const cut = sailing === '13:20' ? state.requests.find(({ body, state: now }) => body.kind === 'scan' && now === 'pending')?.body : undefined
    const trailer = cut?.kind === 'scan' ? cut.trailer : undefined
    return {
      title: `${sailing} to Tarnholm: ${count(all, ['declaration', 'declarations'])}`,
      stages: [
        { text: 'Read the list', doing: `Reading the list for the ${sailing}`, done: `Read the list for the ${sailing}`, back: `${all} trailers and vans.`, cents: 2, share: 0.1 },
        { text: 'Check every declaration', doing: `Checking ${all} declarations`, done: `Checked ${all} declarations`, back: trailer === undefined ? 'Weights, dangerous goods and signatures are there.' : `${all - 1} complete. The scan of ${trailer} is still cut.`, cents: 21, share: 0.8, needs: 'read' },
        { text: 'Tell the loading master', doing: 'Telling the loading master', done: 'Told the loading master', back: 'Hanne Birk has the list.', cents: 1, share: 0.1 },
      ],
      line: trailer === undefined ? `All ${all} complete` : `${all - 1} complete, the scan of ${trailer} is still cut`, results: trailer === undefined ? all : all - 1,
    }
  },
  'S-5': ({ at }) => {
    // The forecast of one Saturday; the days after it are calm.
    const storm = at < nov(21, '16:30')
    return {
      title: 'Sailings at risk in the next 7 days',
      stages: [
        { text: 'Read the forecast', doing: 'Reading the wind forecast', done: 'Read the wind forecast', back: storm ? `Up to ${Math.max(...saturday.map(({ wind }) => wind))} m/s at Tarnholm on Saturday.` : 'Below 13 m/s on every day.', cents: 7, share: 0.2, needs: 'read' },
        { text: 'Compare it with the timetable', doing: 'Comparing it with 118 sailings', done: 'Compared it with 118 sailings', back: storm ? `${atRisk.map(({ sailing }) => sailing).join(', ')} at ${windLimit} m/s or more.` : `Ships berth up to ${windLimit} m/s, none comes near it.`, cents: 19, share: 0.5 },
        { text: 'Write the list', doing: 'Writing the list', done: 'Wrote the list', back: '', cents: 8, share: 0.3 },
      ],
      line: storm ? `Saturday: ${atRisk.length} sailings at ${windLimit} m/s or more` : 'No sailing at risk', results: 1,
    }
  },
  'S-6': () => ({
    title: 'Sailings cancelled since 09:00',
    stages: [
      { text: 'Look for cancelled sailings', doing: 'Looking for cancelled sailings', done: 'Looked for cancelled sailings', back: 'None since 18 Nov, 17:40.', cents: 2, share: 0.6, needs: 'read' },
      { text: 'Look for guests without a refund', doing: 'Looking for guests without a refund', done: 'Looked for guests without a refund', back: 'Every guest of the five sailings of 18 Nov is in a run.', cents: 3, share: 0.4, needs: 'read' },
    ],
    line: 'Nothing new to pay back', results: 0,
  }),
  'S-7': ({ state }) => ({
    title: 'Read the manuals again',
    stages: [
      { text: 'Look for new versions', doing: 'Looking for new versions', done: 'Looked for new versions', back: count(state.sources.length, ['source', 'sources']), cents: 1, share: 0.2 },
      { text: 'Read what has changed', doing: 'Reading what has changed', done: 'Read what has changed', back: 'One table in the winter timetable: Christmas.', cents: 9, share: 0.8 },
    ],
    line: 'One change: the Christmas timetable', results: 0,
  }),
  'S-8': () => ({
    title: 'What guests wrote this week',
    stages: [
      { text: 'Read the reviews', doing: 'Reading 34 reviews', done: 'Read 34 reviews', back: '4.3 of 5 on average, 4.4 the week before.', cents: 5, share: 0.7, needs: 'read' },
      { text: 'Sum them up', doing: 'Summing them up', done: 'Summed them up', back: 'Liked: the crew. Missed: hot food after 18:00.', cents: 3, share: 0.3 },
    ],
    line: '34 reviews, 4.3 of 5; 6 miss hot food after 18:00', results: 1,
  }),
}
