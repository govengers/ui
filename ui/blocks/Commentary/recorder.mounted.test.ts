import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import type { Files, Handed } from './deliver'
import { memoryKeep, type Keep } from './keep'
import { createRecorder, type Recorder, type Tools } from './recorder'
import type { Recording } from './types'
import { hear, type HearOptions } from './voice'

const began = Date.UTC(2026, 11, 29, 13, 32, 7)
let time = 0
let keep: Keep
let ear: HearOptions
let given: Files[] = []
let memory: Map<string, string>
let recorders: Recorder[] = []
const wishes = { app: 'Strazze', language: 'en', pictures: false }

function recorder(tools: Partial<Tools> = {}): Recorder {
  const made = createRecorder({
    clock: () => began + time,
    keep: async () => keep,
    hear: async (options) => {
      ear = options
      options.started('audio/webm')
      return { stop: async () => options.heard(new Blob(['end'], { type: 'audio/webm' })) }
    },
    pictures: async () => ({ take: async () => new Blob(['picture'], { type: 'image/webp' }), stop: () => undefined }),
    deliver: async (files) => { given.push(files); return { to: 'desk', folder: `.feedback/${files.id}`, text: 'Too small.' } },
    save: async (files) => { given.push(files); return { to: 'file', name: `commentary-${files.id}.json` } },
    memory: { getItem: (key) => memory.get(key) ?? null, setItem: (key, value) => { memory.set(key, value) }, removeItem: (key) => { memory.delete(key) } },
    mine: async () => true,
    owned: async () => new Set(),
    ...tools,
  })
  recorders.push(made)
  return made
}
const say = (word: string): void => ear.heard(new Blob([word], { type: 'audio/webm' }))
const recordingOf = async (files: Files | undefined): Promise<Recording> => JSON.parse(await files!.files.find(({ name }) => name === 'recording.json')!.data.text()) as Recording
const textOf = async (files: Files | undefined, name: string): Promise<string | undefined> => await files!.files.find((each) => each.name === name)?.data.text()

beforeEach(() => {
  time = 0
  keep = { ...memoryKeep(), fleeting: () => false }
  given = []
  memory = new Map()
  document.body.innerHTML = '<main data-page="invoices"><button>New invoice</button></main>'
})
afterEach(async () => {
  for (const each of recorders) await each.finish()
  recorders = []
  document.body.innerHTML = ''
})

describe('a commentary', () => {
  test('is the voice, what happened, and the time of both on one clock', async () => {
    const one = recorder()
    await one.start({ ...wishes, build: '0.4.0' })
    expect(one.state.phase).toBe('recording')
    say('too ')
    time = 1200
    document.querySelector('button')!.click()
    time = 5000
    await one.finish()

    expect(one.state).toMatchObject({ phase: 'done', spoken: 5000, handed: { to: 'desk' } })
    expect(await textOf(given[0], 'audio-1.webm')).toBe('too end')
    const recording = await recordingOf(given[0])
    expect(recording).toMatchObject({ app: 'Strazze', build: '0.4.0', length: 5000, parts: [{ file: 'audio-1.webm', from: 0, until: 5000 }] })
    expect(recording.events.find(({ kind }) => kind === 'press')).toMatchObject({ at: 1200, on: 0 })
    expect(recording.targets[0]).toMatchObject({ page: 'invoices', name: 'New invoice' })
    // Handed over, it lies in the project and not in the browser any more.
    expect(await keep.heads()).toEqual([])
    expect(memory.size).toBe(0)
  })

  test('a pause ends a stretch: what is said and done meanwhile is in none', async () => {
    const one = recorder()
    await one.start(wishes)
    time = 2000
    await one.pause()
    expect(one.state).toMatchObject({ phase: 'paused', spoken: 2000 })
    document.querySelector('button')!.click()
    time = 9000
    await one.goOn()
    time = 10_000
    await one.finish()
    const recording = await recordingOf(given[0])
    expect(recording.parts.map(({ file, from, until }) => [file, from, until])).toEqual([['audio-1.webm', 0, 2000], ['audio-2.webm', 9000, 10_000]])
    expect(recording.events.some(({ kind }) => kind === 'press')).toBe(false)
    expect(one.state.spoken).toBe(3000)
  })

  test('goes on in the page that is loaded anew, with its targets, its parts and its time', async () => {
    const before = recorder()
    await before.start({ ...wishes, pictures: true })
    document.querySelector('button')!.click()
    say('one')
    time = 3000
    await Bun.sleep(5)
    window.dispatchEvent(new Event('pagehide'))
    await Bun.sleep(5)
    time = 4000
    const after = recorder()
    expect(await after.resume(wishes)).toBe(true)
    expect(after.state).toMatchObject({ phase: 'recording', taken: 1 })
    time = 6000
    document.querySelector('button')!.click()
    await after.finish()
    // The page before was gone in the middle of it: nobody ended the first stretch.
    const recording = await recordingOf(given[0])
    expect(recording.parts.map(({ file, from }) => [file, from])).toEqual([['audio-1.webm', 0], ['audio-2.webm', 4000]])
    expect(await textOf(given[0], 'audio-1.webm')).toBe('one')
    expect(recording.targets.filter(({ name }) => name === 'New invoice')).toHaveLength(1)
    expect(recording.events.filter(({ kind }) => kind === 'press').map(({ at }) => at)).toEqual([0, 6000])
  })

  test('is left alone by a second tab, and is not begun by a page that has none', async () => {
    const one = recorder()
    expect(await one.resume(wishes)).toBe(false)
    await one.start(wishes)
    const other = recorder({ mine: async () => false })
    expect(await other.resume(wishes)).toBe(false)
    expect(other.state.phase).toBe('idle')
  })

  test('becomes a file when the desk does not take it, and is there to be saved again until somebody has seen it', async () => {
    const one = recorder({ deliver: async () => { throw new Error('500 disk full') } })
    await one.start(wishes)
    await one.finish()
    expect(one.state).toMatchObject({ phase: 'done', refused: '500 disk full', handed: { to: 'file' } satisfies Partial<Handed> })
    expect(await keep.heads()).toHaveLength(1)
    await one.saveAgain()
    expect(given).toHaveLength(2)
    await one.close()
    expect(one.state.phase).toBe('idle')
    expect(await keep.heads()).toEqual([])
  })

  test('one that could not be handed over is offered again, and nothing hangs', async () => {
    let fails = true
    const one = recorder({ deliver: async () => { throw new Error('500') }, save: async ({ id }) => { if (fails) throw new Error('no'); return { to: 'file', name: id } } })
    await one.start(wishes)
    say('kept')
    await one.finish()
    expect(one.state).toMatchObject({ phase: 'idle', trouble: 'kept' })
    fails = false
    await one.handOver(one.state.left[0]!.id)
    expect(one.state).toMatchObject({ phase: 'done', left: [], trouble: undefined })
  })

  test('offers one that nobody ended', async () => {
    await keep.head({ version: 1, id: '2026-12-29-10-00-00', startedAt: new Date(began - 60_000).toISOString(), seen: began - 30_000, app: 'Strazze', browser: '', language: 'en' })
    await keep.add('2026-12-29-10-00-00', { file: 'part', data: JSON.stringify({ file: 'audio-1.webm', from: 100, type: 'audio/webm' }) })
    await keep.add('2026-12-29-10-00-00', { file: 'audio-1.webm', data: new Blob(['lost'], { type: 'audio/webm' }) })
    const one = recorder()
    await one.resume(wishes)
    expect(one.state.left.map(({ id }) => id)).toEqual(['2026-12-29-10-00-00'])
    await one.handOver('2026-12-29-10-00-00')
    expect(one.state).toMatchObject({ phase: 'done', left: [] })
    expect(await textOf(given[0], 'audio-1.webm')).toBe('lost')
  })

  test('leaves alone what a page in another tab still has', async () => {
    await keep.head({ version: 1, id: 'theirs-now', startedAt: new Date(began - 60_000).toISOString(), seen: began - 30_000, app: 'Strazze', browser: '', language: 'en' })
    const one = recorder({ owned: async () => new Set(['theirs-now']) })
    await one.resume(wishes)
    expect(one.state.left).toEqual([])
  })

  test('a stop right after a pause waits for the last second of the voice', async () => {
    let end = (): void => undefined
    const one = recorder({
      hear: async ({ started, heard }) => {
        started('audio/webm')
        return { stop: async () => { await new Promise<void>((done) => { end = done }); heard(new Blob(['last'], { type: 'audio/webm' })) } }
      },
    })
    await one.start(wishes)
    const both = [one.pause(), one.finish()]
    await Bun.sleep(5)
    expect(given).toEqual([])
    end()
    await Promise.all(both)
    expect(await textOf(given[0], 'audio-1.webm')).toBe('last')
  })

  test('who had paused is not heard again by a new page', async () => {
    const before = recorder()
    await before.start({ ...wishes, microphone: 'usb' })
    await before.pause()
    let heard: string | undefined
    const after = recorder({ hear: async (options) => { heard = options.microphone; options.started('audio/webm'); return { stop: async () => undefined } } })
    await after.resume(wishes)
    expect([after.state.phase, heard]).toEqual(['paused', undefined])
    await after.goOn()
    expect([after.state.phase, heard]).toEqual(['recording', 'usb'])
  })

  test('a yes to pictures that comes after the end takes none', async () => {
    let allow = (): void => undefined
    let stopped = 0
    const one = recorder({ pictures: async () => { await new Promise<void>((done) => { allow = done }); return { take: async () => undefined, stop: () => { stopped++ } } } })
    await one.start(wishes)
    const asked = one.picture()
    await one.finish()
    allow()
    await asked
    expect([stopped, one.state.pictures]).toEqual([1, false])
  })

  test('says why it did not begin, and leaves nothing behind', async () => {
    const one = recorder({ hear: async () => { throw new DOMException('no', 'NotAllowedError') } })
    await one.start(wishes)
    expect(one.state).toMatchObject({ phase: 'idle', trouble: 'denied' })
    expect(await keep.heads()).toEqual([])
  })

  test('gives up on a microphone that sends nothing, and lets go of it', async () => {
    let stopped = 0
    const stream = { getTracks: () => [{ stop: () => { stopped++ } }] }
    const before = [Object.getOwnPropertyDescriptor(globalThis, 'MediaRecorder'), Object.getOwnPropertyDescriptor(navigator, 'mediaDevices')] as const
    Object.defineProperty(globalThis, 'MediaRecorder', { configurable: true, value: class extends EventTarget { static isTypeSupported = () => true; start(): void { /* Nothing comes. */ } } })
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => stream } })
    try {
      const one = recorder({ hear: (options) => hear(options, 5) })
      await one.start(wishes)
      expect(one.state).toMatchObject({ phase: 'idle', trouble: 'no-sound' })
      expect([stopped, await keep.heads()]).toEqual([1, []])
    } finally {
      for (const [index, [of, name]] of ([[globalThis, 'MediaRecorder'], [navigator, 'mediaDevices']] as const).entries()) {
        if (before[index]) Object.defineProperty(of, name, before[index])
        else Reflect.deleteProperty(of, name)
      }
    }
  })

  test('goes on without pictures when the browser may not take any', async () => {
    const one = recorder({ pictures: async () => { throw new DOMException('no', 'NotAllowedError') } })
    await one.start({ ...wishes, pictures: true })
    expect(one.state).toMatchObject({ phase: 'recording', pictures: false })
  })

  test('takes the errors of the application along, those from before not', async () => {
    const problems = [{ at: new Date(began - 1000).toISOString(), text: 'old' }]
    const one = recorder()
    await one.start({ ...wishes, problems: () => problems })
    time = 2000
    problems.push({ at: new Date(began + 1500).toISOString(), text: 'TypeError: x is undefined' })
    await one.finish()
    expect((await recordingOf(given[0])).events.filter(({ kind }) => kind === 'problem')).toEqual([{ kind: 'problem', at: 1500, text: 'TypeError: x is undefined' }])
  })

  test('pauses when the microphone is pulled out', async () => {
    const one = recorder()
    await one.start(wishes)
    ear.gone()
    await Bun.sleep(5)
    expect(one.state).toMatchObject({ phase: 'paused', trouble: 'gone' })
  })
})
