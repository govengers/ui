// The fifteen runs on screen at 09:42 on Thursday, 19 Nov 2026: five done, five working, five that wait for Maren.
import type { FileChange, Id, PlanStep, Run, RunState } from '../model'
import { changeOf } from '../rules/lines'
import { nov } from '../rules/time'
import { calendarFiles, paymentFiles, refundFirst } from './files'
import { cancelled } from './titles'

type Given = Pick<Run, 'id' | 'agent' | 'title' | 'line' | 'cost'> & {
  start: number
  state?: RunState
  /** When the present state began. */
  since: number
  /** Its steps; with a reason those it cannot do without. */
  plan?: (string | [text: string, needed: string])[]
  /** The step of the plan it is at; without it all are done. */
  at?: number
} & Partial<Pick<Run, 'progress' | 'from' | 'by' | 'results' | 'files'>>

const versions: Record<Id, number> = { refunds: 14, invoices: 9, timetable: 6, site: 22, night: 11, freight: 8, handbook: 5 }

function run({ start, state = 'done', since, plan = [], at = plan.length, ...given }: Given): Run {
  return {
    version: versions[given.agent]!, state, startedAt: start, since, progress: null, from: 'schedule', by: null, results: 0, files: [], told: null, continues: null,
    before: since === start ? [] : [{ state: 'working', from: start }],
    plan: plan.map((step, index): PlanStep => {
      const [text, needed] = typeof step === 'string' ? [step] : step
      return { id: `${given.id}/${index + 1}`, text, state: index < at ? 'done' : index === at && state !== 'done' ? 'doing' : 'open', ...(needed === undefined ? {} : { needed }) }
    }),
    ...given,
  }
}
const early = (time: string): number => nov(18, time)
const today = (time: string): number => nov(19, time)
export const changedFiles = (): FileChange[] => paymentFiles.map((file) => changeOf(file.name === refundFirst.name ? refundFirst : file))

const refundPlan: NonNullable<Given['plan']> = [
  'Find the bookings', ['Look for later bookings', 'By the terms, 7.3, who has travelled later gets nothing back.'], ['Work out each amount', 'It pays only what it has worked out.'],
  ['Pay', 'That is what the run is for. Stop ends it.'], 'Write to the guests',
]
export const runsOnScreen: Run[] = [
  run({ id: 'R-2409', agent: 'handbook', title: 'Wheelchair ramp at Veddo', start: early('09:12'), since: early('09:12:18'), line: 'Answered Oskar Lind in 18 s', cost: 4, results: 1, from: 'person', by: 'oskar' }),
  run({
    id: 'R-2410', agent: 'invoices', title: 'Match 27 supplier invoices of 17 Nov', start: early('09:30'), state: 'yours', since: early('10:14'), line: '25 matched, 2 wait for you', cost: 318, results: 25,
    plan: ['Read 27 invoices', 'Compare them with orders and deliveries', 'Release what agrees', 'Settle the open ones'], at: 3,
  }),
  run({
    id: 'R-2411', agent: 'timetable', title: 'Christmas timetable, 24 Dec to 6 Jan', start: early('11:00'), state: 'yours', since: early('11:52'), line: '41 of 42 sailings drafted, one question', cost: 126,
    plan: ['Read the last three years', 'Draft 42 sailings', 'Settle the 22:40 on Christmas Eve', ['Hand the draft over for printing', 'The printer waits for it until Monday, 23 Nov.']], at: 2,
  }),
  run({ id: 'R-2412', agent: 'timetable', title: `Storm notice, ${cancelled.length} sailings cancelled`, start: early('14:38'), since: early('14:44'), line: `${cancelled.reduce((sum, { bookings }) => sum + bookings, 0)} bookings told by e-mail and text message`, cost: 61, results: 1, from: 'person', by: 'maren' }),
  run({
    id: 'R-2413', agent: 'site', title: 'Calendar shows 31 Oct 2027 twice', start: early('16:20'), state: 'yours', since: early('17:31'), line: 'Fixed and tested, waits for a review', cost: 487, from: 'person', by: 'oskar',
    plan: ['Read the report', 'Find the cause', 'Change the calendar', 'Run all tests', 'Ask for a review', ['Merge', 'That is what the review was for.']], at: 5,
    files: calendarFiles.map(changeOf),
  }),
  run({ id: 'R-2414', agent: 'night', title: 'Night of 18 Nov: 23 alerts, 2 causes', start: early('20:00'), since: today('06:00'), line: 'Wind on the mast at Veddo and one long query', cost: 264, results: 23 }),
  run({ id: 'R-2415', agent: 'site', title: 'Weekly updates, 6 packages', start: today('02:00'), since: today('02:47'), line: 'Merged, all tests passed', cost: 412, results: 1 }),
  run({ id: 'R-2416', agent: 'freight', title: '07:05 to Tarnholm: 9 declarations', start: today('06:20'), since: today('06:24'), line: 'All 9 complete', cost: 31, results: 9 }),
  run({
    id: 'R-2417', agent: 'freight', title: '13:20 to Tarnholm: 12 declarations', start: today('08:40'), state: 'stuck', since: today('08:46'), line: 'The scan of TN 4471 is cut, 11 of 12 complete', cost: 44, results: 11,
    plan: ['Read the list', 'Check 12 declarations', ['Report to the quay', 'The quay loads only what it has heard of.']], at: 1,
  }),
  run({
    id: 'R-2418', agent: 'refunds', title: '15:10 to Tarnholm cancelled: 14 bookings', start: today('09:00'), state: 'yours', since: today('09:04'), line: 'Waits for your yes to 14 refunds', cost: 19, from: 'event',
    plan: refundPlan, at: 3,
  }),
  run({
    id: 'R-2419', agent: 'site', title: 'Update the payment library to 8.3', start: today('09:18'), state: 'working', since: today('09:18'), line: 'Running the checkout tests', progress: { done: 131, of: 218 }, cost: 193, from: 'person', by: 'jonas',
    plan: ['Read what changed', 'Find where it is used', 'Change the renamed calls', 'Run the unit tests', ['Run the checkout tests', 'It asks for a review only when all tests have passed.'], 'Try a payment on the test site', 'Write the change note', ['Ask for a review', 'By itself it merges only the weekly updates.']], at: 4,
    files: changedFiles(),
  }),
  run({
    id: 'R-2420', agent: 'invoices', title: 'Match 31 supplier invoices of 18 Nov', start: today('09:30'), state: 'working', since: today('09:30'), line: 'Comparing with orders', progress: { done: 22, of: 31 }, cost: 241, results: 22,
    plan: ['Read 31 invoices', ['Compare them with orders and deliveries', 'It releases nothing it has not compared.'], 'Release what agrees'], at: 1,
  }),
  run({
    id: 'R-2421', agent: 'night', title: 'Booking site answers slowly since 09:31', start: today('09:33'), state: 'working', since: today('09:33'), line: 'Comparing the three servers', cost: 38, from: 'event',
    plan: ['Read the alert', 'Look at the last change', ['Compare the servers', 'Without it the cause stays unknown.'], 'Remove the cause'], at: 2,
  }),
  run({
    id: 'R-2422', agent: 'refunds', title: '17:40 from Skerrin cancelled: 19 bookings', start: today('09:38'), state: 'waiting', since: today('09:38:12'), line: 'Booking system busy, next try 09:46', cost: 9, from: 'event',
    plan: refundPlan, at: 0,
  }),
  run({
    id: 'R-2423', agent: 'handbook', title: 'Lithium batteries on the car deck', start: today('09:41:18'), state: 'working', since: today('09:41:18'), line: 'Reading chapter 7 for Hanne Birk', cost: 2, from: 'person', by: 'hanne',
    plan: ['Read the question', 'Search the manuals', ['Answer', 'Hanne Birk waits for it.']], at: 1,
  }),
]
