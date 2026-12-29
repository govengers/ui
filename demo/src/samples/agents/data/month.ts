// The runs of November before the ones on screen, R-2181 to R-2408: who ran when follows the schedules,
// what each cost is cut out of the day's amount (data/spent.ts), what came out of it out of the month's.
import type { Cents, Id, Run } from '../model'
import { share } from '../rules/share'
import { hour, minute, nov, second } from '../rules/time'
import { spent } from './spent'
import { loopRun } from './loop'
import { cancelledBecause, causes, daysOff, questions, siteWork } from './titles'

/** All of this month's results until 09:42, by agent; the runs on screen bring theirs along (data/today.ts). */
const resultsBefore: Record<Id, number> = { refunds: 62, invoices: 334, timetable: 8, site: 16, night: 389, freight: 243, handbook: 147, reviews: 1 }

interface Plan { day: number; time: string; minutes: number; cents?: Cents; weight?: number; title?: string; by?: Id; from?: Run['from']; makesNothing?: boolean }
const days = Array.from({ length: 17 }, (_, at) => at + 1)
const workdays = days.filter((day) => !daysOff.has(day))
const clock = (minutes: number): string => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

/** How many questions a day brought: as many as fit its amount, R-2334 being the 154th run of the month. */
function handbookDays(): Plan[] {
  const amounts = spent['handbook']!
  const early = share(66, amounts.slice(0, 11))
  const late = share(23, amounts.slice(12, 17))
  const at = (day: number, count: number): Plan[] => Array.from({ length: count }, (_, n) => ({ day, time: clock(400 + Math.round((n * 810) / count) + ((day * 7 + n * 13) % 29)), minutes: 1, from: 'person', weight: 3 + ((day * 5 + n * 3) % 4) }))
  const fixed = (day: number, ...times: string[]): Plan[] => times.map((time, n) => ({ day, time, minutes: 1, from: 'person', weight: 3 + (n % 3) }))
  return [
    ...early.flatMap((count, day) => at(day + 1, count)),
    ...fixed(12, '07:05', '08:51', '10:20', '13:42', '16:05', '19:26'),
    ...late.flatMap((count, day) => at(day + 13, count)),
    ...fixed(18, '06:04', '06:31', '07:12', '07:55', '08:20', '08:47'),
  ]
}

const plans: Record<Id, Plan[]> = {
  refunds: [...days.map((day) => ({ day, time: '10:40', minutes: 6, from: 'event' as const })), { day: 18, time: '08:05', minutes: 5, from: 'event' }],
  invoices: workdays.map((day) => ({ day, time: '09:30', minutes: 34 })),
  timetable: [2, 4, 9, 11, 16].map((day) => ({ day, time: '11:00', minutes: 26 })),
  night: [
    ...days.map((day) => ({ day, time: '20:00', minutes: 600, weight: 5 })),
    { day: 3, time: '13:12', minutes: 9, weight: 1, from: 'event' }, { day: 8, time: '04:26', minutes: 14, weight: 2, from: 'event' },
    { day: 12, time: '16:40', minutes: 11, weight: 1, from: 'event' }, { day: 16, time: '10:05', minutes: 7, weight: 1, from: 'event' },
  ],
  freight: [
    ...days.flatMap((day) => [{ day, time: '06:20', minutes: 4, weight: 3 }, { day, time: '08:40', minutes: 6, weight: 4 }, { day, time: '15:10', minutes: 5, weight: 3 }]),
    // The 15:10 of the 18th did not sail.
    { day: 18, time: '06:20', minutes: 4, weight: 3 }, { day: 18, time: '08:40', minutes: 6, weight: 4 },
  ],
  handbook: handbookDays(),
  reviews: [{ day: 6, time: '16:00', minutes: 12 }],
  site: siteWork,
}

function lineOf(agent: Id, results: number, by: string | null, lasted: number, seed: number): string {
  if (agent === 'refunds') return results === 0 ? 'Nothing to pay, all guests travelled later' : `${results} paid, ${results} guests written to`
  if (agent === 'invoices') return `${results} matched and released`
  if (agent === 'timetable') return results > 1 ? `${results} drafts, all taken` : 'Draft taken'
  if (agent === 'night') return lasted < hour ? `Cause found in ${lasted / minute} minutes` : `${results} alerts, ${1 + (seed % 3)} ${seed % 3 === 0 ? 'cause' : 'causes'}`
  if (agent === 'freight') return results === 1 ? 'Complete' : `All ${results} complete`
  if (agent === 'handbook') return `Answered ${by} in ${lasted / second} s`
  return results === 0 ? 'Nothing changed' : agent === 'site' ? 'Merged' : 'Summary sent to Oskar Lind'
}
function titleOf(agent: Id, { day, time, title }: Plan, results: number, turn: number): string {
  if (title !== undefined) return title
  const date = (of: number): string => `${of} Nov`
  if (agent === 'refunds') return `${cancelledBecause[turn % cancelledBecause.length]}: ${results} ${results === 1 ? 'booking' : 'bookings'}`
  if (agent === 'invoices') return `Match ${results} supplier invoices of ${day === 2 ? '30 Oct' : date(daysOff.has(day - 1) ? day - 3 : day - 1)}`
  if (agent === 'timetable') return `Sailings at risk from ${date(day)} to ${date(day + 6)}`
  if (agent === 'night') return time === '20:00' ? `Night of ${date(day)}: ${results} alerts` : causes[turn % causes.length]!
  if (agent === 'freight') return `${{ '06:20': '07:05', '08:40': '13:20', '15:10': '17:40' }[time]} to Tarnholm: ${results} ${results === 1 ? 'declaration' : 'declarations'}`
  if (agent === 'handbook') return questions[turn % questions.length]!
  return 'What guests wrote from 31 Oct to 6 Nov'
}

const colleagues = ['oskar', 'hanne', 'jonas', 'priya', 'hanne', 'oskar', 'maren', 'oskar']
const names: Record<Id, string> = { oskar: 'Oskar Lind', hanne: 'Hanne Birk', jonas: 'Jonas Eide', priya: 'Priya Raman', maren: 'Maren Toft' }
/** Which version was live that day. */
const versionOf = (agent: Id, day: number): number => ({ refunds: day < 2 ? 12 : 14, invoices: day < 7 ? 8 : 9, timetable: day < 3 ? 5 : 6, site: day < 4 ? 20 : day < 13 ? 21 : 22, night: day < 9 ? 10 : 11, freight: day < 6 ? 7 : 8, handbook: day < 5 ? 4 : 5, reviews: 3 })[agent]!

/** The month before the runs of `today`, whose part of a day's amount is theirs. */
export function month(today: readonly Run[]): Run[] {
  const runs = Object.entries(plans).flatMap(([agent, plan]) => {
    const amounts = new Map<Plan, Cents>()
    for (const day of new Set(plan.map((each) => each.day))) {
      const same = plan.filter((each) => each.day === day)
      const later = today.filter((run) => run.agent === agent && run.startedAt >= nov(day) && run.startedAt < nov(day + 1)).reduce((sum, run) => sum + run.cost, 0)
      const free = same.filter((each) => each.cents === undefined)
      const left = spent[agent]![day - 1]! - later - same.reduce((sum, each) => sum + (each.cents ?? 0), 0)
      const parts = share(left, free.map(({ weight = 1 }) => weight))
      for (const each of same) amounts.set(each, each.cents ?? parts[free.indexOf(each)]!)
    }
    const results = share(resultsBefore[agent]!, plan.map((each) => (each.makesNothing ? 0 : agent === 'site' ? 1 : amounts.get(each)!)))
    return plan.map((each, turn): Omit<Run, 'id'> => {
      const by = each.by ?? (agent === 'handbook' ? colleagues[turn % colleagues.length]! : null)
      const startedAt = nov(each.day, each.time)
      const endedAt = startedAt + each.minutes * minute - (each.minutes === 1 ? (30 + (turn % 20)) * 1000 : 0)
      return {
        agent, version: versionOf(agent, each.day), title: titleOf(agent, each, results[turn]!, turn), state: 'done',
        line: lineOf(agent, results[turn]!, by === null ? null : names[by]!, endedAt - startedAt, turn), progress: null,
        from: each.from ?? 'schedule', by, startedAt, since: endedAt, before: [{ state: 'working', from: startedAt }],
        cost: amounts.get(each)!, results: results[turn]!, plan: [], files: [], told: null, continues: null,
      }
    })
  })
  return runs
    .sort((left, right) => left.startedAt - right.startedAt)
    .map((run, at) => ({ id: `R-${2181 + at}`, ...run }))
    .map((run) => (run.title === 'Checkout test fails at random' ? stopped(run) : run.title === 'Checkout test waits for the voucher field' ? { ...run, continues: loopRun } : run))
}

/** R-2334, the one that cost €31.40: nobody had set a limit, and Jonas stopped it by hand. */
const stopped = (run: Run): Run => ({ ...run, state: 'stopped', since: run.startedAt + 3 * hour + 44 * minute, line: 'Stopped by Jonas Eide, the test still failed' })
