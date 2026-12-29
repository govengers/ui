// A conversation on the screen: how far back it goes, what stays when a message is deleted, who may write.
import { afterAll, beforeEach, expect, test } from 'bun:test'
import { effectScope } from 'vue'
import { deleteMessage, sendMessage } from './commands/write'
import { state } from './state'
import { useTalk, type Talk } from './talk'
import { stand, type Stand } from './testing'
import type { Place } from './types'

let here: Stand | undefined
beforeEach(() => { here?.end(); here = stand() })
afterAll(() => here?.end())
const talkAt = (place: Place): Talk => effectScope(true).run(() => useTalk(() => place))!

test('a channel begins with its last ten messages and goes back twenty at a time', async () => {
  const talk = talkAt({ conversation: 'harbour-museum' })
  expect(talk.messages.value.map(({ id }) => id)).toEqual(['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10'])
  expect(talk.hidden.value).toBe(20)
  talk.loadOlder()
  expect(talk.fetching.value).toBe(true)
  await new Promise((done) => setTimeout(done, 5))
  expect([talk.hidden.value, talk.messages.value.length, talk.fetching.value]).toEqual([0, 30, false])
})
test('a message further back is brought to the screen', () => {
  const talk = talkAt({ conversation: 'harbour-museum' })
  talk.reveal('e18')
  expect(talk.messages.value[0]?.id).toBe('e18')
})
test('a thread stands there as a whole, with the message it answers first', () => {
  const talk = talkAt({ conversation: 'harbour-museum', thread: 'm7' })
  expect(talk.messages.value.map(({ id }) => id)).toEqual(['m7', 'r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8'])
  expect([talk.count.value, talk.people.value.map(({ id }) => id)]).toEqual([5, ['seun', 'tobias', 'petra', 'hanne', 'ines']])
})
test('a deleted message goes, one with answers leaves its place', async () => {
  const talk = talkAt({ conversation: 'harbour-museum' })
  const { id, sending } = sendMessage({ place: { conversation: 'harbour-museum' }, text: 'Two of us come at three.' })
  expect(talk.messages.value.at(-1)?.id).toBe(id)
  await sending
  deleteMessage({ id })
  expect(talk.messages.value.at(-1)?.id).toBe('m10')
  state.messages['m7'] = { ...state.messages['m7']!, deletedAt: '2027-01-19T08:53:00.000' }
  expect(talk.messages.value.map((message) => message.id)).toContain('m7')
})
test('only Elin writes in #all-hands, nobody in an archived channel, and a draft stays with its place', () => {
  expect(talkAt({ conversation: 'all-hands' }).closed.value).toBe('postOnly')
  expect(talkAt({ conversation: 'tender-archive-2026' }).closed.value).toBe('archived')
  expect(talkAt({ conversation: 'glass-and-light' }).closed.value).toBe('notMember')
  const talk = talkAt({ conversation: 'harbour-museum', thread: 'm7' })
  expect(talk.closed.value).toBeUndefined()
  talk.draft.value = 'I ask'
  expect(state.drafts['m7']?.text).toBe('I ask')
  expect(talkAt({ conversation: 'harbour-museum' }).draft.value).toBe('')
})
