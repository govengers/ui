// The numbers of Tillerway, added up from the rows a second time: what one view shows is what the others can only repeat.
import { describe, expect, test } from 'bun:test'
import { cases } from './data/cases'
import { calendarFiles, paymentFiles } from './data/files'
import { loopRun } from './data/loop'
import { checkoutTests } from './data/outputs'
import { october } from './data/people'
import { sections } from './data/questionCases'
import type { Working } from './model'
import { spent } from './data/spent'
import { startState } from './data/start'
import { atRisk, riskSum } from './data/saturday'
import { cancelled } from './data/titles'
import { amountOf, deskOf, invoiced, yourTurn } from './rules/desk'
import { fareOf, sumOf } from './rules/fares'
import { lanesOf } from './rules/fleet'
import { csvOf } from './costs/csv'
import { costsOf, ordinaryDay, reachedOn, standsOut, stoppedBy, strainOf } from './rules/costs'
import { changeOf } from './rules/lines'
import { outputOf } from './rules/outputs'
import { isWorking } from './rules/runs'
import { nextOf, plannedOf } from './rules/schedule'
import { get } from './rules/tables'
import { compare, liveResult, resultOf, verdictOf } from './rules/tests'
import { textOf } from './rules/texts'
import { addDays, nov, opening } from './rules/time'
import { centsOf, costOf } from './rules/tokens'
import { entriesOf } from './run/entries'
import { endedBy, findingOf, isKept, stepsOf, traceOf } from './rules/trace'

const state = startState(opening)
const sum = (all: readonly number[]): number => all.reduce((total, each) => total + each, 0)

describe('the runs of November', () => {
  test('are 243, counted up in the order they started', () => {
    expect(state.runs).toHaveLength(243)
    expect(state.runs.map((run) => run.id)).toEqual(Array.from({ length: 243 }, (_, at) => `R-${2181 + at}`))
    expect([...state.runs].sort((left, right) => left.startedAt - right.startedAt)).toEqual(state.runs)
    expect(get(state, 'runs', loopRun)).toMatchObject({ title: 'Checkout test fails at random', startedAt: nov(12, '11:08'), since: nov(12, '14:52'), cost: 3140 })
  })

  test('add up to what every agent spent on every day', () => {
    const costs = costsOf(state, opening)
    for (const { agent, days } of costs.agents) expect([agent.id, days]).toEqual([agent.id, [...spent[agent.id]!]])
    expect(costs.days).toEqual([359, 1259, 1542, 1176, 1589, 1326, 474, 329, 1433, 1476, 1460, 4759, 1126, 463, 413, 1113, 1653, 1515, 989])
    expect(costs).toMatchObject({ spent: 24454, budget: 50000, pace: 39108, day: 19, of: 30, runs: 243 })
    expect(Object.fromEntries(costs.agents.map((each) => [each.agent.id, [each.spent, each.results, each.perResult]]))).toEqual({
      site: [9816, 17, 577], night: [4720, 412, 11], invoices: [4450, 381, 12], freight: [2199, 263, 8], handbook: [1346, 148, 9], timetable: [1143, 9, 127], refunds: [688, 62, 11], reviews: [92, 1, 92],
    })
  })

  test('a budget that is used up says on which day that was, one that is not when it will be', () => {
    const { days } = costsOf(state, opening).agents.find(({ agent }) => agent.id === 'site')!
    // 24.98 until the 9th, 31.54 until the 10th.
    expect([reachedOn(days, 3000, opening), reachedOn(days, 2498, opening)]).toEqual([nov(10, '00:00'), nov(9, '00:00')])
    // 92.11 until yesterday, 98.16 with today: that is today, and not the day an average would name.
    expect(reachedOn(days, 9500, opening)).toBe(nov(19, '00:00'))
    // €5.12 on an ordinary day.
    expect([reachedOn(days, 14000, opening), reachedOn(days, 16000, opening)]).toEqual([nov(28, '00:00'), null])
  })
  test('the file for a spreadsheet has every day of every agent, and adds up to the month', () => {
    const [head, ...lines] = csvOf('2026-11', costsOf(state, opening), []).split('\r\n')
    expect(head).toBe('Date,Agent,EUR')
    expect(lines).toHaveLength(19 * 8)
    expect(sum(lines.map((line) => Math.round(Number(line.split(',')[2]) * 100)))).toBe(24454)
  })
  test('a month never ends below what is spent by now, also of an agent that has only begun', () => {
    const now = nov(19, '12:00')
    const run = { ...state.runs.find(({ agent }) => agent === 'reviews')!, id: 'R-9001', startedAt: now, cost: 900 }
    const costs = costsOf({ ...state, runs: [...state.runs.filter(({ agent }) => agent !== 'reviews'), run] }, now)
    expect(costs.agents.find(({ agent }) => agent.id === 'reviews')).toMatchObject({ spent: 900, pace: 900, reached: null })
    // Both say the same: over its budget by the end of the month, or not.
    for (const { pace, budget, reached } of costs.agents) expect(reached !== null).toBe(pace > budget)
  })
  test('as long as today has not been reported, everything ends with yesterday and the pace stays', () => {
    const [all, known] = [costsOf(state, opening), costsOf(state, opening, true)]
    expect(known.days).toEqual(all.days.slice(0, -1))
    expect(known).toMatchObject({ spent: 24454 - 989, pace: 39108, day: 19, of: 30 })
    // The fleet names the same amounts, and a dear run of today is not known yet either.
    const [from, to] = [nov(19, '00:00'), nov(20, '00:00')]
    expect(lanesOf(state, from, to, opening, true).map(({ agent, spent }) => [agent.id, spent]).sort()).toEqual(known.agents.map(({ agent, spent }) => [agent.id, spent]).sort())
    const dear = { ...state, runs: state.runs.map((run) => (run.id === loopRun ? { ...run, startedAt: nov(19, '08:00') } : run)) }
    expect([standsOut(dear, opening).dear.length, standsOut(dear, opening, true).dear.length]).toEqual([1, 0])
  })

  test('one thing stands out, the dear run; an agent that keeps to its budget does not, its pace is only marked as tight', () => {
    const { dear, over } = standsOut(state, opening)
    expect(dear.map(({ run, share }) => [run.id, Math.round(share * 100)])).toEqual([[loopRun, 13]])
    expect(over).toEqual([])
    expect(costsOf(state, opening).agents.flatMap(({ agent, pace, budget }) => (strainOf(pace, budget) ? [[agent.id, strainOf(pace, budget)]] : []))).toEqual([['site', 'tight']])
    const less = { ...state, agents: state.agents.map((agent) => (agent.id === 'night' ? { ...agent, budget: 7000 } : agent)) }
    expect(standsOut(less, opening).over.map(({ agent }) => agent.id)).toEqual(['night'])
    expect(stoppedBy(state, null, 800, opening)).toMatchObject({ of: 243, runs: [{ id: loopRun }] })
  })

  test('an ordinary day is the middle one of those before today', () => {
    expect([ordinaryDay([100, 900, 200, 5], 4), ordinaryDay([5], 1)]).toEqual([200, 0])
  })

  test('October adds up as well', () => expect(sum(Object.values(october.spent))).toBe(41287))
})

test('a run costs what its steps cost, on every run there is', () => {
  for (const run of state.runs) expect([run.id, centsOf(stepsOf(state, run))]).toEqual([run.id, run.cost])
})

test('R-2418: twelve steps, 252 seconds, 0.1867 euros', () => {
  const steps = stepsOf(state, get(state, 'runs', 'R-2418'))
  expect(steps).toHaveLength(12)
  expect(sum(steps.map(costOf)).toFixed(4)).toBe('0.1867')
  expect([sum(steps.map((step) => step.read)), sum(steps.map((step) => step.cached)), sum(steps.map((step) => step.written))]).toEqual([36250, 61300, 6900])
  // Two steps ran at the same time: 42.5 seconds of the sum are hidden behind the longer one.
  expect(sum(steps.map((step) => step.seconds!)) - 42.5).toBeCloseTo(252.0, 5)
})

test('a run says of itself what its clock says, and its steps lie within it', () => {
  for (const run of state.runs) {
    const seconds = / in (\d+) s$/.exec(run.line)?.[1]
    if (seconds !== undefined) expect([run.id, (run.since - run.startedAt) / 1000]).toEqual([run.id, Number(seconds)])
  }
  for (const run of state.runs.filter((each) => each.state === 'done' && isKept(state, each))) {
    const steps = stepsOf(state, run)
    const [first, last] = [steps[0]!, steps.at(-1)!]
    expect([run.id, first.at, last.at + last.seconds! * 1000]).toEqual([run.id, run.startedAt, run.since])
    steps.slice(1).forEach((step, index) => expect(step.at).toBeGreaterThanOrEqual(steps[index]!.at))
  }
})

test('R-2334: the checkout tests ran 38 times and burned 27.36 of 31.40', () => {
  const run = get(state, 'runs', loopRun)
  const rows = traceOf(stepsOf(state, run), opening)
  expect(rows.map((row) => [row.steps.length, Math.round(row.cents)])).toEqual([[1, 41], [38, 2736], [11, 294], [1, 69]])
  expect(sum(rows.map((row) => row.seconds))).toBe((3 * 60 + 44) * 60)
  expect(findingOf(run, rows)).toMatchObject({ kind: 'repeated', times: 38, cents: 2736, of: 3140 })
})

describe('the Desk at 09:42', () => {
  const desk = deskOf(state, opening)
  test('six things wait, by the time they are due; five runs work, five are done', () => {
    expect(desk.yours.map((row) => row.id)).toEqual(['A-322', 'A-321', 'A-317', 'A-318', 'A-319', 'A-320'])
    expect(yourTurn(state)).toBe(6)
    expect(desk.working.map((row) => row.id)).toEqual(['R-2419', 'R-2420', 'R-2421', 'R-2422', 'R-2423'])
    expect(desk.finished.map((row) => row.id)).toEqual(['R-2416', 'R-2414', 'R-2415', 'R-2412', 'R-2409'])
    expect(new Set(desk.yours.map((row) => row.run.id)).size).toBe(5)
    expect(desk.yours[0]!.title).toBe('Pay 14 refunds')
  })

  test('14 refunds are 763.90, without the guest who travelled 702.60', () => {
    const request = get(state, 'requests', 'A-322')
    if (request.body.kind !== 'payments') throw new Error()
    const { lines } = request.body
    expect(lines).toHaveLength(14)
    expect(sumOf(lines)).toBe(76390)
    expect(sumOf(lines.map((line) => (line.choice === 'open' ? { ...line, choice: 'leave' } : line)))).toBe(70260)
    expect(lines.filter((line) => line.choice !== 'open' && fareOf(line.party) <= 10000)).toHaveLength(12)
    expect(cancelled[0]).toEqual({ sailing: '15:10 to Tarnholm', bookings: 14 })
    expect([cancelled.length, sum(cancelled.map((each) => each.bookings))]).toEqual([5, 71])
  })

  test('the invoice of Nordkai is 483.00 over its order', () => {
    const request = get(state, 'requests', 'A-317')
    if (request.body.kind !== 'difference') throw new Error()
    expect(invoiced(request.body)).toMatchObject({ ordered: 1794000, invoiced: 1842300, more: 48300 })
    expect((invoiced(request.body).share * 100).toFixed(1)).toBe('2.7')
    expect(amountOf(request)).toBe(1842300)
  })
})

test('three sailings are at risk on Saturday: 126 bookings, 301 guests, 88 cars', () => {
  expect(atRisk.map((each) => each.sailing)).toEqual(['10:10', '13:20', '16:30'])
  expect([riskSum('bookings'), riskSum('guests'), riskSum('cars')]).toEqual([126, 301, 88])
})

test('the 40 cases: version 14 has 36 right, draft 15 has 37, with the sentence 39', () => {
  const results = (habit: 'asks' | 'pays' | 'looks', upTo: number | null) => cases.filter((each) => each.set === 'refund-cases').map((each) => resultOf(each, { habit, upTo, matched: null, model: 'Large' }))
  const right = (of: ReturnType<typeof results>): number => of.filter((each) => each.right).length
  const asked = (of: ReturnType<typeof results>): number => of.filter((each) => each.asked).length
  const [live, first, second] = [results('asks', null), results('pays', 10000), results('looks', 10000)]
  expect([right(live), right(first), right(second)]).toEqual([36, 37, 39])
  expect([asked(live), asked(first), asked(second)]).toEqual([40, 7, 8])
})

test('the other two sets: version 9 has 58 of 60 invoices right, version 5 has 81 of 85 answers', () => {
  expect(state.sets.map((set) => [set.id, liveResult(state, set).right, liveResult(state, set).of])).toEqual([['refund-cases', 36, 40], ['invoice-cases', 58, 60], ['handbook-questions', 81, 85]])
  for (const set of state.sets) expect(new Set(state.cases.filter((each) => each.set === set.id).map((each) => each.title)).size).toBe(liveResult(state, set).of)
  const right = (set: string, working: Working): number => state.cases.filter((each) => each.set === set && resultOf(each, working).right).length
  // The small model makes mistakes the large one does not make; whoever may pay a difference alone pays what should be asked.
  expect(right('refund-cases', { habit: 'asks', upTo: null, matched: null, model: 'Small' })).toBe(33)
  expect(right('handbook-questions', { habit: 'asks', upTo: null, matched: null, model: 'Large' })).toBe(83)
  expect(right('invoice-cases', { habit: 'pays', upTo: 50000, matched: 500000, model: 'Large' })).toBeLessThan(58)
  expect(state.cases.filter((each) => each.set === 'handbook-questions' && each.right > 0 && sections[each.right] === undefined)).toEqual([])
})

test('every version has brought what its note says: each differs from the one before it', () => {
  for (const agent of state.agents) {
    const own = state.versions.filter((each) => each.agent === agent.id).sort((left, right) => right.number - left.number)
    expect([agent.id, own[0]?.number, own.length > 1]).toEqual([agent.id, agent.live, true])
    expect(own[0]!.setup.instructions).toBe(agent.instructions)
    own.slice(1).forEach((former, at) => {
      expect([own[at]!.id, former.setup.instructions === own[at]!.setup.instructions]).toEqual([own[at]!.id, false])
      expect([former.id, former.number, former.at < own[at]!.at]).toEqual([former.id, own[at]!.number - 1, true])
      expect(former.setup.instructions).not.toMatch(/\n(- )?\n|\n- $| {2}/)
    })
  }
})

test('a case that was kept after a test is known to no version until the next one', () => {
  const set = state.sets[0]!
  const kept = { ...state.cases[0]!, id: 'refund-cases/41', n: 41, keptAt: opening }
  const more = { ...state, cases: [...state.cases, kept] }
  expect(liveResult(more, set)).toMatchObject({ right: 36, of: 40 })
  const working = { habit: 'asks', upTo: null, matched: null, model: 'Large' } as const
  const all = more.cases.filter((each) => each.set === set.id).map(({ id }) => id)
  const run = { id: 'TR-9', set: set.id, cases: all.slice(0, 40), agent: set.agent, version: 15, ...working, against: { ...working, version: 14 }, done: 40, missed: [], state: 'done', cost: 72, seconds: 21 } as const
  expect(verdictOf(compare(more, { ...run, startedAt: opening - 1000 }))).toMatchObject({ of: 40, tested: 40, fresh: 1 })
  expect(verdictOf(compare(more, { ...run, cases: all, startedAt: opening + 1000, done: 41 }))).toMatchObject({ of: 41, tested: 41, fresh: 0 })
})

test('five runs are planned until this time tomorrow, and each rule names its next dates', () => {
  expect(plannedOf(state, opening, addDays(opening, 1)).map((each) => [each.agent, each.at])).toEqual([
    ['freight', nov(19, '15:10')], ['night', nov(19, '20:00')], ['freight', nov(20, '06:20')], ['freight', nov(20, '08:40')], ['invoices', nov(20, '09:30')],
  ])
  const next = Object.fromEntries(state.schedules.map((schedule) => [schedule.agent, nextOf(schedule, opening, 1)[0]]))
  expect(next).toMatchObject({ invoices: nov(20, '09:30'), site: nov(24, '02:00'), timetable: nov(23, '11:00'), handbook: new Date(2026, 11, 1, 4).getTime(), refunds: undefined })
})

test('a changed file says how many lines came and went', () => {
  expect(changeOf({ name: 'a', before: 'one\ntwo\nthree', after: 'one\n2\nthree\nfour' })).toEqual({ name: 'a', added: 2, removed: 1 })
  for (const file of [...calendarFiles, ...paymentFiles]) expect(changeOf(file).added).toBeGreaterThan(0)
})

test('every quoted sentence stands in its source, and every name in the tables leads somewhere', () => {
  for (const cite of [...state.messages, ...state.requests].flatMap((each) => each.cites)) expect(get(state, 'sources', cite.source).text).toContain(cite.quote)
  for (const run of state.runs) expect(state.agents.map((agent) => agent.id)).toContain(run.agent)
  for (const request of state.requests) expect(get(state, 'runs', request.run).state).toMatch(/yours|stuck/)
  for (const agent of state.agents) for (const source of agent.reads) get(state, 'sources', source)
  expect(state.runs.filter(isWorking)).toHaveLength(5)
  expect(JSON.stringify(state)).not.toContain('\u2014')
})

test('a company that has just begun has nothing in it', () => {
  const empty = startState(opening, true)
  expect(deskOf(empty, opening)).toEqual({ yours: [], working: [], finished: [] })
  expect(costsOf(empty, opening)).toMatchObject({ spent: 0, budget: 0, runs: 0 })
})

test('what a tool gave back in full agrees with its sentence', () => {
  const run = (id: string) => state.runs.find((each) => each.id === id)!
  const output = (id: string, nth: number) => outputOf(state, run(id), stepsOf(state, run(id))[nth - 1]!)!
  expect(new Set(checkoutTests).size).toBe(218)
  expect(checkoutTests[186]).toBe('refund of a partly paid order')
  // "164 of 164 passed.", 131 of 218 so far, "14 payments, €763.90."
  expect(output('R-2419', 4)).toHaveLength(164)
  expect(output('R-2419', 5)).toHaveLength(131)
  expect(Math.round(output('R-2418', 5).reduce((sum, { text }) => sum + Number(text.split('€')[1]) * 100, 0))).toBe(76390)
  // Of the 38 runs of R-2334 every one lists its 54 tests, and one of them failed where the step did.
  for (const step of stepsOf(state, run('R-2334')).filter((each) => each.asked === 'suite: checkout')) {
    // Under the one that failed stands why.
    const lines = outputOf(state, run('R-2334'), step)!.filter(({ result }) => result !== undefined)
    expect(lines).toHaveLength(54)
    expect(lines.filter(({ result }) => result === 'failed').map(({ text }) => text)).toEqual(step.state === 'failed' ? ['pays with a voucher'] : [])
  }
  expect(output('R-2415', 4)).toHaveLength(218)
  expect(output('R-2413', 4)).toHaveLength(224)
  // Every changed file that is counted has its lines.
  for (const each of state.runs) for (const file of each.files) expect(textOf(file)?.name).toBe(file.name)
})

test('a limit on the same step names the runs it would have ended, and what they had cost by then', () => {
  expect(endedBy(state, 'site', 12).map(({ run, cents }) => [run.id, cents])).toEqual([['R-2334', 1057]])
  expect(endedBy(state, 'site', 38)).toEqual([])
})

test('every run on the first screen has steps of its own, and whatever can be opened in a run has a name', () => {
  const { yours, working, finished } = deskOf(state, opening)
  for (const { run } of [...yours, ...working, ...finished]) expect([run.id, isKept(state, run)]).toEqual([run.id, true])
  const texts = { told: 'said', line: ({ text }: { text: string }) => text, of: (done: number, of: number) => `${done} of ${of}`, tests: (passed: number, failed: number) => `${passed} passed, ${failed} failed`, lines: (added: number, removed: number) => `+${added} -${removed}`, whole: 'All of it', changed: 'What it changed', lastSeen: undefined }
  const entries = state.runs.flatMap((run) => entriesOf(state, run, texts))
  for (const entry of entries) if (entry.detail !== undefined) expect([entry.id, entry.detail.label === '', (entry.output ?? entry.files)!.length > 0]).toEqual([entry.id, false, true])
  expect(['R-2413.3', 'R-2419.3', 'R-2419.4', 'R-2419.5', 'R-2334.2'].map((id) => entries.find((entry) => entry.id === id)?.result)).toEqual(['+23 -14', '+8 -7', '164 passed, 0 failed', '131 of 218', '53 passed, 1 failed'])
})
