// The assistant answers from the tables as they are, in both languages, and writes only after a yes.
import { afterEach, expect, test } from 'bun:test'
import type { Message } from './model'
import { openDesk, type Desk } from './testing'

afterEach(() => { document.documentElement.lang = 'en' })

const newest = ({ engine }: Desk): Message => engine.context.tables.conversation.at(-1)!
const pass = ({ engine }: Desk, milliseconds: number): void => engine.context.clock.set(engine.context.clock.now() + milliseconds)
async function ask(desk: Desk, text: string): Promise<Message> {
  await desk.send('sendMessage', undefined, { text })
  pass(desk, 10_000)
  return newest(desk)
}
const plain = (text: string): string => text.replace(/\u00a0|\u2009/g, ' ')

test('what stands in the way of the radio, worked out, and the one write it asks for', async () => {
  const desk = openDesk()
  const answer = await ask(desk, 'What stands between us and the radio freeze?')
  expect(plain(answer.text)).toBe([
    'Radio freeze ends on 12 Feb, and 2 issues are still open:', '',
    '- [FW-214](/issues/FW-214) Radio drops off the mesh after a brown-out: in progress for 10 days, waits for [HW-88](/issues/HW-88) (Matteo, due today)',
    '- [FW-221](/issues/FW-221) Freeze the radio parameter table: not begun, waits for [FW-214](/issues/FW-214) (Tomasz, due tomorrow)', '',
    'That is 4 days of work for Tomasz, who has 6 days planned this week and time for 4. [FW-219](/issues/FW-219) can go to Jonas, who has room for it.',
  ].join('\n'))
  expect(answer.steps!.map(({ label, status, detail }) => [label, status, plain(detail ?? '')])).toEqual([['Read when Radio freeze ends', 'done', '12 Feb'], ['Checked what its issues wait for', 'done', '2 open'], ['Added up the week of Tomasz', 'done', '6 of 4 days']])
  expect(answer.approval).toMatchObject({ status: 'pending', writes: [{ title: 'Assign FW-219 to Jonas Riedmüller' }] })
  expect(answer.approval!.writes[0]!.details!.map(({ value }) => plain(value))).toEqual(['Jonas Riedmüller', 'This week, 8 – 12 Feb', '2 days'])

  expect(desk.issue('FW-219').assignee).toBe('tomasz')
  await desk.send('decideWrites', answer.id, { confirm: true })
  expect([desk.issue('FW-219').assignee, newest(desk).approval]).toEqual(['jonas', expect.objectContaining({ status: 'approved', by: 'Ines Kallweit' })])
  expect((await desk.send('decideWrites', answer.id, { confirm: true })).refused).toBeDefined()
  // Asked again it says what is true now, and there is nothing left to hand over.
  const later = await ask(desk, 'And the radio now?')
  expect(later.text).toEndWith('time for 4. That fits into the week.')
  expect(later.approval).toBeUndefined()
})

test('nothing is written after a no, nor when somebody else had it changed before the yes', async () => {
  const desk = openDesk()
  const first = await ask(desk, 'radio freeze')
  await desk.send('decideWrites', first.id, { confirm: false })
  expect([desk.issue('FW-219').assignee, newest(desk).approval!.status]).toEqual(['tomasz', 'declined'])
  const second = await ask(desk, 'radio freeze')
  await desk.send('updateIssue', 'FW-219', { assignee: 'ines' })
  await desk.send('decideWrites', second.id, { confirm: true })
  expect([desk.issue('FW-219').assignee, newest(desk).approval!.error]).toEqual(['ines', 'FW-219 has been changed since. Ask once more.'])
})

test('a yes is about the issue as it stood: planned for another week meanwhile it is asked anew', async () => {
  const desk = openDesk()
  const answer = await ask(desk, 'radio freeze')
  await desk.send('planIssue', 'FW-219', { person: 'tomasz', week: '2027-02-15' })
  await desk.send('decideWrites', answer.id, { confirm: true })
  expect([desk.issue('FW-219'), newest(desk).approval!.error]).toEqual([expect.objectContaining({ assignee: 'tomasz', week: '2027-02-15' }), 'FW-219 has been changed since. Ask once more.'])
})

test('work that several share is said for each of them, and what has nobody as well', async () => {
  const desk = openDesk()
  await desk.send('planIssue', 'FW-221', { person: 'jonas', week: '2027-02-08' })
  const shared = await ask(desk, 'radio freeze')
  expect(plain(shared.text)).toContain('That is 3 days of work for Tomasz, who has 5 days planned this week and time for 4. 1 day are for Jonas, who has 3 days planned this week and time for 4.')
  expect(shared.steps!.filter(({ label }) => label.startsWith('Added up')).map(({ label }) => label)).toEqual(['Added up the week of Tomasz', 'Added up the week of Jonas'])
  await desk.send('updateIssue', 'FW-221', { assignee: null })
  expect(plain((await ask(desk, 'radio freeze')).text)).toContain('have nobody yet.')
})

test('it says who has room, where an issue stands, shows a way through the page, and what it can do', async () => {
  const desk = openDesk()
  expect(plain((await ask(desk, 'Who has room this week?')).text)).toBe('This week 2 people have room:\n\n- Jonas Riedmüller, 2 of 4 days free\n- Carla Meixner, 0.5 of 2.5 days free\n\nTomasz and Priya have more than fits. [Open the workload](/workload)')
  expect(plain((await ask(desk, 'what about fw-219')).text)).toBe('[FW-219](/issues/FW-219) Keep the last 20 faults across a reset. Tomasz Wieczorek, 2 days: not begun.')
  expect((await ask(desk, 'FW-999?')).text).toBe('I know no issue FW-999.')
  expect((await ask(desk, 'Show me how to move the pre-scan')).plan!.steps.map((step) => [step.kind, 'target' in step ? step.target : ''])).toEqual([['navigate', ''], ['click', { action: 'later' }], ['spotlight', expect.anything()], ['click', { action: 'movePhase' }]])
  expect((await ask(desk, 'Good morning')).text).toStartWith('I can tell you')
})

test('stopped it writes no more, and tried again it answers the same question', async () => {
  const desk = openDesk()
  await desk.send('sendMessage', undefined, { text: 'Who has room this week?' })
  pass(desk, 200)
  expect(newest(desk)).toMatchObject({ streaming: true, text: '', steps: [{ status: 'running' }] })
  await desk.send('cancelAnswer', undefined)
  pass(desk, 10_000)
  expect(newest(desk)).toMatchObject({ streaming: false, stopped: true, text: '' })
  await desk.send('retryAnswer', newest(desk).id)
  pass(desk, 10_000)
  expect(newest(desk).text).toStartWith('This week 2 people have room')
  await desk.send('renewConversation', undefined)
  expect(desk.engine.context.tables.conversation).toEqual([])
})

test('in German it answers in German', async () => {
  document.documentElement.lang = 'de'
  const desk = openDesk()
  expect(plain((await ask(desk, 'Was fehlt noch bis zum Radio freeze?')).text)).toStartWith('Radio freeze endet am 12. Feb., und 2 Aufgaben sind noch offen:')
  expect(plain((await ask(desk, 'Wer hat diese Woche noch Platz?')).text)).toContain('Jonas Riedmüller, 2 von 4 Tagen frei')
  expect((await ask(desk, 'Pre-scan verschieben')).text).not.toMatch(/undefined|[{}]/)
})
