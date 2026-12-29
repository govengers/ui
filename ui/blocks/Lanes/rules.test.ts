import { describe, expect, test } from 'bun:test'
import { axisOf } from './axis'
import { comesAfter, conflictsIn, conflictsOf, endedAt, follow, limitsOf, loadsIn, movedTo, roomUntil, slackOf, snapped, stacked, type Placed, startingAt } from './rules'
import { calendarOf, dayText, hour, momentOf } from './time'

const calendar = calendarOf({ days: [1, 2, 3, 4, 5] })
const phase = (id: string, start: string, end: string, after: string[] = [], held = false): Placed => ({ id, row: id, start: momentOf(start), end: momentOf(end, true), mark: false, days: true, held, after })
const plan = (...items: Placed[]): Map<string, Placed> => new Map(items.map((item) => [item.id, item]))
const words = ({ id, start, end }: { id: string; start: number; end: number }): string => `${id} ${dayText(start)} ${dayText(end - 1)}`

// A radio is frozen, then come the release and a scan; the lab is booked and does not wait.
const radio = plan(
  phase('core', '2027-01-11', '2027-01-29', [], true),
  phase('radio', '2027-02-01', '2027-02-12', ['core']),
  phase('release', '2027-02-22', '2027-03-19', ['radio']),
  phase('scan', '2027-02-22', '2027-02-26', ['radio']),
  phase('lab', '2027-03-08', '2027-03-19', ['scan'], true),
  phase('report', '2027-03-22', '2027-04-09', ['lab']),
)
const until = (end: string, alone = false) => {
  const found = follow(radio, { ...radio.get('radio')!, end: momentOf(end, true) }, calendar, alone)
  return { pushed: found.pushed.map(words), conflicts: found.conflicts.map(({ id, after, days }) => `${id} after ${after}: ${days}`) }
}

describe('what runs has begun', () => {
  const running = plan(phase('dig', '2027-03-01', '2027-03-05'), { ...phase('pour', '2027-03-08', '2027-03-12', ['dig']), begun: true }, phase('walls', '2027-03-15', '2027-03-19', ['pour']))
  test('its start does not go back in time: it stays, and the conflict stands', () => {
    const { pushed, conflicts } = follow(running, { ...running.get('dig')!, end: momentOf('2027-03-10', true) }, calendar)
    expect([pushed, conflicts.map(({ id, days }) => [id, days])]).toEqual([[], [['pour', 3]]])
  })
  test('what comes before it has room up to its start', () => {
    expect(limitsOf(running, calendar).get('dig')).toEqual({ end: momentOf('2027-03-08'), before: 'pour' })
  })
})

test('of several conflicts of one thing the worst comes first', () => {
  const found = conflictsOf([{ id: 'c', after: 'a', by: 2 }, { id: 'd', after: 'a', by: 1 }, { id: 'c', after: 'b', by: 5 }])
  expect([found.get('c')!.map(({ after }) => after), found.get('d')!.length]).toEqual([['b', 'a'], 1])
})

test('how much is left is one number, below zero when it is too late', () => {
  const left = (end: string) => slackOf(phase('a', '2027-03-01', end), { end: momentOf('2027-03-15'), before: 'b' }, calendar)
  expect([left('2027-03-05'), left('2027-03-12'), left('2027-03-16')]).toEqual([5, 0, -2])
})

describe('what follows from a move', () => {
  test('the slack is used first', () => {
    expect(until('2027-02-19')).toEqual({ pushed: [], conflicts: [] })
  })
  test('then what comes after shifts by the least that is needed and keeps its working days', () => {
    expect(until('2027-02-26')).toEqual({ pushed: ['release 2027-03-01 2027-03-26', 'scan 2027-03-01 2027-03-05'], conflicts: [] })
  })
  test('what is booked stays, and the conflict stands in days', () => {
    expect(until('2027-03-05')).toEqual({ pushed: ['release 2027-03-08 2027-04-02', 'scan 2027-03-08 2027-03-12'], conflicts: ['lab after scan: 5'] })
  })
  test('alone: nothing gives way, every conflict shows', () => {
    expect(until('2027-02-26', true)).toEqual({ pushed: [], conflicts: ['release after radio: 5', 'scan after radio: 5'] })
  })
  test('a gap is never closed by itself', () => {
    expect(until('2027-02-05')).toEqual({ pushed: [], conflicts: [] })
  })
  test('something with two before it waits for the later one, and a chain is passed on', () => {
    const items = plan(phase('a', '2027-02-01', '2027-02-05'), phase('b', '2027-02-08', '2027-02-09', ['a']), phase('c', '2027-02-10', '2027-02-10', ['b', 'x']), phase('x', '2027-02-01', '2027-02-09'))
    expect(follow(items, { ...items.get('a')!, end: momentOf('2027-02-11', true) }, calendar).pushed.map(words)).toEqual(['b 2027-02-12 2027-02-15', 'c 2027-02-16 2027-02-16'])
  })
  test('how late a thing may end: up to what is fixed behind it, over the lengths between them', () => {
    const limits = limitsOf(radio, calendar)
    // The scan needs its five days before the lab on 8 March; the release waits for nobody.
    expect([...limits].map(([id, { end, before }]) => `${id} ${dayText(end - 1)} ${before}`)).toEqual(['core 2027-02-14 lab', 'radio 2027-02-28 lab', 'scan 2027-03-07 lab'])
    expect(roomUntil(radio.get('radio')!, limits.get('radio'), calendar)?.days).toBe(10)
    // Exactly as far as the push says: the last day that fits, and the first that does not.
    expect([until('2027-02-26').conflicts.length, until('2027-03-01').conflicts.length]).toEqual([0, 1])
    // Too late already is no room, and a circle ends.
    expect(roomUntil({ end: momentOf('2027-03-10'), days: true }, limits.get('radio'), calendar)).toBeUndefined()
    expect(limitsOf(plan(phase('a', '2027-02-01', '2027-02-05', ['b']), phase('b', '2027-02-08', '2027-02-09', ['a'])), calendar).size).toBe(0)
  })
  test('a gate on the way is passed at the end of a worked day', () => {
    const gate: Placed = { ...phase('gate', '2027-02-12', '2027-02-12', ['radio']), start: momentOf('2027-02-12', true), mark: true }
    const items = plan(radio.get('radio')!, gate, phase('lab', '2027-03-01', '2027-03-05', ['gate'], true))
    expect(dayText(limitsOf(items, calendar).get('radio')!.end - 1)).toBe('2027-02-26')
  })
  test('times by the clock: a push keeps the length to the minute', () => {
    const nine = momentOf('2027-02-10') + 9 * hour
    const at = (id: string, from: number, hours: number, after: string[] = []): Placed => ({ id, row: 'r', start: from, end: from + hours * hour, mark: false, days: false, held: false, after })
    const items = plan(at('cut', nine, 2), at('weld', nine + 2.5 * hour, 1.25, ['cut']))
    const [pushed] = follow(items, { ...items.get('cut')!, end: nine + 3 * hour }, calendar).pushed
    expect([pushed!.start - nine, pushed!.end - pushed!.start]).toEqual([3 * hour, 1.25 * hour])
  })
  test('a delivery is there when its day begins: what uses it can begin that day, and it moves by whole days', () => {
    const morning = momentOf('2027-02-12')
    const delivery: Placed = { ...phase('truck', '2027-02-12', '2027-02-12'), start: morning, end: morning, mark: true, early: true }
    const items = plan(delivery, phase('assembly', '2027-02-12', '2027-02-12', ['truck']))
    expect(conflictsIn(items, calendar)).toEqual([])
    const { pushed } = follow(items, { ...delivery, ...startingAt(delivery, momentOf('2027-02-13'), calendar) }, calendar)
    expect(pushed.map(({ id, start }) => `${id} ${dayText(start)}`)).toEqual(['assembly 2027-02-15'])
  })
  test('a gate closes with its day: what ends that day is before it, what comes after begins the next', () => {
    const gate: Placed = { ...phase('gate', '2027-02-12', '2027-02-12', ['radio']), start: momentOf('2027-02-12', true), mark: true }
    const items = plan(radio.get('radio')!, gate, phase('build', '2027-02-15', '2027-02-26', ['gate']))
    expect(conflictsIn(items, calendar)).toEqual([])
    expect(follow(items, { ...items.get('radio')!, end: momentOf('2027-02-16', true) }, calendar).pushed.map(words)).toEqual(['gate 2027-02-17 2027-02-16', 'build 2027-02-17 2027-03-02'])
  })
  test('a circle is found, and a plan that has one ends', () => {
    expect([comesAfter(radio, 'report', 'radio'), comesAfter(radio, 'radio', 'report')]).toEqual([true, false])
    const round = plan(phase('a', '2027-02-01', '2027-02-05', ['b']), phase('b', '2027-02-08', '2027-02-09', ['a']))
    expect(comesAfter(round, 'a', 'a')).toBe(true)
    expect(follow(round, { ...round.get('a')!, end: momentOf('2027-02-10', true) }, calendar).pushed.length).toBe(1)
  })
})

describe('a step, and a place under the pointer', () => {
  const day = 1440
  const item = radio.get('release')!
  const to = (moved: { start: number; end: number }) => words({ id: '', ...moved }).trim()
  test('a day over the weekend lands on Monday, on the way back on Friday, and keeps its working days', () => {
    const friday = phase('f', '2027-02-12', '2027-02-16')
    expect(to(movedTo(friday, momentOf('2027-02-13'), day, calendar))).toBe('2027-02-15 2027-02-17')
    const monday = phase('m', '2027-02-15', '2027-02-16')
    expect(to(movedTo(monday, momentOf('2027-02-14'), day, calendar))).toBe('2027-02-12 2027-02-15')
  })
  test('a gate moves from the end of a day to the end of a day, never into the weekend', () => {
    const gate: Placed = { ...phase('g', '2027-02-12', '2027-02-12'), start: momentOf('2027-02-12', true), mark: true }
    const on = (moment: string) => dayText(movedTo(gate, momentOf(moment, true), day, calendar).end - 1)
    expect([on('2027-02-13'), on('2027-02-11'), on('2027-02-07')]).toEqual(['2027-02-15', '2027-02-11', '2027-02-05'])
  })
  test('in weeks it keeps its weekday, and half of a step goes to the nearer one', () => {
    expect(to(movedTo(item, momentOf('2027-02-27'), 7 * day, calendar))).toBe('2027-03-01 2027-03-26')
    expect(to(movedTo(item, momentOf('2027-02-24'), 7 * day, calendar))).toBe('2027-02-22 2027-03-19')
  })
  test('minutes stand on the full quarter, whatever the bar began with', () => {
    const start = momentOf('2027-02-10') + 9 * hour + 7 * 60_000
    expect(new Date(snapped(start, start + 20 * 60_000, 15)).getMinutes()).toBe(30)
    expect(new Date(snapped(start, start + 24 * hour, day)).getMinutes()).toBe(7)
  })
  test('an end goes over the weekend to Monday, back to Friday, and leaves one day', () => {
    const { start } = item
    const ending = (end: string) => dayText(endedAt(item, 'end', momentOf(end, true), day, calendar).end - 1)
    expect([ending('2027-03-20'), ending('2027-03-14'), ending('2026-12-01')]).toEqual(['2027-03-22', '2027-03-12', dayText(start)])
    const beginning = (begin: string) => dayText(endedAt(item, 'start', momentOf(begin), day, calendar).start)
    expect([beginning('2027-02-21'), beginning('2027-02-27'), beginning('2028-01-01')]).toEqual(['2027-02-19', '2027-03-01', '2027-03-19'])
  })
})

describe('in one row', () => {
  test('what overlaps goes to the next free line; what only touches does not', () => {
    const at = (id: string, start: number, end: number) => ({ id, start, end, mark: false })
    const { tracks, of } = stacked([at('a', 0, 10), at('b', 10, 20), at('c', 5, 12), at('d', 12, 14), at('e', 6, 7), { id: 'gate', start: 6, end: 6, mark: true }])
    expect([tracks, Object.fromEntries(of)]).toEqual([3, { a: 0, b: 0, c: 1, d: 1, e: 2, gate: 0 }])
    expect(stacked([]).tracks).toBe(1)
  })
  test('hours of a day add up without the crumbs of a float, and a weekend has none', () => {
    const axis = axisOf({ scale: 'days', from: momentOf('2027-02-11'), to: momentOf('2027-02-17'), calendar })
    const loads = loadsIn([phase('a', '2027-02-12', '2027-02-15'), phase('b', '2027-02-15', '2027-02-15')], (id) => ({ a: 2.4, b: 4.4 })[id]!, axis, calendar)
    expect(loads).toEqual([{ unit: 1, load: 2.4, ids: ['a'] }, { unit: 4, load: 6.8, ids: ['a', 'b'] }])
  })
})
