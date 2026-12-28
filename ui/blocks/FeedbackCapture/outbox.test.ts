// outbox: it waits for the connection, asks a busy server again, holds the tab until the server has it, and
// hands back what is refused.
import { afterEach, expect, test } from 'bun:test'
import { ApiError } from '../../../demo/src/api/runtime'
import { useOutbox } from './outbox'

const online = (now: boolean): void => {
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: now })
  if (now) window.dispatchEvent(new Event('online'))
}
afterEach(() => online(true))
const turn = (ms = 5): Promise<unknown> => new Promise((resolve) => setTimeout(resolve, ms))
const asks = (): boolean => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))

/** `answers`: what the server does with each try, one after the other: an error, or taken. */
function box(answers: (unknown | undefined)[]) {
  const [tried, sent, failed]: [string[], string[], [string, () => void][]] = [[], [], []]
  const outbox = useOutbox<string>({
    pauses: [1, 1],
    send: async (letter) => { tried.push(letter); await turn(1); const error = answers.shift(); if (error) throw error; return `ok ${letter}` },
    sent: (_, answer) => sent.push(String(answer)),
    failed: (letter, __, again) => failed.push([letter, again]),
  })
  return { ...outbox, tried, sent, failed }
}

test('offline it waits, holds the tab, and goes in order when there is a connection', async () => {
  const { add, tried, sent } = box([])
  online(false)
  add('one')
  add('two')
  await turn()
  expect([tried, asks()]).toEqual([[], true])
  online(true)
  expect(asks()).toBe(true) // on its way is not there yet
  await turn(20)
  expect([sent, asks()]).toEqual([['ok one', 'ok two'], false])
})

test('a busy server is asked again, and after the last time somebody is', async () => {
  const busy = new ApiError(503, null)
  const { add, tried, sent, failed } = box([busy, busy, busy])
  add('one')
  await turn(40)
  expect([tried.length, sent, failed.map(([letter]) => letter), asks()]).toEqual([3, [], ['one'], false])
  failed[0]![1]()
  await turn()
  expect(sent).toEqual(['ok one'])
})

test('what is refused is handed back at once, and holds up nothing behind it', async () => {
  const { add, tried, sent, failed } = box([new ApiError(413, null)])
  online(false)
  add('one')
  add('two')
  online(true)
  await turn(20)
  expect([tried, sent, failed.map(([letter]) => letter)]).toEqual([['one', 'two'], ['ok two'], ['one']])
})
