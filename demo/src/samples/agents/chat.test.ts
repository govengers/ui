// The conversations: what is answered and from what, other tries, documents and their versions.
import { describe, expect, test } from 'bun:test'
import { commands, perform, type CommandName, type InputOf } from './commands'
import { answers, saidOf } from './data/answers'
import { sectionAt, sections } from './data/questionCases'
import { notice } from './data/notice'
import { startState } from './data/start'
import { chat } from './messages/chat'
import type { Message, State } from './model'
import { advance } from './play/advance'
import { claimOf, doingOf, headingOf, isAnswering, isUnread, passageOf, pathOf, sentBeside, shownOf, stateOf, threadRows } from './rules/chat'
import { liveSetup, resultOf, workingOf } from './rules/tests'
import { sourcesOf } from './chat/lines'
import { deskOf } from './rules/desk'
import { compareTables } from './rules/compareTables'
import { blocksOf } from './rules/documents'
import { answerTo } from './rules/reply'
import { exampleFor, partOf, revise, soundsLikeAWish } from './rules/revise'
import { find, get } from './rules/tables'
import { nov, opening, second } from './rules/time'
import { euros } from './rules/words'

const start = startState(opening)
/** Runs a command `seconds` after the opening, and lets everything happen that was due before. */
function run<Name extends CommandName>(state: State, name: Name, input: InputOf<Name>, seconds = 0): State {
  const outcome = perform(commands[name] as never, wait(state, seconds), input, opening + seconds * second)
  if ('refused' in outcome) throw new Error(`${name}: ${outcome.refused.key}`)
  return outcome.state
}
const refused = <Name extends CommandName>(state: State, name: Name, input: InputOf<Name>): string | undefined => {
  const outcome = perform(commands[name] as never, state, input, opening)
  return 'refused' in outcome ? outcome.refused.key.replace('agents.refused.', '') : undefined
}
const revisedBy = (markdown: string, wish: string): string => {
  const revised = revise({ kind: 'risk', versions: [{ ...get(start, 'docs', 'D-1').versions[0]!, markdown }] }, wish)
  if ('cannot' in revised) throw new Error(revised.cannot)
  return revised.markdown
}
const wait = (state: State, seconds: number): State => advance(state, opening + seconds * second)
const last = (state: State, thread: string): Message => pathOf(state, thread).at(-1)!.message
const ask = (thread: string, text: string, seconds = 0, state = start): State => run(state, 'sendMessage', { thread, text }, seconds)

describe('what the agents know', () => {
  const open = (agent: string): State => ({ ...start, threads: [...start.threads, { ...start.threads[0]!, id: 'T-9', agent }] })
  const working = start.agents.filter((agent) => agent.paused === null)

  test('one that is only a draft answers nobody: not asked, not handed to, not given a task', () => {
    const drafted: State = { ...start, agents: start.agents.map((each) => (each.id === 'refunds' ? { ...each, live: 0 } : each)) }
    expect(refused(drafted, 'startThread', { agent: 'refunds', text: 'How long does a refund take?' })).toBe('notLive')
    expect(refused(drafted, 'sendMessage', { thread: 'T-1', text: '@Refund clerk how long does a refund take?' })).toBe('notLive')
    expect(refused(drafted, 'startTask', { agent: 'refunds', text: 'List the refunds of October' })).toBe('notLive')
  })

  test('every question they suggest is answered by the agent itself, and leads on to nothing unanswered', () => {
    for (const { id, questions } of working) for (const question of questions) {
      const { text } = answerTo(open(id), 'T-9', { text: question, about: [] })
      expect([id, question, /found nothing|not in what I read/.test(text)]).toEqual([id, question, false])
    }
    for (const { by, next = [] } of answers) for (const question of next.filter((each) => !soundsLikeAWish(each))) {
      const { text } = answerTo(open(by[0]!), 'T-9', { text: question, about: [] })
      expect([question, /found nothing|not in what I read/.test(text)]).toEqual([question, false])
    }
  })
  test('every quote stands in its source, every mark has its source, and nothing is listed that is not used', () => {
    for (const { text, cites = [], steps, without } of answers) {
      const marks = [...new Set(`${saidOf(text, start)}`.match(/\[\d+\]/g) ?? [])].sort()
      expect([saidOf(text, start), marks]).toEqual([saidOf(text, start), cites.map(({ n }) => `[${n}]`)])
      for (const { source, quote } of cites) for (const line of quote.split('\n')) expect(get(start, 'sources', source).text).toContain(line)
      for (const step of steps) expect(doingOf(step)).not.toBe(step)
      if (without !== undefined) expect(without.match(/\[\d+\]/g)).toEqual(['[1]'])
    }
    expect(JSON.stringify(answers)).not.toContain('\u2014')
  })
  test('numbers come from the rows: the cars of Saturday do not fit, an extra sailing takes 40 guests', () => {
    const said = (question: string, state = wait(start, 300)): string => answerTo(state, 'T-1', { text: question, about: [] }).text
    expect(said('Do they fit on the 07:05 and the 19:40?')).toContain('70 places for 88 cars')
    expect(said('What does an extra sailing on Sunday cost?')).toContain('€1,654.64')
    expect(said('How full was the 07:05 in October?')).toStartWith('58%')
  })
  test('what it says of the bookings while their system is busy it has counted before, and says so', () => {
    const [busy, back] = [answerTo(start, 'T-1', { text: 'Which sailings are at risk on Saturday?', about: [] }), answerTo(wait(start, 300), 'T-1', { text: 'Which sailings are at risk on Saturday?', about: [] })]
    expect([busy.text.includes('as I counted them at 09:10'), busy.cites!.map(({ source }) => source), busy.breaks]).toEqual([true, ['forecast', 'manual'], undefined])
    expect([back.text.includes('09:10'), back.cites!.map(({ source }) => source)]).toEqual([false, ['forecast', 'manual', 'bookings']])
  })
  test('a source beside the question is where it looks', () => {
    const from = (source: string, text: string, state = start) => answerTo(state, 'T-1', { text, about: [{ kind: 'source', id: source }] })
    expect(from('forecast', 'What is the mean wind at 13:00?')).toMatchObject({ text: '13:00, mean wind 19 m/s, gusts 26 m/s, from NW [1].', cites: [{ source: 'forecast', quote: '| 13:00 | 19 m/s | 26 m/s | NW |' }] })
    expect(from('manual', 'Which wind limit holds at Skerrin?').cites!.map(({ source }) => source)).toContain('manual')
    expect(from('timetable', 'How many guests and cars does the Alma carry?').cites![0]!.quote).toStartWith('The Alma and the Birka carry 220 guests')
    expect(from('forecast', 'Who won the match?')).toMatchObject({ text: 'I found nothing about that in the wind forecast.' })
    expect(from('bookings', 'How many go at 10:10?').breaks).toContain('09:46')
    expect(from('bookings', 'How many go at 10:10?', wait(start, 300)).text).toStartWith('10:10, bookings 41')
  })
  test('the Invoice matcher reads what it compares, and says so when it has found nothing', () => {
    expect(answerTo(start, 'T-3', { text: 'And December?', about: [] })).toMatchObject({ steps: ['Searched the orders and supplier invoices'], text: 'I found nothing about that. I read the orders and supplier invoices. This is what I get asked most:' })
    // The same figures as in the request on the Desk: €483.00 over the order.
    const { body } = get(start, 'requests', 'A-317')
    const [ordered, invoiced] = body.kind === 'difference' ? (['ordered', 'invoiced'] as const).map((side) => body.fields.reduce((all, field) => all * field[side], 1)) : []
    expect(get(start, 'sources', 'orders').text).toContain(`| Amount | ${euros(ordered! * 100)} | ${euros(invoiced! * 100)} |`)
    expect(answerTo(start, 'T-3', { text: 'What was the price in October?', about: [{ kind: 'source', id: 'orders' }] })).toMatchObject({ text: 'October, price per litre €0.780 [1].' })
  })
  test('yesterday leads to no notice about Saturday', () => {
    expect(answerTo(start, 'T-1', { text: 'What did we do on 18 Nov?', about: [] }).next).toBeUndefined()
    expect(answerTo(start, 'T-1', { text: 'Write to the guests', about: [] }).text).toStartWith('The notice about Saturday is ready')
    expect(get(start, 'sources', 'forecast').text).toContain('| 19 m/s | 26 m/s |')
  })
  test('what another agent knows is handed to it, and what nobody knows is said', () => {
    const { text, next } = answerTo(start, 'T-1', { text: 'What is with booking 58213?', about: [] })
    expect([text, next]).toEqual(['That is not in what I read. Refund clerk knows it.', ['@Refund clerk What is with booking 58213?']])
    const handed = ask('T-1', next![0]!)
    expect(get(handed, 'threads', 'T-1').agent).toBe('refunds')
    expect(last(wait(handed, 10), 'T-1').text).toStartWith('Erik Sand moved to the 07:05')
    expect(answerTo(start, 'T-1', { text: 'What woke Jonas on Sunday?', about: [] }).next).toEqual(['@Night watch What woke Jonas on Sunday?'])
    // A word that two of them use sends nobody to the one who means something else by it.
    for (const text of ['Which sailings are at risk on Sunday?', 'And Sunday?', 'What about Sunday?']) expect(answerTo(start, 'T-1', { text, about: [] }).text).toStartWith('I cannot say that yet.')
    for (const text of ['How many bookings are on the 10:10?', 'How many guests are on the 10:10?', 'Is the 13:20 late?']) expect(answerTo(start, 'T-1', { text, about: [] }).text).toStartWith('I found nothing about that.')
    expect(answerTo(start, 'T-1', { text: 'Who won the match?', about: [] }).text).toStartWith('I found nothing about that. I read the operations manual, the wind forecast,')
    expect(refused(start, 'startThread', { agent: 'reviews', text: 'What do guests say about the new café?' })).toBe('paused')
  })
})

describe('an answer', () => {
  test('looks at its sources one after the other, then comes in word by word', () => {
    const state = ask('T-1', 'Write to the guests')
    expect(last(state, 'T-1')).toMatchObject({ from: 'timetable', state: 'thinking', step: 0, words: 0 })
    expect(refused(state, 'sendMessage', { thread: 'T-1', text: 'And?' })).toBe('answering')
    expect(last(wait(state, 1), 'T-1')).toMatchObject({ state: 'thinking', step: 1 })
    expect(shownOf(last(wait(state, 2), 'T-1'))).toStartWith('The notice about')
    expect(last(wait(state, 6), 'T-1')).toMatchObject({ state: 'done', opens: 'D-3', version: 1, writes: null })
  })
  test('stops with what is there, is tried again, and both tries stay', () => {
    const cut = run(ask('T-1', 'Which sailings are at risk on Saturday?'), 'cancelAnswer', { thread: 'T-1' }, 3.2)
    expect(last(cut, 'T-1').state).toBe('stopped')
    expect(wait(cut, 60).messages).toEqual(wait(cut, 3.2).messages.map((each) => find(wait(cut, 60), 'messages', each.id)!))
    const again = wait(run(cut, 'retryAnswer', { message: last(cut, 'T-1').id }, 4), 20)
    expect(pathOf(again, 'T-1').at(-1)!.tries.map(({ state }) => state)).toEqual(['stopped', 'done'])
  })
  test('stops as often as somebody stops it', () => {
    const asked = run(start, 'startThread', { agent: 'handbook', text: 'Who may board without a ticket?' }, 1)
    const cut = run(asked, 'cancelAnswer', { thread: 'T-4' }, 1.2)
    const again = run(cut, 'retryAnswer', { message: last(cut, 'T-4').id }, 2)
    expect(isAnswering(again, 'T-4')).toBeTrue()
    const twice = run(again, 'cancelAnswer', { thread: 'T-4' }, 2.2)
    expect([isAnswering(twice, 'T-4'), stateOf(twice, last(twice, 'T-4'))]).toEqual([false, 'stopped'])
  })
  test('to a wish is tried again from the version it was asked of', () => {
    const again = wait(run(start, 'retryAnswer', { message: 'M-7' }, 1), 12)
    expect(last(again, 'T-1')).toMatchObject({ text: 'Version 2 has the cars: 88 cars on the 3 sailings at risk.', opens: 'D-1', version: 2 })
    expect(get(again, 'docs', 'D-1').versions).toHaveLength(2)
  })
  test('breaks off while the booking system is busy, and goes through once it is back', () => {
    const broken = wait(ask('T-1', 'Do they fit on the 07:05 and the 19:40?'), 10)
    expect(last(broken, 'T-1')).toMatchObject({ state: 'broken', breaks: 'The booking system does not answer. It is back at 09:46.' })
    const again = run(broken, 'retryAnswer', { message: last(broken, 'T-1').id }, 241)
    expect(last(wait(again, 250), 'T-1')).toMatchObject({ state: 'done', breaks: null })
  })
  test('of the Handbook is a run: it is on the Desk, costs what its steps cost, and stops and goes on with it', () => {
    const asked = run(start, 'startThread', { agent: 'handbook', text: 'Who may board without a ticket?' }, 1)
    expect(deskOf(asked, opening).working.map(({ id }) => id)).toContain('R-2424')
    expect(get(wait(asked, 20), 'runs', 'R-2424')).toMatchObject({ state: 'done', results: 1, cost: 6, line: 'Answered Maren Toft in 2s' })
    const stopped = run(asked, 'cancelAnswer', { thread: 'T-4' }, 1.5)
    expect([stateOf(stopped, last(stopped, 'T-4')), get(stopped, 'runs', 'R-2424').state]).toEqual(['stopped', 'stopped'])
    const on = run(stopped, 'continueRun', { run: 'R-2424' }, 60)
    expect([isAnswering(on, 'T-4'), last(wait(on, 70), 'T-4').state]).toEqual([true, 'done'])
    const gone = run(run(stopped, 'deleteThread', { thread: 'T-4' }, 60), 'continueRun', { run: 'R-2424' }, 61)
    expect(get(wait(gone, 80), 'runs', 'R-2424').state).toBe('done')
  })
  test('of somebody else is unread until it was looked at', () => {
    expect(start.threads.filter((thread) => isUnread(start, thread)).map(({ id }) => id)).toEqual(['T-3'])
    const answered = wait(start, 5)
    expect(isUnread(answered, get(answered, 'threads', 'T-2'))).toBeTrue()
    const read = run(answered, 'readThread', { thread: 'T-2' }, 6)
    expect(isUnread(read, get(read, 'threads', 'T-2'))).toBeFalse()
  })
})

describe('other tries', () => {
  test('an edited message goes on beside what was said before, and one can go back', () => {
    const edited = wait(run(start, 'editMessage', { message: 'M-4', text: 'How full was the 07:05 in October?' }), 20)
    expect(pathOf(edited, 'T-1').map(({ message }) => message.id)).toEqual(['M-10', 'M-11'])
    expect(pathOf(edited, 'T-1')[0]!.tries.map(({ id }) => id)).toEqual(['M-4', 'M-10'])
    const back = run(edited, 'chooseTry', { message: 'M-4' }, 21)
    expect(pathOf(back, 'T-1').map(({ message }) => message.id)).toEqual(['M-4', 'M-5', 'M-6', 'M-7'])
    // Whatever is said now follows what is shown.
    expect(find(ask('T-1', 'Write to the guests', 22, back), 'messages', 'M-12')!.after).toBe('M-7')
    expect(refused(start, 'editMessage', { message: 'M-6', text: 'Add the cars, please.' })).toBe('sameWords')
  })
})

describe('documents', () => {
  const written = wait(ask('T-1', 'Write to the guests'), 12)
  const revise = (state: State, document: string, wish: string, seconds: number, passage?: string): State => wait(run(state, 'reviseDocument', { document, wish, ...(passage ? { passage } : {}) }, seconds), seconds + 10)

  test('a wish makes the next version and says what is new; the one before stays', () => {
    const state = revise(start, 'D-1', 'Add the ship', 1)
    expect(get(state, 'docs', 'D-1').versions.map(({ n, what }) => [n, what])).toEqual([[1, 'The first one'], [2, 'With the cars'], [3, 'With the ship']])
    expect(last(state, 'T-1')).toMatchObject({ text: 'Version 3 has the ship.', opens: 'D-1', version: 3 })
    const back = run(state, 'takeVersion', { document: 'D-1', version: 1 }, 20)
    expect(get(back, 'docs', 'D-1').versions.at(-1)).toMatchObject({ n: 4, by: 'maren', what: 'As version 1' })
  })
  test('one passage is changed alone, and what cannot be done says what can', () => {
    const passage = 'You can move to the 07:05 or the 19:40 now, free of charge'
    const [before, after] = [get(written, 'docs', 'D-3'), get(revise(written, 'D-3', 'Shorter', 13, passage), 'docs', 'D-3')].map((doc) => doc.versions.at(-1)!.markdown.split('\n\n')) as [string[], string[]]
    expect(after.filter((part, at) => part !== before[at])).toEqual(['Move to the 07:05 or the 19:40 for free, or get your money back. They have 70 places for cars: first come, first served.'])
    // Shorter leaves out how strong the wind gets, and says so; what the guests need stays.
    const shorter = revise(written, 'D-3', 'Shorter', 13)
    expect(last(shorter, 'T-1').text).toMatch(/^Version 2 has \d+ words instead of \d+\. It no longer says how strong the wind gets\.$/)
    expect(get(shorter, 'docs', 'D-3').versions.at(-1)!.markdown).toContain('We decide on Friday at 16:00 and write to you again.')
    expect(last(revise(written, 'D-3', 'Paint it blue', 13), 'T-1')).toMatchObject({ opens: null, text: 'I left it as it is. I can make all of it or one passage shorter, take a passage out, or add the number of the counter.' })
    // Said in the conversation, without naming it, a wish is about the last document.
    expect(last(wait(ask('T-1', 'Make it shorter', 13, written), 30), 'T-1')).toMatchObject({ opens: 'D-3', version: 2 })
  })
  test('a passage is the one that was marked, also where its words stand twice', () => {
    const parts = (state: State): string[] => get(state, 'docs', 'D-3').versions.at(-1)!.markdown.split('\n\n')
    const before = parts(written)
    const marked = wait(run(written, 'reviseDocument', { document: 'D-3', wish: 'Take this out', passage: '16:00', part: 1 }, 13), 25)
    expect(parts(marked).map((part, at) => part === before[at])).toEqual([true, false, true, true, true, true, true])
    expect(partOf(before.join('\n\n'), 'Saturday, 21 Nov 2026: strong wind, sailings at risk')).toBe(0)
  })
  test('a notice keeps something to say: the last of it is not taken out', () => {
    let state = revise(written, 'D-3', 'Only in English', 13)
    for (const at of [20, 40]) state = wait(run(state, 'reviseDocument', { document: 'D-3', wish: 'Remove this', passage: get(state, 'docs', 'D-3').versions.at(-1)!.markdown.split('\n\n')[1]!, part: 1 }, at), at + 10)
    expect(get(state, 'docs', 'D-3').versions.at(-1)!.markdown.split('\n\n')).toHaveLength(2)
    expect(last(state, 'T-1')).toMatchObject({ opens: null, text: 'Nothing would be left of it, so I left it as it is.' })
  })
  test('a number that is to go goes, and one that is not there is said to be missing', () => {
    expect(last(revise(written, 'D-3', 'Remove the phone number', 13), 'T-1')).toMatchObject({ opens: null, text: 'There is no phone number in it, so I left it as it is.' })
    const without = revise(revise(written, 'D-3', 'Add a phone number', 13), 'D-3', 'Remove the phone number', 30)
    expect(get(without, 'docs', 'D-3').versions.map(({ markdown }) => markdown.includes('0800'))).toEqual([false, true, false])
  })
  test('the same guests are asked about once: a notice of another conversation waits for the first', () => {
    const asked = run(written, 'requestSend', { document: 'D-3' }, 12)
    const other = wait(run(asked, 'startThread', { agent: 'timetable', text: 'Write to the guests' }, 13), 30)
    const { opens } = last(other, 'T-4')
    expect(refused(other, 'requestSend', { document: opens! })).toBe('sendElsewhere')
    const declined = run(other, 'decideRequest', { request: asked.requests.at(-1)!.id, answer: 'decline', reason: 'Not yet' }, 31)
    expect([sentBeside(declined, opens!), refused(declined, 'requestSend', { document: opens! })]).toEqual([undefined, undefined])
    const sent = run(other, 'decideRequest', { request: asked.requests.at(-1)!.id, answer: 'approve' }, 31)
    expect(sentBeside(sent, opens!)?.state).toBe('approved')
  })
  test('sending it is a request on the Desk, said in the conversation, once', () => {
    const asked = run(written, 'requestSend', { document: 'D-3' }, 12)
    expect(deskOf(asked, opening).yours.at(-1)!.title).toBe('Send a notice to 126 bookings')
    expect(get(asked, 'requests', last(asked, 'T-1').request!).state).toBe('pending')
    expect(get(asked, 'requests', last(asked, 'T-1').request!).lead).toEndWith('The two other sailings have no place for 18 of their 88 cars.')
    expect([refused(asked, 'requestSend', { document: 'D-3' }), refused(asked, 'deleteThread', { thread: 'T-1' }), refused(asked, 'requestSend', { document: 'D-1' })]).toEqual(['asked', 'sendWaits', 'noNotice'])
  })
  test('what is asked about is one version: a newer one takes its place only when somebody says so', () => {
    const asked = run(written, 'requestSend', { document: 'D-3' }, 12)
    const { id } = asked.requests.at(-1)!
    const body = (state: State) => { const { body: content } = get(state, 'requests', id); if (content.kind !== 'send') throw new Error('not to be sent'); return content }
    const first = get(asked, 'docs', 'D-3').versions[0]!.markdown
    const shorter = revise(asked, 'D-3', 'Shorter', 13)
    expect(get(shorter, 'docs', 'D-3').versions).toHaveLength(2)
    expect(body(shorter)).toMatchObject({ version: 1, text: first })
    // Approved now, the guests get what was read.
    expect(body(run(shorter, 'decideRequest', { request: id, answer: 'approve' }, 30))).toMatchObject({ version: 1, text: first })
    const instead = run(shorter, 'requestSend', { document: 'D-3' }, 30)
    expect([instead.requests.length, body(instead)]).toEqual([asked.requests.length, { ...body(asked), version: 2, text: get(shorter, 'docs', 'D-3').versions[1]!.markdown }])
    expect(refused(instead, 'requestSend', { document: 'D-3' })).toBe('asked')
    // Sent is sent; another version is another request.
    const sent = run(instead, 'decideRequest', { request: id, answer: 'approve' }, 31)
    expect(refused(sent, 'requestSend', { document: 'D-3' })).toBe('sentAlready')
    const again = run(revise(sent, 'D-3', 'Add a phone number', 60), 'requestSend', { document: 'D-3' }, 80)
    expect(again.requests.at(-1)).toMatchObject({ state: 'pending', body: { version: 3 } })
    // Declined, the same words can be asked for once more.
    expect(refused(run(asked, 'decideRequest', { request: id, answer: 'decline', reason: 'Not yet' }, 13), 'requestSend', { document: 'D-3' })).toBeUndefined()
  })
  test('who wrote a document changes and sends it, whoever has the conversation now', () => {
    const handed = wait(ask('T-1', '@Handbook May I bring a dog?', 13, written), 30)
    expect([get(handed, 'threads', 'T-1').agent, last(handed, 'T-1').from]).toEqual(['handbook', 'handbook'])
    const revised = revise(handed, 'D-3', 'Shorter', 31)
    expect(last(revised, 'T-1')).toMatchObject({ from: 'timetable', opens: 'D-3', version: 2 })
    expect(get(revised, 'docs', 'D-3').versions.at(-1)!.by).toBe('timetable')
    const asked = run(revised, 'requestSend', { document: 'D-3' }, 50)
    expect(get(asked, 'runs', asked.requests.at(-1)!.run).agent).toBe('timetable')
    // Its author rests: nobody else does it instead.
    const paused = run(handed, 'pauseAgent', { agent: 'timetable', paused: true }, 31)
    expect([refused(paused, 'reviseDocument', { document: 'D-3', wish: 'Shorter' }), refused(paused, 'requestSend', { document: 'D-3' })]).toEqual(['paused', 'paused'])
    // Handed over with a wish, the other one is asked something of its own.
    expect(last(wait(ask('T-1', '@Handbook Make it shorter', 13, written), 30), 'T-1')).toMatchObject({ from: 'handbook', opens: null })
  })
  test('the yes to a document that was deleted is no yes to one that is written later', () => {
    const begun = wait(run(start, 'startThread', { agent: 'timetable', text: 'Write to the guests' }, 1), 20)
    const { thread, opens } = last(begun, begun.threads.at(-1)!.id)
    const asked = run(begun, 'requestSend', { document: opens! }, 21)
    const sent = run(asked, 'decideRequest', { request: asked.requests.at(-1)!.id, answer: 'approve' }, 22)
    const again = wait(run(run(sent, 'deleteThread', { thread }, 60), 'startThread', { agent: 'timetable', text: 'Write to the guests' }, 61), 80)
    const next = last(again, again.threads.at(-1)!.id)
    expect([next.thread === thread, next.opens === opens]).toEqual([false, false])
    expect(refused(again, 'requestSend', { document: next.opens! })).toBeUndefined()
  })
  test('a document belongs to one conversation: in another one it is written again, also when the first is gone', () => {
    for (const [agent, text, title] of [['timetable', 'Which sailings are at risk on Saturday?', 'Saturday, 21 Nov: sailings at risk'], ['invoices', 'How did the price of our fuel move since August?', 'Fuel price since August']] as const) {
      const from = agent === 'timetable' ? 'T-1' : 'T-3'
      for (const before of [start, run(run(start, 'startThread', { agent, text: 'Who won the match?' }, 1), 'deleteThread', { thread: from }, 20)]) {
        const asked = wait(run(before, 'startThread', { agent, text }, 30), 60)
        const thread = asked.threads.at(-1)!.id
        const { opens, version } = last(asked, thread)
        expect(get(asked, 'docs', opens!)).toMatchObject({ thread, title, versions: [{ n: 1, by: agent }] })
        expect(version).toBe(1)
        // A wish is about the one that stands here.
        expect(get(wait(run(asked, 'reviseDocument', { document: opens!, wish: agent === 'timetable' ? 'Add the cars' : 'Add percentages' }, 61), 80), 'docs', opens!).versions).toHaveLength(2)
      }
    }
    // In its own conversation it is the same one.
    expect(last(wait(ask('T-1', 'Which sailings are at risk on Saturday?'), 20), 'T-1')).toMatchObject({ opens: 'D-1', version: 2 })
  })
  test('asked for a second time it is written again only when it says something else', () => {
    const twice = wait(ask('T-1', 'Write to the guests', 13, written), 30)
    expect(get(twice, 'docs', 'D-3').versions).toHaveLength(1)
    const shorter = revise(twice, 'D-3', 'Shorter', 31)
    expect(get(wait(ask('T-1', 'Write to the guests', 50, shorter), 60), 'docs', 'D-3').versions.map(({ what }) => what)).toEqual(['The first one', 'Shorter', 'Written again'])
  })
  test('of two versions a table says row by row what changed', () => {
    const [one, two] = get(start, 'docs', 'D-1').versions.map(({ markdown }) => blocksOf(markdown))
    expect([one![1]!.text, two![1]!.text]).toEqual(['10:10, Mean wind 17 m/s, Bookings 41', '10:10, Mean wind 17 m/s, Bookings 41, Cars 29'])
  })
})

describe('an answer that was wrong as a question of the test', () => {
  const told = run(wait(start, 30), 'rateAnswer', { message: 'M-9', liked: false, why: 'Loose ones are in another section' })
  const keep = (right: number | null, title = 'How many loose batteries per car?') => ({ message: 'M-9', title, right })
  test('is asked again of every version, and the one that gave it gets it wrong', () => {
    const kept = run(told, 'keepQuestion', keep(71))
    const question = kept.cases.find((each) => each.from === 'M-9')!
    expect([question.set, question.n, question.right, question.story]).toEqual(['handbook-questions', kept.cases.filter((each) => each.set === 'handbook-questions').length, 71, 'Asked in the chat. What was wrong with the answer: Loose ones are in another section.'])
    expect(resultOf(question, workingOf(liveSetup(get(kept, 'agents', 'handbook'))))).toEqual({ amount: 74, right: false, asked: false })
    expect(refused(kept, 'keepQuestion', keep(71))).toBe('keptCase')
  })
  test('needs its words and a section there is; one that says a person decides is none', () => {
    expect([refused(told, 'keepQuestion', keep(null)), refused(told, 'keepQuestion', keep(99)), refused(told, 'keepQuestion', keep(71, ' '))]).toEqual(['section', 'section', 'empty'])
    expect(run(told, 'keepQuestion', keep(0)).cases.at(-1)!.right).toBe(0)
    expect(refused(start, 'keepQuestion', { ...keep(71), message: 'M-5' })).toBe('noSet')
  })
  test('the books the agents read and the questions name the same sections', () => {
    for (const id of ['manual', 'terms']) for (const [, chapter, part, name] of get(start, 'sources', id).text.matchAll(/^### (\d)\.(\d) (.+)$/gm)) expect([id, chapter, part, sections[sectionAt(id === 'terms', Number(chapter), Number(part))]]).toEqual([id, chapter, part, name])
  })
})

describe('a citation', () => {
  const { text, cites } = get(start, 'messages', 'M-5')
  test('of rows that do not follow each other names each of them, and what is counted is what they say', () => {
    const { text: said, cites: from } = last(wait(ask('T-1', 'Do they fit on the 07:05 and the 19:40?', 300), 330), 'T-1')
    expect(said).toContain('78 guests and 26 cars are booked on them already [2]')
    expect(passageOf(get(start, 'sources', 'bookings'), from[1]!.quote)).toBe('07:05, bookings 22, guests 37, cars 14;\n19:40, bookings 19, guests 41, cars 12')
    expect(headingOf(get(start, 'sources', 'bookings'), from[1]!.quote)).toBe('Saturday, 21 Nov 2026, Ormsund to Tarnholm')
  })
  test('knows the sentence it carries, its heading, and a table as words', () => {
    expect(claimOf(text, 2)).toBe('Ships do not berth at Tarnholm from 17 m/s between west and north.')
    expect(headingOf(get(start, 'sources', 'manual'), cites[1]!.quote)).toBe('4.2 Berthing at Tarnholm and Skerrin')
    expect(passageOf(get(start, 'sources', 'bookings'), cites[2]!.quote)).toStartWith('10:10, bookings 41, guests 96, cars 29;\n13:20')
  })
})

test('the list: by day, newest first, found by what was written in it', () => {
  expect(threadRows(start, opening, '').map(({ key, rows }) => [key, rows.map(({ thread }) => thread.id)])).toEqual([['today', ['T-2', 'T-1']], ['yesterday', ['T-3']]])
  expect(threadRows(start, opening, 'north-west').flatMap(({ rows }) => rows.map(({ thread }) => thread.id))).toEqual(['T-1'])
  expect(threadRows(start, nov(23, '08:00'), '')[0]!.key).toBe('before')
  const found = (state: State, words: string) => threadRows(state, opening, words).flatMap(({ rows }) => rows.map(({ thread, passage }) => [thread.id, passage?.message]))
  expect(found(start, 'north-west')).toEqual([['T-1', 'M-5']])
  // What the Handbook is only about to write is not found yet, nor what stands in a try that is not shown.
  expect([found(start, 'six side by side'), found(wait(start, 60), 'six side by side')]).toEqual([[], [['T-2', 'M-9']]])
  expect(found(wait(run(start, 'editMessage', { message: 'M-4', text: 'How full was the 07:05 in October?' }), 20), 'north-west')).toEqual([])
})

test('an answer that was stopped names the sources it had come to, and no others', () => {
  const message = get(start, 'messages', 'M-5')
  const text = message.text.slice(0, message.text.indexOf('[2]'))
  const line = { id: message.id, from: message.from, at: '', text, message, pausedSince: undefined, tries: [message], newest: true }
  expect(sourcesOf(start, { ...line, now: 'stopped' }).map(({ title }) => title)).toEqual(['Wind forecast'])
  expect(sourcesOf(start, { ...line, now: 'writing' })).toHaveLength(3)
})

test('the example in the field for a change is one that has not been done yet, and works', () => {
  let doc = get(start, 'docs', 'D-1')
  const seen: string[] = []
  for (let example = exampleFor(doc); example !== undefined && seen.length < 9; example = exampleFor(doc)) {
    seen.push(example)
    const revised = revise(doc, { guests: 'add the guests', only: 'only the ones at risk', ship: 'add the ship' }[example]!)
    if ('cannot' in revised) throw new Error(revised.cannot)
    doc = { ...doc, versions: [...doc.versions, { ...doc.versions.at(-1)!, n: doc.versions.length + 1, markdown: revised.markdown }] }
  }
  expect(seen).toEqual(['guests', 'only', 'ship'])
})

test('whatever the field gives as an example works in the words of both languages', () => {
  const kinds = { risk: get(start, 'docs', 'D-1'), fuel: get(start, 'docs', 'D-2'), notice: { kind: 'notice' as const, versions: [{ ...get(start, 'docs', 'D-1').versions[0]!, markdown: notice }] } }
  const of = { guests: 'risk', only: 'risk', ship: 'risk', percent: 'fuel', cost: 'fuel', german: 'notice', phone: 'notice', short: 'notice' } as const
  for (const { document } of [chat.en, chat.de]) for (const [example, kind] of Object.entries(of)) {
    const words = document.wish[example as keyof typeof of].replace(/^.*: /, '')
    expect([words, 'cannot' in revise(kinds[kind], words)]).toEqual([words, false])
  }
})

test('two tables are compared by their columns and rows; what is no table alone is compared as a text', () => {
  const [first, second] = get(start, 'docs', 'D-1').versions
  const cars = compareTables(first!.markdown, second!.markdown)!
  expect(cars.heads.map(({ name, fate }) => [name, fate])).toEqual([['Sailing', 'same'], ['Mean wind', 'same'], ['Bookings', 'same'], ['Cars', 'new']])
  expect(cars.rows.map(({ cells }) => cells.at(-1)!.fate)).toEqual(Array(6).fill('new'))
  // What is gone stands where it was.
  const fewer = compareTables(second!.markdown, revisedBy(second!.markdown, 'only the ones at risk, without the bookings'))!
  expect(fewer.rows.map(({ name, fate }) => [name, fate])).toEqual([['07:05', 'gone'], ['10:10', 'same'], ['13:20', 'same'], ['16:30', 'same'], ['19:40', 'gone'], ['3 at risk', 'same']])
  const other = compareTables('| Sailing | Cars |\n| --- | ---: |\n| 10:10 | 29 |', '| Sailing | Cars |\n| --- | ---: |\n| 10:10 | 31 |')!
  expect(other.rows[0]!.cells[1]).toEqual({ fate: 'changed', before: '29', after: '31' })
  expect(other.heads[1]!.end).toBe(true)
  expect(compareTables(first!.markdown, 'A sentence.')).toBeNull()
  expect(compareTables('| Day |\n| --- |\n| 12 Nov |\n| 12 Nov |', '| Day |\n| --- |\n| 12 Nov |')).toBeNull()
})
