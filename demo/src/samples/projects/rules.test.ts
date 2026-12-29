// The figures of the seed, worked out here from the rules, and what the rules do with a change. The
// numbers on the right are those of the specification.
import { describe, expect, test } from 'bun:test'
import { titled } from './parts/text'
import { countWorkdays, endAfter, mondayOf, shift, workdaysBetween } from './days'
import { teams } from './model'
import { headlineOf, reportCycle, rolledDays, without } from './rules/cycle'
import { caughtUp, daysOf, inTurn, stuckIn } from './rules/issues'
import { crowdedBy, oversIn, roomIn, withChanges } from './rules/load'
import { makers } from './rules/people'
import { chainOf, marginOf, planOf, push, slackOf, stateOf, withDates } from './rules/push'
import { openDesk } from './testing'

const { engine, read, issue } = openDesk()
const { issues, people, phases, gates, cycles, projects } = engine.store.tables
const inCycle = (cycle: number) => issues.filter((each) => each.cycle === cycle)

describe('the seed', () => {
  test('is whole: what a row names exists, working days are working days, dates stand in order', () => {
    expect([people.length, projects.length, phases.length, cycles.length, issues.length]).toEqual([12, 7, 17, 5, 101])
    expect(new Set(issues.map(({ id }) => id)).size).toBe(101)
    for (const each of issues) {
      const { id, assignee, project, team, started, finished, due, added, blockedBy } = each
      const person = people.find((candidate) => candidate.id === assignee)
      expect([id, person?.team ?? team, project === null || projects.some((candidate) => candidate.id === project)]).toEqual([id, team, true])
      for (const other of blockedBy) expect(issues.some((candidate) => candidate.id === other)).toBe(true)
      for (const day of [started, finished, due, added]) if (day !== null) expect([id, day, workdaysBetween(day, day).length]).toEqual([id, day, 1])
      if (started !== null && finished !== null) expect(started <= finished).toBe(true)
    }
    for (const phase of phases) {
      expect([phase.id, mondayOf(phase.start), endAfter(phase.start, countWorkdays(phase.start, phase.end))]).toEqual([phase.id, phase.start, phase.end])
      for (const after of phase.after) expect(phases.find(({ id }) => id === after)!.end < phase.start).toBe(true)
    }
  })

  test('gives every issue that was begun or moved a history that ends where it stands', () => {
    const { entries } = engine.store.tables
    for (const each of issues) {
      const told = entries.filter((entry) => entry.issue === each.id)
      expect([each.id, told.some((entry) => entry.change?.what === 'status' && entry.change.to === 'done')]).toEqual([each.id, each.status === 'done'])
      expect([each.id, told.some((entry) => entry.change?.what === 'review')]).toEqual([each.id, each.status === 'review'])
      expect(told.map(({ at }) => at)).toEqual(told.map(({ at }) => at).sort())
    }
  })

  test('says nothing with a long dash', () => {
    expect(JSON.stringify(engine.store.tables)).not.toContain('\u2014')
  })
})

describe('cycle 29', () => {
  const report = read('cycle')
  test('has 41 issues and 70 days, 38 of them done', () => {
    expect(report).toMatchObject({ number: 29, issues: 41, scope: 70, done: 38, planned: 64, capacity: 71, daysLeft: 3 })
    const of = (status: string) => { const found = inCycle(29).filter((each) => each.status === status); return [found.length, daysOf(found)] }
    expect(['todo', 'doing', 'review', 'done'].map(of)).toEqual([[8, 12], [7, 13], [4, 7], [22, 38]])
    expect(report.teams.map(({ left: _, back: __, ...share }) => share)).toEqual([{ team: null, issues: 41, days: 70, done: 38 }, { team: 'FW', issues: 18, days: 31, done: 16 }, { team: 'HW', issues: 12, days: 19, done: 11 }, { team: 'APP', issues: 11, days: 20, done: 11 }])
  })
  test('grew by 6 days and finished 38, day by day', () => {
    expect(report.days.map(({ scope }) => scope)).toEqual([64, 65, 67, 69, 70, 70, 70, 70, 70, 70])
    expect(report.days.slice(0, 7).map(({ done }) => done)).toEqual([1, 6, 11, 16, 26, 31, 38])
    expect(report.days.slice(8).map(({ done }) => done)).toEqual([null, null])
    expect(report.changes.map(({ issue: id, days }) => [id, days])).toEqual([['FW-215', 1], ['HW-87', 2], ['FW-219', 2], ['APP-139', 1]])
  })
  test('leads to 54 days on Friday, an even pace would stand at 49', () => {
    expect([report.forecast, report.even, report.doneBy]).toEqual([54, 49, null])
    // From where yesterday ended, as steep as the seven days before.
    expect(report.days.map(({ forecast }) => forecast)).toEqual([null, null, null, null, null, null, 38, 43.4, 48.9, 54])
    expect(read('cycle', { team: 'FW' })).toMatchObject({ scope: 31, done: 16, forecast: 23 })
  })
  test('without some of the open days, the plan comes down from today on', () => {
    const today = '2027-02-10'
    const then = without(report, 6, today)
    expect([then.scope, then.forecast, then.doneBy, then.even]).toEqual([64, 54, null, 45])
    expect(then.days.map(({ scope }) => scope)).toEqual([64, 65, 67, 69, 70, 70, 70, 64, 64, 64])
    // As much as the pace leaves open: then the rest is done on the last day.
    expect(without(report, 16, today)).toMatchObject({ scope: 54, forecast: 54, doneBy: '2027-02-12' })
    expect(without(report, 32, today)).toMatchObject({ scope: 38, forecast: 38 })
    expect(without(report, 0, today)).toBe(report)
    // The line meets the plan on the day the sentence names, and not before.
    const early = without(report, 22, today)
    expect([early.doneBy, early.days.slice(6).map(({ forecast }) => forecast)]).toEqual(['2027-02-11', [38, 43.4, 48, 48]])
    expect(without({ ...report, scope: 54.5 }, 0.1, today)).toMatchObject({ forecast: 53.9, doneBy: null })
  })
  test('what waits for something that goes is not done at any pace, through others as well', () => {
    const { open } = read('cyclePage')
    expect([stuckIn(open), [...stuckIn(open, ['HW-88'])].sort(), stuckIn(open, ['HW-88', 'FW-214'])]).toEqual([[], ['FW-214', 'FW-221', 'HW-91'], ['FW-221', 'HW-91']])
    const then = without(report, 16, '2027-02-10', 6)
    expect([then.scope, then.forecast, then.doneBy, then.days.at(-1)!.forecast, headlineOf(then, '2027-02-10')]).toEqual([54, 48, null, 48, 'behind'])
  })
  test('what is done today counts for the forecast once it is more than the day was to bring', () => {
    const on = (finished: number): number | null => {
      let left = finished
      const now = issues.map((issue) => (left > 0 && issue.cycle === 29 && issue.status !== 'done' ? (left -= issue.estimate!, { ...issue, status: 'done' as const, finished: '2027-02-10' }) : issue))
      return reportCycle({ cycle: cycles.find(({ number }) => number === 29)!, issues: now, people, today: '2027-02-10' }).forecast
    }
    // 5.4 days a day: with 3 of them done at nine in the morning it still says what it said, with 10 it says more.
    expect([on(3), on(10)]).toEqual([54, 59])
  })
  test('has a headline for where it stands', () => {
    const today = '2027-02-10'
    const said = (number: string) => headlineOf(read('cycle', { number }), today)
    expect(['27', '28', '29', '30'].map(said)).toEqual(['sums', 'closed', 'behind', 'ahead'])
    expect([headlineOf(without(report, 16, today), today), headlineOf(without(report, 32, today), today)]).toEqual(['onPlan', 'allDone'])
    expect([headlineOf({ ...report, issues: 0, scope: 0 }, today), headlineOf({ ...report, forecast: null, doneBy: null }, today)]).toEqual(['empty', 'starts'])
  })
  test('its page has what is open, the lowest priority first, and where it could go', () => {
    const page = read('cyclePage')
    expect([page.open.length, page.finished.length, page.open[0]!.priority, page.open.at(-1)!.priority]).toEqual([19, 22, 'low', 'urgent'])
    expect([page.next, page.beside]).toEqual([{ number: 30, scope: 34, capacity: 67, week: '2027-02-15', usual: 59 }, { before: 28, after: 30 }])
    expect(read('cyclePage', { number: '28' })).toMatchObject({ next: null, beside: { before: null, after: 29 } })
  })
  test('says the same once what the others wait for has gone', async () => {
    const desk = openDesk()
    await desk.send('bulkUpdateIssues', undefined, { ids: ['HW-90', 'APP-139', 'FW-218', 'FW-219', 'APP-138', 'HW-88', 'FW-211', 'FW-206', 'FW-209'], cycle: 30 })
    const { scope, forecast, doneBy } = desk.read('cycle')
    expect([scope, forecast, doneBy]).toEqual([54, 48, null])
  })
  test('is followed by 34 of 67 days in cycle 30, and follows 60 of 69 in cycle 28', () => {
    expect(read('cycle', { number: '30' })).toMatchObject({ issues: 17, scope: 34, capacity: 67, forecast: null })
    expect(read('cycle', { number: '28' })).toMatchObject({ scope: 69, done: 60, planned: 69, issues: 34 })
    expect(daysOf(inCycle(28))).toBe(60)
    expect(issues.reduce((sum, each) => sum + (rolledDays(each, 28) ?? 0), 0)).toBe(9)
  })
})

test('the tabs of Issues count 41, 17, 6, 3 and 45', () => {
  expect(read('issueCounts')).toEqual({ current: 41, next: 17, backlog: 6, triage: 3, open: 45, cycles: { current: 29, next: 30 } })
})

test('what leads each tab of Issues: the one others wait for, 33 days of room, 16 days in no cycle', () => {
  expect(read('issueLead')).toMatchObject({ stuck: { id: 'HW-88', holds: 2 }, room: 33, backlog: { days: 16, blank: 0 }, open: { days: 82, blank: 0 } })
})
test('an issue stands out when it waits, is waited for, is due or takes longer than 85 of 100 did', () => {
  const signs = Object.fromEntries(engine.context.rows('issues').filter((issue) => issue.signs.length > 0 && issue.cycle === 29).map((issue) => [issue.id, issue.signs]))
  expect(signs).toEqual({ 'FW-214': ['waits', 'holds', 'long'], 'FW-221': ['waits'], 'HW-88': ['holds', 'long', 'due'], 'HW-91': ['waits', 'holds'], 'APP-131': ['long'] })
})
test('whoever is chosen for an issue is shown with the days they have left that week', () => {
  const { cycles, people } = read('room')
  expect(cycles.map(({ number, days, capacity }) => [number, days, capacity])).toEqual([[29, 70, expect.any(Number)], [30, 34, 67]])
  expect([people['tomasz']!['2027-02-08'], people['jonas']!['2027-02-08'], people['leyla']![issues.find(({ id }) => id === 'FW-223')!.week!]]).toEqual([-2, 2, null])
})

describe('today', () => {
  const today = read('today')
  test('four things wait for Ines, the oldest first', () => {
    expect(today.requests.map((request) => [request.kind, request.by, request.kind === 'dates' ? request.phase : request.issue])).toEqual([['review', 'leyla', 'FW-209'], ['dates', 'ruth', 'ce-scan'], ['report', 'support', 'FW-228'], ['question', 'tomasz', 'FW-214']])
    // Everything their panes show comes along; Jonas has the most room next.
    expect(Object.keys(today.records).sort()).toEqual(['FW-209', 'FW-212', 'FW-214', 'FW-217', 'FW-218', 'FW-221', 'FW-228'])
    expect(today.records['FW-228']!.plan).toEqual({ cycle: 30, assignee: 'jonas', estimate: 1, priority: 'medium' })
    expect(today.records['FW-214']!.plan).toBeNull()
  })
  test('her own work is 3 days until Friday, and two issues of her team are blocked', () => {
    expect(today.work.map(({ id }) => id)).toEqual(['FW-212', 'FW-217', 'FW-218'])
    expect([daysOf(today.work), today.until]).toEqual([3, '2027-02-12'])
    expect(today.blocked.map(({ id, waitsFor }) => [id, ...waitsFor])).toEqual([['FW-214', 'HW-88'], ['FW-221', 'FW-214']])
  })
  test('the date Ruth asks for uses up the slack before the test lab', () => {
    expect(read('proposal', { id: 'p1' })).toMatchObject({ phaseName: 'Pre-scan in house', slack: { before: 5, after: 0, phase: 'Test lab', fixed: true, start: '2027-03-08' }, moved: [], conflicts: [] })
  })
})

describe('the timeline', () => {
  const until = (end: string) => push(phases, { id: 'fw-radio', start: '2027-02-01', end })
  test('a move uses up the slack, then pushes by the least, then runs into what is booked', () => {
    expect(until('2027-02-19')).toEqual({ moved: [], conflicts: [] })
    expect(until('2027-02-26')).toEqual({ moved: [{ id: 'fw-rc', start: '2027-03-01', end: '2027-03-26' }, { id: 'ce-scan', start: '2027-03-01', end: '2027-03-05' }], conflicts: [] })
    expect(until('2027-03-05')).toEqual({
      moved: [{ id: 'fw-rc', start: '2027-03-08', end: '2027-04-02' }, { id: 'ce-scan', start: '2027-03-08', end: '2027-03-12' }],
      conflicts: [{ phase: 'ce-lab', after: 'ce-scan', days: 5 }],
    })
  })
  test('alone, only the one moves and the conflicts show', () => {
    const alone = push(phases, { id: 'fw-radio', start: '2027-02-01', end: '2027-02-26' }, { alone: true })
    expect(alone.moved).toEqual([])
    expect(alone.conflicts.map(({ phase, days }) => [phase, days])).toEqual([['fw-rc', 5], ['ce-scan', 5]])
  })
  test('what was moved alone stays so when something else is moved', () => {
    const left = phases.map((phase) => (phase.id === 'fw-radio' ? { ...phase, end: '2027-02-26' } : phase))
    const other = push(left, { id: 'pi-build', start: '2027-02-15', end: '2027-03-01' })
    expect(other.moved.map(({ id }) => id)).not.toContain('fw-rc')
    expect(other.conflicts.map(({ phase }) => phase)).toEqual(expect.arrayContaining(['fw-rc', 'ce-scan']))
    const radio = left.find(({ id }) => id === 'fw-radio')!
    expect(push(left, radio).moved.map(({ id }) => id)).toEqual(['fw-rc', 'ce-scan'])
  })
  test('what has begun does not give way', () => {
    const waits = phases.map((phase) => (phase.id === 'r3-out' ? { ...phase, after: ['fw-radio'] } : phase))
    const moved = (today: string) => push(planOf({ phases: waits, gates }, today), { id: 'fw-radio', start: '2027-02-01', end: '2027-02-26' })
    expect(moved('2027-02-10').moved.map(({ id }) => id)).toContain('r3-out')
    expect(moved('2027-02-16').moved.map(({ id }) => id)).not.toContain('r3-out')
    expect(moved('2027-02-16').conflicts).toContainEqual({ phase: 'r3-out', after: 'fw-radio', days: 10 })
  })
  test('shows at the start no conflict, and how much room each phase has', () => {
    expect(read('plan').conflicts).toEqual([])
    expect(slackOf(phases, 'fw-radio')).toEqual({ days: 5, before: 'fw-rc' })
    expect(slackOf(phases, 'la-ship')).toBeNull()
  })
  test('says what is left before the next booked date, and what it hangs on', () => {
    const plan = planOf({ phases, gates }, '2027-02-10')
    const left = (end: string) => { const { moved } = push(plan, { id: 'fw-radio', start: '2027-02-01', end }); return marginOf(withDates(plan, [{ id: 'fw-radio', start: '2027-02-01', end }, ...moved])) }
    expect(marginOf(plan)).toEqual({ phase: 'ce-lab', start: '2027-03-08', days: 5, until: '2027-02-26', last: ['pi-build', 'ce-scan'] })
    expect([left('2027-02-19')?.days, left('2027-02-26')?.days, left('2027-03-05')?.days]).toEqual([5, 0, -5])
    expect(left('2027-03-05')?.last).toEqual(['ce-scan'])
    expect(marginOf(plan.map((step) => (step.id === 'ce-lab' ? { ...step, done: true } : step)))).toBeNull()
    // Moved alone, the radio runs on while the scan stands where it stood: that scan cannot begin, and promises no days.
    const alone = marginOf(withDates(plan, [{ id: 'fw-radio', start: '2027-02-01', end: '2027-03-05' }]))
    expect(alone).toEqual(left('2027-03-05'))
    expect([...chainOf(plan, 'ce-lab')].sort()).toEqual(['ce-lab', 'ce-scan', 'fw-core', 'fw-radio', 'pi-board', 'pi-build'])
  })
  test('the room before a phase is what all it waits for leave together, not what one of them has alone', () => {
    const desk = openDesk()
    const room = () => { const { before, after, room } = desk.read('proposal', { id: 'p1' }).slack!; return { before, after, room } }
    expect(room()).toEqual({ before: 5, after: 0, room: { before: 5, after: 0, last: [] } })
    const build = desk.engine.context.get('phases', 'pi-build')
    desk.engine.context.update('phases', 'pi-build', { end: '2027-03-04' })
    expect(room()).toEqual({ before: 5, after: 0, room: { before: 1, after: 0, last: [build.name] } })
  })
  test('a gate gives way like a phase, may stand on the last day of what it asks for, and stays once it is signed', () => {
    const plan = planOf({ phases, gates }, '2027-02-10')
    const build = (end: string) => push(plan, { id: 'pi-build', start: '2027-02-15', end }).moved.find(({ id }) => id === 'g-pilot')
    expect(gates.find(({ id }) => id === 'g-pilot')!.date).toBe('2027-02-26')
    expect(gates.find(({ id }) => id === 'g-pilot')!.needs.some(({ phase }) => phase !== undefined)).toBe(false)
    expect(build('2027-03-05')).toBeUndefined()
    const evaluated = push(plan, { id: 'tr-eval', start: '2027-04-05', end: '2027-05-07' })
    expect(evaluated.moved).toContainEqual({ id: 'g-sale', start: '2027-05-07', end: '2027-05-07' })
    const signed = push(plan.map((step) => (step.id === 'g-sale' ? { ...step, done: true } : step)), { id: 'tr-eval', start: '2027-04-05', end: '2027-05-07' })
    expect([signed.moved.some(({ id }) => id === 'g-sale'), signed.conflicts]).toEqual([false, [{ phase: 'g-sale', after: 'tr-eval', days: 5 }]])
  })
  test('nothing begins or ends by itself: a phase runs from its first day until somebody says it is done', () => {
    const [today, late] = ['2027-02-10', '2027-03-20']
    expect(['fw-core', 'fw-radio', 'fw-rc', 'ce-lab'].map((id) => stateOf(phases.find((phase) => phase.id === id)!, today))).toEqual(['done', 'running', 'planned', 'booked'])
    expect(stateOf(phases.find(({ id }) => id === 'fw-radio')!, late)).toBe('running')
  })
  test('a project says how much of its planned work is done', () => {
    expect(read('plan').projects.map(({ name, days, done, open }) => [name, done, days, open])).toEqual([
      ['Firmware 1.0', 38, 63, 14], ['Pilot build', 22, 35, 6], ['Radio certification', 5, 6, 1], ['Installer app', 28, 47, 10], ['Field trial', 0, 4, 2], ['Series launch', 1, 3, 2], ['R3 upkeep 2.8', 4, 6, 1],
    ])
  })
})

describe('the workload', () => {
  const load = read('workload')
  const cell = (person: string, week: number) => { const { days, free } = load.rows.find((row) => row.person.id === person)!.cells[week]!; return `${days} of ${free}` }
  test('adds up per person and week', () => {
    expect(load.weeks.map(({ days, free, cycle }) => [days, free, cycle])).toEqual([[36, 35.5, 29], [20, 31.5, 30], [14, 35.5, 30]])
    expect(load.rows).toHaveLength(makers(people).length)
    expect([cell('tomasz', 0), cell('priya', 0), cell('jonas', 0), cell('leyla', 1), cell('carla', 0)]).toEqual(['6 of 4', '4 of 3', '2 of 4', '2 of 0', '2 of 2.5'])
    expect([load.unplanned.length, daysOf(load.unplanned)]).toEqual([6, 16])
  })
  test('says who has room in a cycle, and for whom more would be too much', () => {
    const room = roomIn(load, 30)
    expect([room.reduce((sum, { days }) => sum + days, 0), room.reduce((sum, { free }) => sum + free, 0)]).toEqual([34, 67])
    const moved = (...ids: string[]) => crowdedBy(load, ids.map((id) => issues.find((each) => each.id === id)!), '2027-02-15').map(({ person, days, free }) => [person.id, days, free])
    expect(moved('FW-219')).toEqual([['tomasz', 6, 4]])
    expect(moved('APP-138')).toEqual([])
  })
  test('says before anybody saves it who would have more than fits', () => {
    const who = (after = load) => oversIn(after).map((week) => week.map(({ person }) => person.id))
    expect(who()).toEqual([['tomasz', 'priya'], ['leyla'], []])
    const suggested = read('suggestion')
    expect(who(withChanges(load, suggested))).toEqual([[], [], []])
    expect(who(withChanges(load, suggested.slice(0, 1)))).toEqual([['priya'], ['leyla'], []])
    // Out of the plan and into it, and the read itself is not touched.
    expect(withChanges(load, [{ issue: 'FW-219', person: null, week: null }]).unplanned).toHaveLength(7)
    expect(withChanges(load, [{ issue: 'FW-180', person: 'jonas', week: '2027-02-08' }]).weeks[0]!.days).toBe(41)
    expect(load.unplanned).toHaveLength(6)
  })
  test('is even after three moves', () => {
    expect(read('suggestion')).toEqual([{ issue: 'FW-219', person: 'jonas', week: '2027-02-08' }, { issue: 'APP-139', person: 'priya', week: '2027-02-15' }, { issue: 'FW-223', person: 'jonas', week: '2027-02-15' }])
    // Not past the day it is due, and not what nobody has estimated.
    const desk = openDesk()
    desk.engine.context.update('issues', 'APP-139', { due: '2027-02-12' })
    desk.engine.context.update('issues', 'FW-223', { estimate: null })
    // Another one of Priya's goes instead.
    expect(desk.read('suggestion').map(({ issue }) => issue)).toEqual(['FW-219', 'APP-138'])
  })
})

describe('the pace', () => {
  test('half of the issues take 3 days, 85 of 100 take 5', () => {
    const flow = read('flow')
    expect([flow.finished, flow.half, flow.most, flow.average]).toEqual([56, 3, 5, 59])
    expect(flow.spread.map(({ finished }) => finished.length)).toEqual([5, 17, 12, 12, 5, 2, 1, 0, 2, 0])
    expect(flow.late.map(({ id, age }) => [id, age])).toEqual([['FW-214', 10], ['HW-88', 6], ['APP-131', 6]])
    expect(flow.cycles).toEqual([{ number: 26, issues: 0, done: 57, left: 7 }, { number: 27, issues: 0, done: 61, left: 5 }, { number: 28, issues: 34, done: 60, left: 9 }, { number: 29, issues: 41, done: 38, left: 32 }])
    expect(flow.since).toBe('2027-01-18')
  })
  test('per team', () => {
    expect(teams.map((team) => { const { finished, half, most } = read('flow', { team }); return [finished, half, most] })).toEqual([[23, 3, 5], [17, 3, 4], [16, 4, 5]])
  })
})

test('a text that is being written keeps the boxes others have set, and says where more has changed', () => {
  const from = 'Log it.\n- [ ] Trace\n- [x] Fix\n- [ ] Test'
  const now = 'Log it.\n- [x] Trace\n- [x] Fix\n- [ ] Test'
  expect(caughtUp('Log it twice.\n- [ ] Trace\n- [x] Fix\n- [ ] Test\n- [ ] Ship', from, now)).toBe('Log it twice.\n- [x] Trace\n- [x] Fix\n- [ ] Test\n- [ ] Ship')
  expect(caughtUp('Log it.\n- [ ] Fix', from, now)).toBe('Log it.\n- [ ] Fix')
  expect(caughtUp('Log it twice.', from, `${now}\nMeasured.`)).toBeUndefined()
})

test('issues that wait for each other are done in turn, and each once', () => {
  expect(inTurn(['FW-221', 'FW-214', 'HW-88'], issues)).toEqual(['HW-88', 'FW-214', 'FW-221'])
  expect(inTurn(['FW-221', 'HW-88'], issues)).toEqual(['HW-88', 'FW-221'])
})

test('days: weekends do not count, a span keeps its length', () => {
  expect(countWorkdays('2027-02-10', '2027-02-15')).toBe(4)
  expect([shift('2027-02-12', 1), shift('2027-02-15', -1), shift('2027-02-10', 10)]).toEqual(['2027-02-15', '2027-02-12', '2027-02-24'])
  expect(issue('FW-214').age).toBe(10)
})

test('what was measured is not torn apart in a title, and other numbers are left alone', () => {
  expect(titled('Bring 5 °C and 14 µA down by 10 % within 72 hours on 3 Series')).toBe('Bring 5\u00a0°C and 14\u00a0µA down by 10\u00a0% within 72 hours on 3 Series')
})
