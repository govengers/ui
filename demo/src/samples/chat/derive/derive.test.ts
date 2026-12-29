// What the application works out for the reader: who waits and why, what would have told them, what a search finds.
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { sharedWith } from './about'
import { following, keepOrder, others, putAside, waiting } from './catchup'
import { findRooms, isIn, roomsOf } from './channels'
import { byVersion, filesOf, findFiles, heldBack, replacedBy, validOf } from './files'
import { laterTimes } from './later'
import { beforeAt, sectionsOf, spotOf, spotsFor } from './list'
import { preview } from './notify'
import { nameOf, threadTitle } from './places'
import { answeredBy, around, costliestFilter, eachWord, naming, narrows, passageOf, search, searchAnswers, searchFiles, searchMessages, searchPeople } from './search'
import { firstSentence, hasWord, mentioned, questionIn, sentencesOf } from './text'
import { moveChannel } from '../commands/channels'
import { rememberSearch } from '../commands/search'
import { setChannelLevel, setNotificationRule, rulesOf } from '../commands/settings'
import { papers, totalOf } from '../data/papers'
import { canShow, hrefOf } from '../pictures'
import { state } from '../state'
import { stand, type Stand } from '../testing'
import { dayAt, daysBefore, nextMonday, on } from '../time'

let here: Stand | undefined
beforeEach(() => { here?.end(); here = stand() })
afterAll(() => here?.end())
const now = on(19, '08:52')

describe('catch up', () => {
  test('four conversations wait, each with its reason, the one with a deadline first', () => {
    expect(waiting(state, now).map(({ id, person, unread, reason }) => [id, person.id, unread, reason])).toEqual([
      ['m7', 'petra', 8, { kind: 'decide', amount: 184_000, until: on(19, '10:00') }],
      ['seun', 'seun', 2, { kind: 'direct', count: 2, guest: false }],
      ['p1', 'matteo', 1, { kind: 'asks', question: 'Label centre at 1,050 or 1,150 mm?' }],
      ['wiebke', 'wiebke', 1, { kind: 'direct', count: 1, guest: true }],
    ])
    expect(threadTitle(state, 'm7')).toBe('Showcase 7: side panel cracked in transit')
    expect(threadTitle(state, 'p1')).toBe('Plan set 4, release')
  })
  test('eleven new messages in what Ines follows, nine in two more channels', () => {
    expect(following(state, now).map(({ id, unread }) => [id, unread])).toEqual([['harbour-museum', 6], ['deliveries', 3], ['w1', 2]])
    expect(others(state, now).map(({ id, unread }) => [id, unread])).toEqual([['workshop', 4], ['lunch-friday', 5]])
  })
  test('three are put aside, the next to come back first, and at its time one waits again', () => {
    expect(putAside(state, now).map(({ id, person, item }) => [id, person.id, item.until])).toEqual([['a2', 'elin', on(19, '16:00')], ['n1', 'hanne', on(20, '08:00')], ['q2', 'petra', undefined]])
    const four = on(19, '16:00')
    expect(putAside(state, four)).toHaveLength(2)
    expect(waiting(state, four).find(({ id }) => id === 'a2')?.reason).toEqual({ kind: 'returned', at: four })
  })
  test('later offers only times that are still to come, and none twice', () => {
    expect(laterTimes(now)).toEqual([{ kind: 'in1h', at: on(19, '09:52') }, { kind: 'today', at: on(19, '16:00') }, { kind: 'tomorrow', at: on(20, '08:00') }, { kind: 'monday', at: on(25, '08:00') }])
    expect(laterTimes(on(19, '15:00')).map(({ kind }) => kind)).toEqual(['in1h', 'tomorrow', 'monday'])
    expect(laterTimes(on(24, '20:00')).map(({ kind }) => kind)).toEqual(['in1h', 'tomorrow'])
  })
  test('what wants an answer by ten comes back in time for it, and keeps its reason and its place', () => {
    expect(laterTimes(now, on(19, '10:00'))).toEqual([{ kind: 'before', at: on(19, '09:45') }])
    expect(laterTimes(now, on(19, '17:00'))).toEqual([{ kind: 'in1h', at: on(19, '09:52') }, { kind: 'today', at: on(19, '16:00') }, { kind: 'before', at: on(19, '16:45') }])
    // Close to the end a little before it, in the last minutes nothing; what is late already takes any time.
    expect(laterTimes(on(19, '09:50'), on(19, '10:00'))).toEqual([{ kind: 'before', at: on(19, '09:55') }])
    expect(laterTimes(on(19, '09:57'), on(19, '10:00'))).toEqual([])
    expect(laterTimes(on(19, '10:05'), on(19, '10:00')).map(({ kind }) => kind)).toEqual(['in1h', 'today', 'tomorrow', 'monday'])
    Object.assign(state.items['m7']!, { state: 'later', until: on(19, '09:45') })
    expect(waiting(state, on(19, '09:40')).map(({ id }) => id)).not.toContain('m7')
    expect(waiting(state, on(19, '09:45'))[0]).toMatchObject({ id: 'm7', reason: { kind: 'decide', until: on(19, '10:00') } })
  })
  test('rows keep their place: one that comes back takes its old one, a new one goes where it belongs', () => {
    expect(keepOrder(['a', 'b', 'c'], ['b', 'a', 'c'])).toEqual(['a', 'b', 'c'])
    expect(keepOrder(['a', 'b', 'c'], ['a', 'x', 'c'])).toEqual(['a', 'b', 'x', 'c'])
    expect(keepOrder([], ['a', 'b'])).toEqual(['a', 'b'])
    expect(keepOrder(['a'], ['a', 'z'])).toEqual(['a', 'z'])
  })
  test('with a person: what they wait for first, then the threads both are in; a guest has none', () => {
    const petra = sharedWith(state, 'petra', now)
    expect(petra[0]).toMatchObject({ place: { conversation: 'harbour-museum', thread: 'm7' }, asks: { reason: { kind: 'decide' } } })
    expect(petra).toHaveLength(1)
    // The one with the latest answer first.
    expect(sharedWith(state, 'ines', now).map(({ place }) => place.thread)).toEqual(['m7', 'w1', 'p1', 'e10'])
    // What Seun wants in his own conversation stands in it.
    expect(sharedWith(state, 'seun', now).some(({ place }) => place.conversation === 'seun')).toBe(false)
    expect(sharedWith(state, 'wiebke', now)).toEqual([])
  })
  test('one waits in the other workspace', () => {
    expect(waiting(state, now, 'partners').map(({ id, reason }) => [id, reason])).toEqual([['opening-night', { kind: 'asks', question: 'Does the lighting stay on during the speeches?' }]])
  })
})

describe('notifications, from the start each time', () => {
  const told = (): [number, number, number] => {
    const { all, now: once, held } = preview(state, rulesOf())
    return [all, once.length, held.length]
  }
  const ids = (): string[] => { const { now: once, held } = preview(state, rulesOf()); return [...held, ...once].map(({ message }) => message.id) }
  test('5 of 32: 3 at once, 2 held until 07:30', () => {
    expect(told()).toEqual([32, 3, 2])
    expect(preview(state, rulesOf()).held.map(({ message }) => message.from)).toEqual(['wiebke', 'matteo'])
  })
  test('every message: 27, #lunch-friday stays quiet', () => {
    setNotificationRule({ about: 'all' })
    expect(ids()).toHaveLength(27)
  })
  test('nothing: 2, both from Seun, who is let through', () => {
    setNotificationRule({ about: 'none' })
    expect(ids()).toEqual(['s3', 's4'])
  })
  test('Wiebke let through, too: 4 at once, 1 held', () => {
    setNotificationRule({ through: ['seun', 'wiebke'] })
    expect(told()).toEqual([32, 4, 1])
  })
  test('a word reaches her wherever it stands, as a whole word', () => {
    setNotificationRule({ words: ['pane'] })
    expect(new Set(ids())).toEqual(new Set(['c1', 'p4', 's3', 's4', 'r8', 'm10', 'r4']))
    setNotificationRule({ words: ['ramp'] })
    expect(new Set(ids())).toEqual(new Set(['c1', 'p4', 's3', 's4', 'r8', 'm5', 'd3', 'd4', 'd5']))
  })
  test('#deliveries on every message: 8', () => {
    setChannelLevel({ id: 'deliveries', level: 'all' })
    expect(ids()).toHaveLength(8)
  })
})

describe('search', () => {
  test('"glass": four messages, the newest first, and one channel', () => {
    const found = search(state, 'glass')
    expect(found.messages.map(({ id }) => id)).toEqual(['r8', 'r3', 'w7', 'p3'])
    expect([found.files.length, found.people.length, found.channels.map(({ name }) => name)]).toEqual([0, 0, ['glass-and-light']])
  })
  test('a result shows the words that were looked for, also from a question', () => {
    expect(searchMessages(state, 'glass').map((message) => passageOf(state, message, 'glass'))).toEqual(['Order the pane for showcase 7, express: Brenholm Glass', 'Brenholm Glass opens at 08:00.', 'Please leave the glass offcuts behind bench 1 alone.', '25 mm in front of the glass, see detail 3.'])
  })
  test('a thread is found by the name it was given', () => {
    const named = { ...state, threads: { ...state.threads, m7: { ...state.threads['m7']!, title: 'Broken pane, case 7' } } }
    const found = searchMessages(named, 'broken pane')
    expect(found.map(({ id }) => id)).toEqual(['m7'])
    expect(passageOf(named, found[0]!, 'broken pane')).toBe('Broken pane, case 7')
  })
  test('the valid plan stands before the one it replaced', () => {
    expect(search(state, 'floor plan').files.map(({ id }) => id)).toEqual(['f1', 'f2'])
    // D is a word of its own: no other revision, and no message that only names #drawings.
    expect(search(state, 'rev D').files.map(({ id }) => id)).toEqual(['f1'])
    expect(searchMessages(state, 'rev D').every(({ text }) => /rev D/i.test(text))).toBe(true)
  })
  test('nothing found: the filter that costs the most', () => {
    const filters = { in: ['deliveries'], from: ['petra'] }
    expect(searchMessages(state, 'ramp', filters)).toEqual([])
    expect(costliestFilter(state, 'ramp', filters)).toEqual({ filter: 'from', found: 3 })
  })
  test('the messages around one', () => {
    const thread = Object.values(state.messages).filter(({ thread: at }) => at === 'm7')
    expect(around(thread, 'r3').map(({ id }) => id)).toEqual(['r1', 'r2', 'r3', 'r4', 'r5'])
    expect(around(thread, 'r8').map(({ id }) => id)).toEqual(['r6', 'r7', 'r8'])
  })
})

describe('text', () => {
  const people = Object.values(state.people)
  test('names, by first name and in full', () => {
    expect(mentioned('@Ines, Kofi and I', people)).toEqual(['ines'])
    expect(mentioned('Ask @Seun Adeyi or @petra please', people)).toEqual(['seun', 'petra'])
    expect(mentioned('mail me at a@ines.example', people)).toEqual([])
  })
  test('sentences, past dates and numbers with full stops', () => {
    expect(sentencesOf('It arrives Wed 20.01., 14:00. Fine?')).toEqual(['It arrives Wed 20.01., 14:00.', 'Fine?'])
    expect(sentencesOf('Good:  50\u00a0% humidity.')).toEqual(['Good: 50\u00a0% humidity.'])
    expect(firstSentence(state.messages['r4']!.text)).toBe('They can cut it today')
    expect(questionIn('No question here.')).toBeUndefined()
  })
  test('whole words', () => {
    expect([hasWord('The pane is here.', 'pane'), hasWord('Side panel', 'pane'), hasWord('Ramp 2', 'ramp')]).toEqual([true, false, true])
  })
  test('names of conversations', () => expect(['seun', 'seun-tobias-luc', 'drawings'].map((id) => nameOf(state, id))).toEqual(['Seun Adeyi', 'Seun, Tobias, Luc', 'drawings']))
})

test('days', () => {
  expect(dayAt(now, 1, '08:00')).toBe(on(20, '08:00'))
  expect(nextMonday(now, '08:00')).toBe(on(25, '08:00'))
  expect([daysBefore(on(18, '18:12'), now), daysBefore(now, now)]).toEqual([1, 0])
})

describe('all channels', () => {
  test('a private one that is not yours is not there; an archived one stands with the archived only', () => {
    expect(roomsOf(state).filter((room) => isIn(room, 'all'))).toHaveLength(11)
    expect(roomsOf(state).filter((room) => isIn(room, 'archived')).map(({ id }) => id)).toEqual(['tender-archive-2026'])
    state.seats = {}
    state.conversations['quotes'] = { ...state.conversations['quotes']!, members: [] } as never
    expect(roomsOf(state).map(({ id }) => id)).not.toContain('quotes')
  })
  test('a message that did not get there is not their last one', () => {
    const last = () => roomsOf(state).find(({ channel }) => channel.id === 'drawings')!.last?.id
    const before = last()
    state.messages['x1'] = { id: 'x1', in: 'drawings', from: state.me, at: '2027-01-19T08:55:00.000', text: 'Rev E is out.', state: 'failed' }
    expect(last()).toBe(before)
    delete state.messages['x1']!.state
    expect(last()).toBe('x1')
  })
  test('are found by name, then by purpose, then by what was said, the newest first', () => {
    expect(findRooms(state, 'glass').map(({ id, by, times }) => [id, by, times])).toEqual([['glass-and-light', 'name', expect.any(Number)], ['harbour-museum', 'said', 2], ['workshop', 'said', 1], ['drawings', 'said', 1]])
    expect(findRooms(state, 'glazing')).toEqual([])
  })
})

describe('your list of channels', () => {
  const first = 'harbour-museum', last = 'workshop'
  test('has every place once, over all headings', () => {
    expect(spotsFor(state, first)).toHaveLength(3 + 7)
    expect(spotOf(state, last)).toEqual({ section: 'Channels', at: 5 })
  })
  test('puts a channel exactly where the place says, at the end of a heading too', () => {
    for (const spot of spotsFor(state, last)) {
      moveChannel({ id: last, section: spot.section, before: beforeAt(state, last, spot) })
      expect(spotOf(state, last)).toEqual(spot)
      expect(sectionsOf(state).map(({ section }) => section)).toEqual(['Harbour Museum', 'Channels'])
    }
  })
})

describe('files', () => {
  const names = (files: readonly { name: string }[]) => files.map(({ name }) => name)
  test('an old plan stands inside the one that counts, and only where both are asked for', () => {
    const all = filesOf(state)
    const versions = byVersion(state, all)
    expect(all).toHaveLength(14)
    expect(versions).toHaveLength(13)
    expect(names(versions.find(({ file }) => file.id === 'f1')!.older)).toEqual(['HM-204_floor-plan_rev-C.pdf'])
    expect(validOf(state, state.files['f2']!).id).toBe('f1')
  })
  test('a version whose message was deleted takes the place of nothing', () => {
    const posted = Object.values(state.messages).filter(({ files }) => files?.includes('f1'))
    expect(replacedBy(state, 'f2')?.id).toBe('f1')
    for (const { id } of posted) state.messages[id] = { ...state.messages[id]!, deletedAt: '2027-01-19T08:55:00.000' }
    expect(replacedBy(state, 'f2')).toBeUndefined()
    expect(validOf(state, state.files['f2']!).id).toBe('f2')
  })
  test('are found by name, by sender, by what they show and by where they were posted', () => {
    expect(names(findFiles(state, { text: 'floor plan' }))).toEqual(['HM-204_floor-plan_rev-D.pdf', 'HM-204_floor-plan_rev-C.pdf'])
    expect(names(findFiles(state, { text: 'splintered' }))).toEqual(['crate-2-corner.webp'])
    expect(names(findFiles(state, { from: ['wiebke'] }))).toEqual(['climate-log_01-06.csv'])
    expect(findFiles(state, { except: { from: ['wiebke'] } })).toHaveLength(13)
    expect(names(findFiles(state, { in: ['deliveries'] }))).toEqual(['truck-2_load-list.xlsx'])
    expect(findFiles(state, { since: on(19, '00:00') })).toHaveLength(5)
  })
  test('the quote is held back by a private channel, the plan by none', () => {
    expect(heldBack(state, 'f12')?.id).toBe('quotes')
    expect(heldBack(state, 'f1')).toBeUndefined()
  })
  test('each can be had, and each but the load list shows what is in it', () => {
    for (const { id, name } of filesOf(state)) {
      const address = hrefOf({ id, name })
      expect(address).toBeTruthy()
      if (address!.startsWith('file:')) expect(existsSync(fileURLToPath(address!))).toBe(true)
    }
    expect(names(filesOf(state).filter(({ id }) => !canShow(id)))).toEqual(['truck-2_load-list.xlsx'])
  })
  test('the documents add up to what is said about them', () => {
    const totals = (id: string) => papers[id]!.pages.flat().flatMap((block) => (block.kind === 'sum' ? [totalOf(block.lines)] : []))
    expect(totals('f9')).toEqual([184_000, 133_500])
    expect(totals('f12')).toEqual([4_826_000])
    expect(Object.values(state.messages).find(({ files }) => files?.includes('f12'))!.text).toContain('48,260')
  })
})

describe('what a search shows', () => {
  test('words in a table: its row, with the cells side by side', () => {
    const found = searchMessages(state, '1,335.00').find(({ decision }) => decision === undefined)
    expect(passageOf(state, found!, '1,335.00')).toBe('Standard, Tue 26.01., 1,335.00 EUR')
  })
  test('words that stand in two sentences: both, with what is between them left out', () => {
    const [found] = searchMessages(state, 'cutting lifter')
    if (found !== undefined) expect(passageOf(state, found, 'cutting lifter')).toContain(' … ')
    const message = { ...state.messages['m1']!, text: 'The lifter is here. Nobody knows more. We are cutting at nine.' }
    expect(passageOf(state, message, 'cutting lifter')).toBe('The lifter is here. … We are cutting at nine.')
  })
  test('a question that was answered: the answer is found with the words of both, where no message has them all', () => {
    expect(searchMessages(state, 'rail glass')).toEqual([])
    const found = searchAnswers(state, 'rail glass')
    expect(found.map(({ text }) => text)).toEqual(['25 mm in front of the glass, see detail 3.'])
    expect(answeredBy(state, found[0]!, 'rail glass')?.text).toContain('rail')
    expect(searchAnswers(state, 'glass')).toEqual([])
    // Two that only stand one after the other are no question with its answer.
    expect(searchAnswers(state, 'offcuts router')).toEqual([])
  })
  test('files that are called so come before those of somebody whose name has the letters', () => {
    const names = searchFiles(state, 'HM').map(({ name }) => name)
    expect(names.at(-1)).toBe('climate-log_01-06.csv') // Wiebke Ohm sent it.
    expect(names[0]).toStartWith('HM-')
  })
  test('nobody finds themselves among the colleagues', () => {
    expect(searchPeople(state, 'Ines')).toEqual([])
    expect(searchPeople(state, 'Seun')).toHaveLength(1)
  })
  test('where no message has all the words, what each finds by itself', () => {
    expect(searchMessages(state, 'rail glass')).toEqual([])
    expect(eachWord(state, 'rail glass', {})).toEqual([{ word: 'rail', found: searchMessages(state, 'rail').length }, { word: 'glass', found: 4 }])
    expect(eachWord(state, 'glass', {})).toEqual([])
  })
})

describe('a search that is narrowed', () => {
  test('needs no words when a filter is set, and leaves out what is ruled out', () => {
    expect(narrows('')).toBe(false)
    expect(narrows('', { except: { from: ['petra'] } })).toBe(true)
    const all = searchMessages(state, '')
    const without = searchMessages(state, '', { except: { from: ['petra'] } })
    expect(without.length + searchMessages(state, '', { from: ['petra'] }).length).toBe(all.length)
    expect(searchMessages(state, 'glass', { except: { in: ['workshop'] } })).toHaveLength(3)
  })
  test('knows what a message brings along', () => {
    expect(searchMessages(state, '', { has: ['decision'] }).every(({ decision }) => decision !== undefined)).toBe(true)
    expect(searchMessages(state, '', { has: ['file'], from: ['wiebke'] })).toHaveLength(1)
    expect(naming(state).map(({ from }) => from)).toEqual(['petra', 'matteo'])
  })
  test('puts whole words and what was written first, when the best is asked for', () => {
    expect(searchMessages(state, 'glass', {}, 'best').map(({ from }) => from).at(-1)).toBe('petra')
    expect(searchMessages(state, 'glass', {}, 'best')).toHaveLength(4)
  })
  test('what was looked for last finds something, and the last one stands in front', () => {
    for (const text of state.searches) expect([text, Object.values(search(state, text)).some((each) => each.length > 0)]).toEqual([text, true])
    const back = rememberSearch({ text: ' Trade fair ' })
    expect(state.searches).toEqual(['Trade fair', 'HM-204', 'label proof', 'suction lifter', 'contingency'])
    back()
    expect(state.searches[0]).toBe('HM-204')
  })
})
