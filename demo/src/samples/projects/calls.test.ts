// What each call does to the tables, why one is refused, and that every one of them can be taken back.
import { describe, expect, test } from 'bun:test'
import { tables } from './server/tables'
import { openDesk, type Desk } from './testing'

const rows = (desk: Desk) => structuredClone(desk.engine.store.tables)
const planned = (desk: Desk, number: string) => { const { scope, done, forecast } = desk.read('cycle', { number }); return { scope, done, forecast } }
const waiting = (desk: Desk) => desk.read('today').requests.map(({ kind }) => kind)

describe('the answers to what waits in Today', () => {
  test('approving a review finishes the issue: 40 of 70 days, and the forecast does not jump with it', async () => {
    const desk = openDesk()
    expect((await desk.send('approveReview', 'FW-209', {})).refused).toBeUndefined()
    expect(desk.issue('FW-209')).toMatchObject({ status: 'done', finished: '2027-02-10' })
    expect(waiting(desk)).toEqual(['dates', 'report', 'question'])
    // 38 days in seven are 5.4 a day: two of them today are what today was to bring.
    expect(planned(desk, '29')).toEqual({ scope: 70, done: 40, forecast: 54 })
    expect(await desk.send('approveReview', 'FW-209', {})).toMatchObject({ refused: { reason: 'notInReview' } })
  })
  test('asking for changes needs a word and sends the issue back to work', async () => {
    const desk = openDesk()
    expect((await desk.send('requestChanges', 'FW-209', { text: ' ' })).refused).toMatchObject({ text: 'must not be empty' })
    await desk.send('requestChanges', 'FW-209', { text: 'The estimate mark is missing on the small display.' })
    expect(desk.issue('FW-209')).toMatchObject({ status: 'doing', started: '2027-02-05' })
    expect(waiting(desk)).toEqual(['dates', 'report', 'question'])
  })
  test('accepting the date moves the phase; declining needs a word', async () => {
    const desk = openDesk()
    expect((await desk.send('decideProposal', 'p1', { accept: false })).refused).toMatchObject({ word: 'must not be empty' })
    await desk.send('decideProposal', 'p1', { accept: true })
    expect(desk.engine.context.get('phases', 'ce-scan')).toMatchObject({ start: '2027-03-01', end: '2027-03-05' })
    expect(waiting(desk)).toEqual(['review', 'report', 'question'])
    expect((await desk.send('decideProposal', 'p1', { accept: true })).refused).toMatchObject({ reason: 'answered' })
  })
  test('moved to the dates that were asked for, on the timeline, the phase needs no answer any more; taken back it does again', async () => {
    const desk = openDesk()
    const asked = () => [waiting(desk).includes('dates'), desk.read('plan').asked.length]
    expect(asked()).toEqual([true, 1])
    const elsewhere = await desk.send('movePhase', 'ce-scan', { start: '2027-03-01', end: '2027-03-12' })
    expect(asked()).toEqual([true, 1])
    await desk.undo(elsewhere.undo)
    const { undo } = await desk.send('movePhase', 'ce-scan', { start: '2027-03-01', end: '2027-03-05' })
    expect(asked()).toEqual([false, 0])
    await desk.undo(undo)
    expect(asked()).toEqual([true, 1])
  })
  test('taking in a report plans it, declining needs a reason and cancels it', async () => {
    const desk = openDesk()
    await desk.send('acceptIssue', 'FW-228', { assignee: 'jonas', estimate: 1, cycle: 30, priority: 'medium' })
    expect(desk.issue('FW-228')).toMatchObject({ status: 'todo', assignee: 'jonas', estimate: 1, cycle: 30, week: '2027-02-15' })
    expect(planned(desk, '30').scope).toBe(35)
    const other = openDesk()
    expect((await other.send('declineIssue', 'FW-228', { reason: '' })).refused).toHaveProperty('reason')
    await other.send('declineIssue', 'FW-228', { reason: 'Rev B is not built any more.' })
    expect(other.issue('FW-228').status).toBe('cancelled')
    expect(waiting(other)).toEqual(['review', 'dates', 'question'])
  })
  test('the answer to the question takes it from the list, a word beside it does not', async () => {
    const desk = openDesk()
    await desk.send('addComment', 'FW-214', { text: '@Tomasz which board was it?' })
    expect(waiting(desk)).toEqual(['review', 'dates', 'report', 'question'])
    await desk.send('addComment', 'FW-214', { text: '3 µA are fine for the pilot, not for the series.', answers: 'a5' })
    expect(waiting(desk)).toEqual(['review', 'dates', 'report'])
    expect((await desk.send('addComment', 'FW-214', { text: 'Yes.', answers: 'nothing' })).refused).toMatchObject({ status: '404' })
  })
})

describe('the questions in the history', () => {
  test('an answer is for the one question it names; whoever asked after them still waits', async () => {
    const desk = openDesk()
    const asks = () => desk.read('today').requests.filter(({ kind }) => kind === 'question')
    desk.engine.context.insert('entries', { id: 'q2', issue: 'FW-214', by: 'jonas', at: '2027-02-10T09:00:00', text: '@Ines shall I order ten more boards?' })
    expect(asks().map(({ by }) => by)).toEqual(['tomasz'])
    await desk.send('addComment', 'FW-214', { text: 'Fine for the pilot.', answers: 'a5' })
    expect(asks().map(({ by }) => by)).toEqual(['jonas'])
    await desk.send('addComment', 'FW-214', { text: 'Yes, ten.', answers: 'q2' })
    expect(asks()).toEqual([])
  })
})

describe('the rules an issue follows', () => {
  test('a report has no status, no cycle and no week until it is accepted', async () => {
    const desk = openDesk()
    for (const patch of [{ cycle: 30 }, { status: 'todo' }, { week: '2027-02-15' }]) expect((await desk.send('updateIssue', 'FW-228', patch)).refused).toMatchObject({ reason: 'notAccepted', issue: 'FW-228' })
    const before = rows(desk)
    expect((await desk.send('bulkUpdateIssues', undefined, { ids: ['FW-219', 'FW-228'], cycle: 30 })).refused).toMatchObject({ reason: 'notAccepted' })
    expect(rows(desk)).toEqual(before)
  })
  test('nor a person, an estimate or a priority; its words can be put right', async () => {
    const desk = openDesk()
    for (const patch of [{ assignee: 'jonas' }, { estimate: 2 }, { priority: 'urgent' }]) expect((await desk.send('updateIssue', 'FW-228', patch)).refused).toMatchObject({ reason: 'notAccepted' })
    expect((await desk.send('updateIssue', 'FW-228', { title: 'Display stays dark after a night at -10 °C' })).refused).toBeUndefined()
  })
  test('whoever takes over what is in review does not review it', async () => {
    const desk = openDesk()
    await desk.send('updateIssue', 'FW-209', { assignee: 'ines' })
    const { status, assignee, reviewer } = desk.issue('FW-209')
    expect([status, assignee]).toEqual(['review', 'ines'])
    expect(reviewer).not.toBe('ines')
    expect(waiting(desk)).not.toContain('review')
  })
  test('opened again it is work of this cycle, and says from which it came', async () => {
    const desk = openDesk()
    const old = desk.engine.store.tables.issues.find(({ status, cycle }) => status === 'done' && cycle === 28)!
    await desk.send('updateIssue', old.id, { status: 'doing' })
    expect(desk.issue(old.id)).toMatchObject({ status: 'doing', cycle: 29, added: '2027-02-10', rolled: [{ cycle: 28, added: old.added, days: old.estimate!, to: 29 }] })
    expect(desk.read('cycle', { number: '28' }).days.every(({ scope }) => scope >= 69)).toBe(true)
    expect(desk.read('cycle', { number: '29' }).scope).toBe(70 + old.estimate!)
  })
  test('what a release asks for is not deleted, alone or among others', async () => {
    const desk = openDesk()
    const before = rows(desk)
    expect((await desk.send('deleteIssue', 'FW-221')).refused).toMatchObject({ reason: 'gateAsks', issue: 'FW-221', gate: 'Release for pilot' })
    expect((await desk.send('bulkDeleteIssues', undefined, { ids: ['FW-217', 'FW-221'] })).refused).toMatchObject({ reason: 'gateAsks' })
    expect(rows(desk)).toEqual(before)
  })
  test('a text that was written from an older one does not take the place of the new one', async () => {
    const desk = openDesk()
    const was = desk.issue('FW-214').text!
    await desk.send('tickTask', 'FW-214', { index: 2, text: '100 dips on three boards without a loss', done: true })
    expect((await desk.send('updateIssue', 'FW-214', { text: `${was}\n\nMeasured at 3.1 V.`, textWas: was })).refused).toMatchObject({ reason: 'textChanged', issue: 'FW-214', person: 'Ines Kallweit' })
    expect(desk.issue('FW-214').text).toContain('- [x] 100 dips')
  })
  test('done together, none is in the way of another, whichever was ticked first', async () => {
    for (const ids of [['FW-214', 'HW-88'], ['HW-88', 'FW-214']]) {
      const desk = openDesk()
      expect((await desk.send('bulkUpdateIssues', undefined, { ids, status: 'done' })).refused).toBeUndefined()
      expect(ids.map((id) => desk.issue(id).status)).toEqual(['done', 'done'])
    }
  })
  test('an estimate is half days from 0.5 to 20, wherever it comes from', async () => {
    const desk = openDesk()
    for (const estimate of [0, 0.3, 21, 400]) {
      expect((await desk.send('updateIssue', 'FW-217', { estimate })).refused).toHaveProperty('estimate')
      expect((await desk.send('acceptIssue', 'FW-228', { assignee: 'jonas', estimate, cycle: 30, priority: 'medium' })).refused).toHaveProperty('estimate')
    }
  })
  test('what is taken out of its cycle is in the backlog, also when it was begun', async () => {
    const desk = openDesk()
    await desk.send('updateIssue', 'FW-214', { cycle: null })
    expect(desk.issue('FW-214')).toMatchObject({ cycle: null, week: null, status: 'backlog', started: null })
  })
  test('whoever is to review it now finds it on their Today', async () => {
    const desk = openDesk()
    const other = desk.engine.store.tables.issues.find(({ status, reviewer, assignee }) => status === 'review' && reviewer !== 'ines' && assignee !== 'ines')!
    await desk.send('updateIssue', other.id, { reviewer: 'ines' })
    expect(desk.read('today').requests).toContainEqual(expect.objectContaining({ kind: 'review', issue: other.id }))
  })
  test('nothing goes back into Triage, and what is done keeps its cycle', async () => {
    const desk = openDesk()
    expect((await desk.send('updateIssue', 'FW-217', { status: 'triage' })).refused).toMatchObject({ reason: 'notReported', issue: 'FW-217' })
    const done = desk.engine.store.tables.issues.find(({ status, cycle }) => status === 'done' && cycle === 29)!
    const before = rows(desk)
    for (const cycle of [null, 30]) expect((await desk.send('bulkUpdateIssues', undefined, { ids: ['FW-219', done.id], cycle })).refused).toMatchObject({ reason: 'finished', issue: done.id })
    expect(rows(desk)).toEqual(before)
  })
  test('a number is given once: not again after its issue was deleted, nor after that was taken back', async () => {
    const desk = openDesk()
    await desk.send('deleteIssue', 'FW-228')
    expect(await desk.send('createIssue', undefined, { title: 'Order the screws', team: 'FW' })).toMatchObject({ id: 'FW-229' })
    const other = openDesk()
    await other.undo((await other.send('deleteIssue', 'FW-228')).undo)
    expect(other.issue('FW-228').status).toBe('triage')
  })
  test('two links taken away in one moment are both gone, and one that is there already is there once', async () => {
    const desk = openDesk()
    await desk.send('linkIssue', 'FW-217', { other: 'FW-219', remove: false })
    await desk.send('linkIssue', 'FW-217', { other: 'HW-88', remove: false })
    await desk.send('linkIssue', 'FW-217', { other: 'HW-88', remove: false })
    expect(desk.issue('FW-217').blockedBy).toEqual(expect.arrayContaining(['FW-219', 'HW-88']))
    expect(desk.issue('FW-217').blockedBy.filter((id) => id === 'HW-88')).toHaveLength(1)
    await Promise.all(['FW-219', 'HW-88'].map((other) => desk.send('linkIssue', 'FW-217', { other, remove: true })))
    expect(desk.issue('FW-217').blockedBy.filter((id) => ['FW-219', 'HW-88'].includes(id))).toEqual([])
  })
  test('nothing is done while it waits; a finished blocker lets it go on', async () => {
    const desk = openDesk()
    expect((await desk.send('moveIssue', 'FW-214', { status: 'done', position: 5 })).refused).toMatchObject({ reason: 'waits', issue: 'FW-214', others: 'HW-88' })
    expect(desk.issue('FW-214')).toMatchObject({ status: 'doing', blocked: true })
    await desk.send('moveIssue', 'HW-88', { status: 'done', position: 5 })
    expect(desk.issue('FW-214')).toMatchObject({ blocked: false, blockedBy: ['HW-88'] })
    expect(desk.engine.store.tables.entries.filter(({ issue }) => issue === 'FW-214').at(-1)).toMatchObject({ by: 'ines', change: { what: 'released', issue: 'HW-88' } })
    expect((await desk.send('moveIssue', 'FW-214', { status: 'done', position: 5 })).refused).toBeUndefined()
    expect(desk.issue('FW-221').blocked).toBe(false)
  })
  test('begun, done and back again: the dates follow the status', async () => {
    const desk = openDesk()
    await desk.send('updateIssue', 'FW-217', { status: 'doing' })
    expect(desk.issue('FW-217')).toMatchObject({ started: '2027-02-10', finished: null, age: 1 })
    await desk.send('updateIssue', 'FW-217', { status: 'review' })
    expect(desk.issue('FW-217').reviewer).toBe('tomasz')
    await desk.send('updateIssue', 'FW-217', { status: 'done' })
    expect(desk.issue('FW-217').finished).toBe('2027-02-10')
    await desk.send('updateIssue', 'FW-217', { status: 'doing' })
    expect(desk.issue('FW-217')).toMatchObject({ started: '2027-02-10', finished: null })
  })
  test('nobody reviews their own work, nor what they have sent there themselves', async () => {
    const desk = openDesk()
    await desk.send('moveIssue', 'FW-214', { status: 'review', position: 5 })
    expect(desk.issue('FW-214')).toMatchObject({ assignee: 'tomasz', reviewer: 'leyla' })
    expect(waiting(desk)).not.toContain('FW-214')
  })
  test('week and cycle follow each other', async () => {
    const desk = openDesk()
    await desk.send('updateIssue', 'APP-138', { cycle: 30 })
    expect(desk.issue('APP-138')).toMatchObject({ cycle: 30, week: '2027-02-15', status: 'todo' })
    await desk.send('planIssue', 'APP-139', { person: 'priya', week: '2027-02-22' })
    expect(desk.issue('APP-139')).toMatchObject({ cycle: 30, week: '2027-02-22' })
    await desk.send('updateIssue', 'APP-139', { cycle: null })
    expect(desk.issue('APP-139')).toMatchObject({ cycle: null, week: null, status: 'backlog' })
    await desk.send('planIssue', 'FW-192', { person: 'jonas', week: '2027-02-08' })
    expect(desk.issue('FW-192')).toMatchObject({ cycle: 29, status: 'todo', assignee: 'jonas', added: '2027-02-10' })
  })
  test('a person of another team, a circle and a closed cycle are refused, each with its reason', async () => {
    const desk = openDesk()
    expect((await desk.send('planIssue', 'APP-139', { person: 'tomasz', week: '2027-02-08' })).refused).toMatchObject({ reason: 'otherTeam', person: 'Tomasz Wieczorek', team: 'APP' })
    expect((await desk.send('updateIssue', 'FW-214', { blockedBy: ['HW-88', 'FW-221'] })).refused).toMatchObject({ reason: 'circle', issue: 'FW-214', other: 'FW-221' })
    expect((await desk.send('updateIssue', 'FW-217', { cycle: 28 })).refused).toMatchObject({ reason: 'cycleClosed', cycle: '28' })
  })
  test('a new issue gets the next number of its team', async () => {
    const desk = openDesk()
    expect(await desk.send('createIssue', undefined, { title: 'Log the supply dips', team: 'FW', status: 'todo', cycle: 29, assignee: 'jonas', estimate: 1 })).toMatchObject({ id: 'FW-229', status: 'todo', week: '2027-02-08' })
    expect(await desk.send('createIssue', undefined, { title: 'Spare wall plates', team: 'HW' })).toMatchObject({ id: 'HW-98', status: 'backlog' })
    expect(desk.engine.store.tables.entries.filter(({ issue }) => issue === 'FW-229')).toHaveLength(1)
  })
  test('a box in the text is turned over, and only that one', async () => {
    const desk = openDesk()
    const before = desk.issue('FW-214').text!
    await desk.send('tickTask', 'FW-214', { index: 2, text: '100 dips on three boards without a loss', done: true })
    expect(desk.issue('FW-214').text).toBe(before.replace('- [ ] 100 dips', '- [x] 100 dips'))
    // It says what the box shall be: two people who tick it at once have ticked it.
    await desk.send('tickTask', 'FW-214', { index: 2, text: '100 dips on three boards without a loss', done: true })
    expect(desk.issue('FW-214').text).toContain('- [x] 100 dips')
    expect((await desk.send('tickTask', 'FW-214', { index: 2, text: 'Something else', done: true })).refused).toMatchObject({ reason: 'taskGone' })
  })
})

describe('cycles and phases', () => {
  test('what moves to the next cycle takes the scope down from today on, the days before keep it', async () => {
    const desk = openDesk()
    await desk.send('approveReview', 'FW-209', {})
    await desk.send('updateIssue', 'HW-88', { status: 'done' })
    await desk.send('bulkUpdateIssues', undefined, { ids: ['APP-138'], cycle: 30 })
    expect(planned(desk, '29')).toEqual({ scope: 67, done: 42, forecast: 54 })
    expect(desk.read('cycle').days.map(({ scope }) => scope)).toEqual([64, 65, 67, 69, 70, 70, 70, 67, 67, 67])
    expect(desk.read('cycle').changes.at(-1)).toMatchObject({ issue: 'APP-138', days: -3 })
    expect(planned(desk, '30').scope).toBe(37)
  })
  test('closing freezes 70 and 38, and 32 days go on: 66 of 67', async () => {
    const desk = openDesk()
    expect(await desk.send('closeCycle', '29', {})).toMatchObject({ cycle: 30 })
    expect(desk.engine.context.get('cycles', '29')).toMatchObject({ state: 'done', planned: 70, done: 38 })
    expect(desk.read('cycle')).toMatchObject({ number: 30, scope: 66, capacity: 67 })
    expect(desk.read('issueCounts')).toMatchObject({ current: 36, next: 0, cycles: { current: 30, next: 31 } })
    expect((await desk.send('closeCycle', '29', {})).refused).toMatchObject({ reason: 'cycleClosed' })
    const other = openDesk()
    await other.send('closeCycle', '29', { backlog: ['HW-90'] })
    expect(other.issue('HW-90')).toMatchObject({ status: 'backlog', cycle: null, week: null })
    expect(other.read('cycle').scope).toBe(65)
  })
  test('what came into the running cycle and went again stands there twice, and the changes add up to what it holds', async () => {
    const desk = openDesk()
    await desk.send('updateIssue', 'FW-219', { cycle: 30 })
    const { changes, scope, planned: first } = desk.read('cycle')
    expect(changes.filter(({ issue }) => issue === 'FW-219').map(({ at, days }) => [at, days])).toEqual([['2027-02-04', 2], ['2027-02-10', -2]])
    expect(changes.reduce((sum, { days }) => sum + days, first)).toBe(scope)
  })
  test('closed, a cycle keeps what it began with and what changed in it, and the one before keeps what it left', async () => {
    const desk = openDesk()
    const [before, last] = [desk.read('cycle'), desk.read('cycle', { number: '28' })]
    await desk.send('closeCycle', '29', {})
    const after = desk.read('cycle', { number: '29' })
    expect([after.planned, after.changes, after.scope]).toEqual([before.planned, before.changes, 70])
    expect(desk.read('cycle', { number: '28' }).teams).toEqual(last.teams)
    expect(last.teams[0]!.left).toBeGreaterThan(0)
  })
  test('another estimate for what moved on changes nothing in the cycle it moved on from', async () => {
    const desk = openDesk()
    const { teams, days } = desk.read('cycle', { number: '28' })
    const rolled = () => desk.read('cyclePage', { number: '28' }).rolled.map(({ id, estimate }) => [id, estimate])
    const then = rolled()
    await desk.send('updateIssue', 'FW-218', { estimate: 5 })
    expect([desk.read('cycle', { number: '28' }).teams, desk.read('cycle', { number: '28' }).days, rolled()]).toEqual([teams, days, then])
    expect(desk.read('cycle').scope).toBe(74)
  })
  test('nor does one for what left a cycle while it ran', async () => {
    const desk = openDesk()
    const [{ id }, days] = [desk.issue('HW-90'), desk.issue('HW-90').estimate!]
    await desk.send('updateIssue', id, { cycle: 30 })
    await desk.send('updateIssue', id, { estimate: 5 })
    const { planned, changes } = desk.read('cycle')
    expect([planned, changes.find(({ issue }) => issue === id)?.days]).toEqual([64, -days])
  })
  test('a closed cycle knows how much went on and how much went back', async () => {
    const desk = openDesk()
    const open = desk.read('cyclePage').open
    await desk.send('closeCycle', '29', { backlog: open.filter(({ id }) => id !== 'FW-219').map(({ id }) => id) })
    expect(desk.read('cycle', { number: '29' }).teams[0]).toMatchObject({ left: 32, back: 30 })
  })
  test('closing plans what goes on into the week in which its person has room', async () => {
    const desk = openDesk()
    const open = desk.engine.store.tables.issues.filter(({ cycle, status }) => cycle === 29 && status !== 'done').map(({ id }) => id)
    await desk.send('closeCycle', '29', { backlog: open.filter((id) => id !== 'FW-219') })
    expect(desk.issue('FW-219')).toMatchObject({ cycle: 30, week: '2027-02-22' })
    const { cells } = desk.read('workload').rows.find(({ person }) => person.id === desk.issue('FW-219').assignee)!
    expect(cells.filter(({ days, free }) => days > free)).toEqual([])
  })
  test('a phase takes along what waits for it; a booked one only moves when it is rebooked', async () => {
    const desk = openDesk()
    const answer = await desk.send('movePhase', 'fw-radio', { start: '2027-02-01', end: '2027-03-05' })
    expect(answer.moved).toHaveLength(2)
    expect(desk.read('plan').conflicts).toEqual([{ phase: 'ce-lab', after: 'ce-scan', days: 5 }])
    expect((await desk.send('movePhase', 'ce-lab', { start: '2027-04-19', end: '2027-04-30' })).refused).toMatchObject({ reason: 'phaseBooked' })
    await desk.send('movePhase', 'ce-lab', { start: '2027-04-19', end: '2027-04-30', rebook: true })
    expect(desk.read('plan').conflicts).toEqual([])
    expect((await desk.send('linkPhases', 'fw-core', { after: 'fw-rc' })).refused).toMatchObject({ reason: 'phaseCircle' })
    expect((await desk.send('deletePhase', 'ce-lab')).refused).toMatchObject({ reason: 'phaseKept' })
  })
  test('a link moves nothing: what begins too early then is seen, and somebody decides', async () => {
    const desk = openDesk()
    const { start, end } = desk.engine.context.get('phases', 'ce-scan')
    await desk.send('linkPhases', 'ce-scan', { after: 'fw-rc' })
    expect(desk.engine.context.get('phases', 'ce-scan')).toMatchObject({ start, end })
    expect(desk.read('plan').conflicts.map(({ phase, after }) => [phase, after])).toEqual([['ce-scan', 'fw-rc']])
  })
  test('an issue with nobody, or in no week, is not planned yet; out of the plan it is in the backlog', async () => {
    const desk = openDesk()
    const waits = () => desk.read('workload').unplanned.map(({ id }) => id)
    const { id } = await desk.send('createIssue', undefined, { title: 'Label for the box', team: 'HW', cycle: 29 })
    expect(waits()).toContain(id as string)
    await desk.send('planIssue', id as string, { person: 'bjoern', week: '2027-02-15' })
    expect(waits()).not.toContain(id as string)
    await desk.send('planIssue', 'FW-206', { person: null, week: null })
    expect(desk.issue('FW-206')).toMatchObject({ status: 'backlog', cycle: null, week: null, started: null })
    expect(waits()).toContain('FW-206')
  })
  test('taken out of its cycle, what was begun is in the backlog as well, not in no list', async () => {
    const desk = openDesk()
    expect(desk.issue('FW-214').status).toBe('doing')
    await desk.send('updateIssue', 'FW-214', { cycle: null })
    expect(desk.issue('FW-214')).toMatchObject({ status: 'backlog', cycle: null, week: null, started: null })
  })
  test('what runs keeps its first day and does not end in the past', async () => {
    const desk = openDesk()
    const move = async (start: string, end: string) => (await desk.send('movePhase', 'fw-radio', { start, end })).refused?.['reason']
    expect([await move('2027-02-08', '2027-02-19'), await move('2027-02-01', '2027-02-05'), await move('2027-02-01', '2027-02-10')]).toEqual(['phaseRuns', 'phaseRuns', undefined])
  })
  test('a slot that was booked is not offered again', async () => {
    const desk = openDesk()
    await desk.send('movePhase', 'ce-lab', { start: '2027-04-19', end: '2027-04-30', rebook: true })
    expect(desk.engine.context.get('phases', 'ce-lab').fixed).toEqual({ why: 'Booked with the lab', cost: 4800, currency: 'EUR' })
  })
  test('a phase is added after another one, renamed, done, and taken out with all that hangs on it', async () => {
    const desk = openDesk()
    expect((await desk.send('createPhase', undefined, { project: 'fw10', name: 'Hand-over', start: '2027-03-26', end: '2027-03-22' })).refused).toHaveProperty('end')
    const { id } = await desk.send('createPhase', undefined, { project: 'fw10', name: ' Hand-over ', start: '2027-03-22', end: '2027-03-26', after: ['fw-rc'] })
    const phase = () => desk.read('plan').projects.find(({ id: project }) => project === 'fw10')!.phases.find((each) => each.id === id)
    expect(phase()).toMatchObject({ name: 'Hand-over', after: ['fw-rc'] })
    await desk.send('updatePhase', id as string, { done: true })
    expect((await desk.send('movePhase', id as string, { start: '2027-03-29', end: '2027-04-02' })).refused).toMatchObject({ reason: 'phaseDone' })
    await desk.send('deletePhase', 'ce-doc')
    expect(desk.engine.context.get('gates', 'g-sale').needs.map(({ phase: asked }) => asked)).toEqual(['tr-eval'])
    await desk.send('deletePhase', 'ce-scan')
    expect(desk.engine.context.get('phases', 'ce-lab').after).toEqual(['pi-build'])
    // Nobody is asked about the dates of what is gone.
    expect(waiting(desk)).toEqual(['review', 'report', 'question'])
  })
  test('a gate moves with what it asks for, by hand until all have signed, and holds nothing up', async () => {
    const desk = openDesk()
    const day = (id: string) => desk.engine.context.get('gates', id).date
    await desk.send('linkPhases', 'g-pilot', { after: 'fw-radio' })
    await desk.send('movePhase', 'fw-radio', { start: '2027-02-01', end: '2027-03-05' })
    expect(day('g-pilot')).toBe('2027-03-05')
    await desk.send('moveGate', 'g-pilot', { date: '2027-03-12' })
    expect(day('g-pilot')).toBe('2027-03-12')
    expect((await desk.send('moveGate', 'g-design', { date: '2027-03-12' })).refused).toMatchObject({ reason: 'gateSigned' })
    expect((await desk.send('linkPhases', 'fw-rc', { after: 'g-pilot' })).refused).toMatchObject({ reason: 'afterGate' })
    expect((await desk.send('linkPhases', 'g-design', { after: 'fw-radio' })).refused).toMatchObject({ reason: 'gateSigned' })
    await desk.send('linkPhases', 'g-pilot', { after: 'fw-radio', remove: true })
    expect(desk.engine.context.get('gates', 'g-pilot').needs.some(({ phase }) => phase === 'fw-radio')).toBe(false)
  })
  test('a gate is signed once everything is true, by who signs it', async () => {
    const desk = openDesk()
    expect((await desk.send('signGate', 'g-pilot')).refused).toMatchObject({ reason: 'gateNotReady' })
    expect((await desk.send('signGate', 'g-sale')).refused).toMatchObject({ reason: 'notASigner' })
  })
})

test('every call can be taken back, and all of them together lead to the first moment', async () => {
  const desk = openDesk()
  const start = rows(desk)
  const steps: [string, string | undefined, object?][] = [
    ['approveReview', 'FW-209', {}], ['decideProposal', 'p1', { accept: true }], ['acceptIssue', 'FW-228', { assignee: 'jonas', estimate: 1, cycle: 30, priority: 'high' }], ['addComment', 'FW-214', { text: 'Yes.' }],
    ['requestChanges', 'FW-206', { text: 'Not yet.' }], ['declineIssue', 'HW-97', { reason: 'Known.' }], ['createIssue', undefined, { title: 'New', team: 'FW', cycle: 29 }], ['updateIssue', 'FW-229', { title: 'Newer', labels: ['bug'], due: '2027-02-12' }],
    ['moveIssue', 'FW-214', { status: 'review', position: 12.5 }], ['tickTask', 'FW-214', { index: 2, text: '100 dips on three boards without a loss', done: true }], ['bulkUpdateIssues', undefined, { ids: ['FW-219', 'APP-138'], cycle: 30 }], ['planIssue', 'FW-223', { person: 'jonas', week: '2027-02-15' }],
    ['applyPlan', undefined, { moves: [{ issue: 'APP-139', person: 'priya', week: '2027-02-15' }] }], ['deleteIssue', 'HW-88'], ['bulkDeleteIssues', undefined, { ids: ['FW-219', 'HW-90'] }], ['movePhase', 'fw-radio', { start: '2027-02-01', end: '2027-03-05' }], ['linkPhases', 'ap-store', { after: 'pi-build' }],
    ['createPhase', undefined, { project: 'fw10', name: 'Hand-over', start: '2027-04-05', end: '2027-04-09', after: ['fw-rc'] }], ['updatePhase', 'fw-radio', { done: true }], ['moveGate', 'g-pilot', { date: '2027-03-12' }], ['linkPhases', 'g-pilot', { after: 'pi-build' }], ['deletePhase', 'ce-scan'],
    ['postUpdate', 'cert', { health: 'offTrack', text: 'The pre-scan runs into the lab.' }], ['updateIssue', 'FW-217', { status: 'done' }], ['closeCycle', '29', { backlog: ['HW-91'] }], ['markNotificationRead', 'n1'], ['markAllNotificationsRead', undefined],
  ]
  const tokens: string[] = []
  for (const [name, id, body] of steps) {
    const before = rows(desk)
    const { undo, refused } = await desk.send(name, id, body)
    expect([name, refused, typeof undo]).toEqual([name, undefined, 'string'])
    await desk.undo(undo)
    expect([name, rows(desk)]).toEqual([name, before])
    tokens.push((await desk.send(name, id, body)).undo!)
  }
  for (const token of tokens.reverse()) await desk.undo(token)
  expect(rows(desk)).toEqual(start)
})

test('what the bell says is written when it is read, in the language of the page', () => {
  const titles = (): string[] => openDesk().engine.context.tables.notifications.map((row) => tables.notifications.show(openDesk().engine.context)(row).title)
  expect(titles()).toEqual(['Björn Ekdahl finished HW-87 Fixture for the end-of-line test', 'Ruth Zellmer wrote a note on Radio certification', 'Priya Raghunathan added APP-139 to cycle 29'])
  document.documentElement.lang = 'de'
  try { expect(titles()[1]).toBe('Ruth Zellmer hat eine Notiz zu Radio certification geschrieben') } finally { document.documentElement.lang = 'en' }
})
