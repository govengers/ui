// The numbers of the morning, added up from the rows: what people write to each other is true.
import { afterAll, beforeAll, expect, test } from 'bun:test'
import { channels, seats } from './data/channels'
import { express, pane, standard } from './data/harbour'
import { earlier } from './data/earlier'
import { waiting } from './derive/catchup'
import { contingencyLeft, leftAfter } from './derive/decisions'
import { bytesOf, filesOf, megabytesOf, postedIn, replacedBy } from './derive/files'
import { sinceLastVisit } from './derive/notify'
import { addresses, memberCount, messagesByPlace, newsOf, placeId, placeOf } from './derive/places'
import { mentioned } from './derive/text'
import { state } from './state'
import { stand, type Stand } from './testing'
import { momentOf, on } from './time'

let here: Stand
beforeAll(() => { here = stand() })
afterAll(() => here.end())

const text = (id: string): string => state.messages[id]!.text
/** "1,840.00" as cents, in the order they stand. */
const amounts = (from: string): number[] => [...from.matchAll(/(\d{1,3}(?:,\d{3})*)\.(\d{2})(?!\d|\.[, ])/g)].map(([, whole, cents]) => Number(whole!.replace(/,/g, '')) * 100 + Number(cents))
const sum = (numbers: readonly number[]): number => numbers.reduce((all, each) => all + each, 0)

test('it is Tuesday, 19.01.2027, 08:52', () => {
  expect(momentOf(Date.now())).toBe(on(19, '08:52'))
  expect(new Date().getDay()).toBe(2)
})

test('the offer, the decision and the contingency agree', () => {
  const [expressPrice, standardPrice, ...parts] = amounts(text('r4'))
  expect(sum(express)).toBe(expressPrice!)
  expect(parts).toEqual([...express])
  expect(sum(standard)).toBe(standardPrice!)
  const { decision } = state.messages['r8']!
  expect(decision!.amount).toBe(expressPrice!)
  expect(amounts(decision!.values.at(-1)!.value).slice(0, 2)).toEqual([standardPrice!, expressPrice! - standardPrice!])
  expect(amounts(text('r5'))).toEqual([contingencyLeft(state, 'harbour-museum'), leftAfter(state, decision!)!])
  expect([contingencyLeft(state, 'harbour-museum'), leftAfter(state, decision!)!]).toEqual([258_463, 74_463])
})

test('the pane weighs what Seun says, and the showcases make fourteen', () => {
  const glass = 1.18 * 2.04 * 12 * 2.5 // kg: 2 x 6 mm at 2.5 kg per mm and square metre
  expect(Math.round(glass) + 2).toBe(Number(/(\d+) kg/.exec(text('r2'))![1]))
  expect(text('m3')).toStartWith('11 of 14')
  expect(11 + 2 + 1).toBe(14) // standing, going up today, broken
})

test('12 channels: 11 open, 9 of them joined, one archived, and the members are those in the purpose of the firm', () => {
  const open = channels.filter(({ archivedAt }) => archivedAt === undefined)
  expect([channels.length, open.length, seats.length]).toEqual([12, 11, 9])
  expect(Object.fromEntries(channels.map((channel) => [channel.name, memberCount(channel)]))).toEqual({
    'harbour-museum': 11, drawings: 17, deliveries: 14, 'all-hands': 38, 'kelder-library': 8, 'lunch-friday': 23, quotes: 4, safety: 31, workshop: 19, 'glass-and-light': 9, apprentices: 7, 'tender-archive-2026': 6,
  })
  // Everybody the number counts is somebody, and @ finds each by the first name alone.
  const all = Object.values(state.people)
  expect(all.map((person) => mentioned(`@${person.name.split(' ')[0]}`, all))).toEqual(all.map(({ id }) => [id]))
  for (const each of Object.values(state.conversations)) if (each.kind === 'channel') expect([each.id, each.members.filter((id, at) => state.people[id] === undefined || each.members.indexOf(id) !== at)]).toEqual([each.id, []])
  for (const { id } of seats) expect(channels.find((channel) => channel.id === id)!.members).toContain('ines')
  // Whoever writes, reacts or is named in a channel is in it.
  for (const { in: at, from, reactions = [], text: words } of Object.values(state.messages)) {
    const conversation = state.conversations[at]!
    if (conversation.kind !== 'channel' || state.people[from]!.app) continue
    for (const id of [from, ...reactions.flatMap(({ by }) => by), ...mentioned(words, Object.values(state.people))]) expect([at, conversation.members.includes(id)]).toEqual([at, true])
  }
})

test('14 files, 21.2 MB, each posted by whom and when it says', () => {
  const files = filesOf(state)
  expect(files).toHaveLength(14)
  expect(megabytesOf(files)).toBe(21.2)
  expect(['image', 'drawing', 'document'].map((kind) => files.filter((file) => file.kind === kind).length)).toEqual([4, 3, 7])
  for (const file of files) {
    const [first] = postedIn(state, file.id)
    expect([file.name, first?.from, first?.at]).toEqual([file.name, file.from, file.at])
  }
  expect(replacedBy(state, 'f2')?.id).toBe('f1')
  expect(postedIn(state, 'f1').map(({ in: at }) => at)).toEqual(['drawings', 'harbour-museum'])
  expect(bytesOf(state.files['f1']!)).toBe(Math.round(2.4 * 10) * 1024 * 1024 / 10)
})

test('32 new messages since 17:34: 12 where somebody waits, 11 followed, 9 elsewhere; five address Ines', () => {
  const all = sinceLastVisit(state)
  expect(all).toHaveLength(32)
  expect(all.filter((message) => addresses(state, message)).map(({ id }) => id)).toEqual(['c1', 'p4', 's3', 's4', 'r8'])
  const news = Object.fromEntries(seats.map(({ id }) => [id, newsOf(state, id)]))
  expect(news).toMatchObject({
    'harbour-museum': { messages: 6, addressed: 1 }, drawings: { messages: 0, addressed: 1 }, deliveries: { messages: 3, addressed: 0 }, 'lunch-friday': { messages: 5, addressed: 0 }, workshop: { messages: 4, addressed: 0 },
    'all-hands': { messages: 0, addressed: 0 }, quotes: { messages: 0, addressed: 0 },
  })
  expect(newsOf(state, 'glass-and-light')).toEqual({ messages: 0, addressed: 0 }) // not joined
  expect(newsOf(state, 'seun')).toEqual({ messages: 2, addressed: 2 })
})

test('what is seeded as waiting is what addresses Ines', () => {
  for (const workspace of ['norrholt', 'partners']) {
    const addressed = Object.values(state.messages).filter((message) => message.at > state.lastVisit && state.conversations[message.in]!.workspace === workspace && addresses(state, message))
    expect(new Set(waiting(state, on(19, '08:52'), workspace).map(({ id }) => id))).toEqual(new Set(addressed.map((message) => placeId(placeOf(message)))))
  }
})

test('twenty older messages stand before the first of Monday, and every thread hangs on a message', () => {
  expect(earlier).toHaveLength(20)
  expect(earlier.filter(({ files }) => files).flatMap(({ files }) => files)).toEqual(['f8', 'f11'])
  expect(earlier.at(-1)!.at < state.messages['m1']!.at).toBe(true)
  for (const { thread, at } of Object.values(state.messages)) if (thread !== undefined) expect(state.messages[thread]!.at < at).toBe(true)
  expect(pane).toHaveLength(8)
  expect(messagesByPlace(state).get('m7')).toHaveLength(8)
})

test('the second workspace is small: 3 channels, 9 messages, 4 people of the first one', () => {
  const own = Object.values(state.conversations).filter(({ workspace }) => workspace === 'partners')
  expect(own).toHaveLength(3)
  expect(Object.values(state.messages).filter(({ in: at }) => own.some(({ id }) => id === at))).toHaveLength(9)
  const first = new Set(channels.flatMap(({ members }) => members))
  expect(new Set(own.flatMap((each) => (each.kind === 'channel' ? each.members : [])).filter((id) => first.has(id)))).toEqual(new Set(['wiebke', 'ines', 'seun', 'amira']))
})
