// What the server writes by itself follows the language of the reader, there and back; what people wrote does not.
import { afterEach, expect, test } from 'bun:test'
import { createFakeEngine } from './engine'
import { speak } from './german'
import { starter } from './starter'

const engine = createFakeEngine(starter, { latency: 0 })
const { tables } = engine.store
const sentences = (): string[] => [...tables.notifications.flatMap(({ title, body }) => [title, body ?? '']), ...tables.jobs.flatMap(({ error, progressMessage }) => [error, progressMessage])].filter(Boolean)
afterEach(() => speak(engine.store, 'en'))

test('every sentence of the server has a German one, a question that somebody asked keeps its words, and English comes back as it was', () => {
  const before = sentences()
  speak(engine.store, 'de')
  const after = sentences()
  expect(after.filter((sentence, at) => sentence === before[at])).toEqual(before.filter((sentence) => sentence.startsWith('“')))
  expect(after).toContain('Der Import der Adressliste ist abgebrochen')
  expect(after.filter((sentence) => sentence.includes('$'))).toEqual([])
  speak(engine.store, 'en-GB')
  expect(sentences()).toEqual(before)
})

test('a job that runs on says in German how far it has come', async () => {
  speak(engine.store, 'de')
  const said: string[] = []
  engine.context.update('jobs', 'job-2', { status: 'failed' })
  const answer = await engine.fetch('/api/v1/jobs/job-2/retry', { method: 'POST' })
  expect(answer.status).toBe(200)
  for (let turn = 0; turn < 200 && tables.jobs.find(({ id }) => id === 'job-2')!.status !== 'succeeded'; turn++) {
    said.push(tables.jobs.find(({ id }) => id === 'job-2')!.progressMessage)
    await new Promise((resolve) => setTimeout(resolve))
  }
  expect([...new Set(said)].filter(Boolean).every((message) => /^Schritt \d+ von 10$/.test(message))).toBe(true)
  expect(said.some(Boolean)).toBe(true)
})
