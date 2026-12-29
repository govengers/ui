import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Recording } from '../../ui/blocks/Commentary/types.ts'
import { writeDown } from './desk.ts'
import { all, unpack, write } from './save.ts'
import { serviceOf, wordsOf } from './transcribe.ts'
import { commentaryDesk, take } from './vite.ts'

const id = '2026-12-29-14-32-07'
const recording: Recording = {
  version: 1, id, startedAt: '2026-12-29T13:32:07.000Z', app: 'Strazze', browser: '', language: 'en', length: 4000, targets: [], pointer: [],
  events: [{ kind: 'page', at: 0, address: 'http://localhost:5173/', title: 'Home' }], parts: [{ file: 'audio-1.webm', from: 0, until: 1500, type: 'audio/webm' }, { file: 'audio-2.webm', from: 2000, until: 4000, type: 'audio/webm' }],
}
let root = ''
beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'commentary-')) })
afterEach(() => rmSync(root, { recursive: true, force: true }))
const lay = (): void => {
  write(root, id, 'recording.json', Buffer.from(JSON.stringify(recording)))
  for (const { file } of recording.parts) write(root, id, file, Buffer.from(file))
}
const bytes = (text: string): AsyncIterable<Uint8Array> => ({ async *[Symbol.asyncIterator]() { yield Buffer.from(text) } })
const request = (url: string, headers: Record<string, string> = {}, method = 'POST'): Parameters<typeof take>[1] => ({ method, url, headers: { host: 'localhost:5173', origin: 'http://localhost:5173', 'x-commentary': '1', ...headers }, ...bytes('voice') })

describe('the desk of the dev server', () => {
  test('writes a file into a folder that git leaves alone', async () => {
    await take(root, request(`/${id}/audio-1.webm`))
    expect(readFileSync(join(root, '.feedback', id, 'audio-1.webm'), 'utf8')).toBe('voice')
    expect(readFileSync(join(root, '.feedback/.gitignore'), 'utf8')).toBe('*\n')
  })

  test.each([
    ['another page', `/${id}/audio-1.webm`, { origin: 'https://evil.example' }], ['a form without the header', `/${id}/audio-1.webm`, { 'x-commentary': '' }],
    ['a way out of the folder', '/../../audio-1.webm', {}], ['a name of its own', `/${id}/vite.config.ts`, {}], ['a folder of its own', '/..%2f..%2fsrc/recording.json', {}],
  ])('refuses %s', async (_, url, headers) => {
    expect(take(root, request(url, headers))).rejects.toThrow()
    expect(existsSync(join(root, '.feedback'))).toBe(false)
  })

  test('has it written down when all is there', async () => {
    const answer = await take(root, request(`/${id}/done`), async (_root, folder) => ({ text: folder.slice(root.length + 1) }))
    expect(answer).toEqual({ folder: `.feedback/${id}`, text: `.feedback/${id}` })
  })

  test('tells the page where it is, under the address of the application', () => {
    const plugin = commentaryDesk()
    plugin.configResolved({ base: '/app/' })
    expect(plugin.apply).toBe('serve')
    expect(plugin.transformIndexHtml()).toMatchObject([{ attrs: { name: 'commentary-desk', content: '/app/__commentary/' } }])
  })
})

describe('writing it down', () => {
  const asked: { url: string; body: Record<string, unknown> }[] = []
  const service = (async (url: string, { body }: RequestInit) => {
    asked.push({ url, body: JSON.parse(String(body)) as Record<string, unknown> })
    const part = Buffer.from((JSON.parse(String(body)) as { input_audio: { data: string } }).input_audio.data, 'base64').toString()
    return Response.json({ language: 'de', words: [{ word: part === 'audio-1.webm' ? 'Erst.' : 'Dann.', start: 0.5, end: 1 }] })
  }) as unknown as typeof fetch

  test('lays the words of every stretch on the clock of the whole, and asks once', async () => {
    lay()
    const folder = join(root, '.feedback', id)
    expect(await writeDown(root, folder, { OPENROUTER_API_KEY: 'k' }, service)).toEqual({ text: 'Erst. Dann.' })
    expect(JSON.parse(readFileSync(join(folder, 'transcript.json'), 'utf8')).words).toEqual([{ word: 'Erst.', at: 500, until: 1000 }, { word: 'Dann.', at: 2500, until: 3000 }])
    expect(readFileSync(join(folder, 'commentary.md'), 'utf8')).toContain('**0:03** Dann.')
    const before = asked.length
    await writeDown(root, folder, {}, service)
    expect(asked).toHaveLength(before)
    expect(all(root)).toMatchObject([{ id, written: true, taken: false }])
  })

  test('without a key it says so, and leaves it for later', async () => {
    lay()
    expect(await writeDown(root, join(root, '.feedback', id), {})).toEqual({ why: 'no-key' })
    expect(all(root)).toMatchObject([{ written: false }])
  })

  test('says what the service said, never with the key', async () => {
    lay()
    const refused = (async () => Response.json({ error: { message: 'No credits' } }, { status: 402 })) as unknown as typeof fetch
    const { why } = await writeDown(root, join(root, '.feedback', id), { OPENROUTER_API_KEY: 'sk-secret' }, refused)
    expect(why).toBe('openrouter.ai answered 402: No credits')
  })

  test('goes to a server of your own where there is one', () => {
    expect(serviceOf({ COMMENTARY_URL: 'http://localhost:8000/v1/audio/transcriptions', OPENROUTER_API_KEY: 'k' })).toMatchObject({ url: 'http://localhost:8000/v1/audio/transcriptions', key: undefined, json: false })
    expect(serviceOf({})).toBeUndefined()
  })

  test('spreads a sentence over its time where a server knows no words', () => {
    expect(wordsOf({ from: 1000, until: 9000 }, { segments: [{ text: ' zwei Worte ', start: 1, end: 3 }] })).toEqual([{ word: 'zwei', at: 2000, until: 3000 }, { word: 'Worte', at: 3000, until: 4000 }])
  })
})

test('a file from a site without a desk becomes the same folder', () => {
  const path = join(root, 'commentary.json')
  writeFileSync(path, JSON.stringify({ commentary: 1, id, files: [{ name: 'recording.json', data: Buffer.from(JSON.stringify(recording)).toString('base64') }] }))
  expect(unpack(root, path)).toBe(id)
  expect(all(root)).toMatchObject([{ id }])
  writeFileSync(path, JSON.stringify({ commentary: 1, id, files: [{ name: '../../evil.ts', data: '' }] }))
  expect(() => unpack(root, path)).toThrow('not a file of a commentary')
})
