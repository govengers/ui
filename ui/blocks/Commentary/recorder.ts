// The commentary itself: the voice in stretches, the log of what happens on the page, pictures, all on
// one clock, kept second by second. It belongs to the tab, not to a component: a page that is left does
// not end it, and one that is loaded anew takes it up where it was (`resume`). Commentary.vue shows it.
import { shallowReactive } from 'vue'
import { deliver, save, type Files, type Handed } from './deliver'
import { startLog, type Log } from './events'
import { openKeep, type Keep, type Row } from './keep'
import { startPictures, type Pictures } from './pictures'
import type { Happened, Head, Part, Recording, Target } from './types'
import { hear, type Ear } from './voice'

export type Phase = 'idle' | 'starting' | 'recording' | 'paused' | 'handing' | 'done'
/** Why there is no commentary, or none any more. */
export type Trouble = 'denied' | 'no-microphone' | 'no-recorder' | 'gone' | 'failed'

/** What FeedbackCapture's buffer holds: a line of the console, or a request that failed. */
export interface Problem { at: string; text?: string; method?: string; url?: string; status?: number | null; error?: string | null }

const wordsOf = ({ text, method, url, status, error }: Problem): string => (text ?? [method, url, status, error].filter(Boolean).join(' ')).slice(0, 500)

export interface Wishes {
  app: string
  build?: string | undefined
  language: string
  /** A microphone by its id; the usual one without. */
  microphone?: string | undefined
  pictures: boolean
  /** Errors and failed requests the application has collected, all of them each time. */
  problems?: (() => readonly Problem[]) | undefined
  /** What is pointed at while Alt is held; `done` when it was, or was marked. */
  aim?: ((box: DOMRect | null, done?: boolean) => void) | undefined
}

export interface Recorder {
  readonly state: State
  start(wishes: Wishes): Promise<void>
  /** Goes on with one that a new page interrupted; false when there is none in this tab. */
  resume(wishes: Omit<Wishes, 'pictures'>): Promise<boolean>
  pause(): Promise<void>
  goOn(): Promise<void>
  mark(): void
  /** Pictures from now on, after a new page or a no. */
  picture(): Promise<void>
  finish(): Promise<void>
  /** Hands one over that nobody ended. */
  handOver(id: string): Promise<void>
  forget(id: string): Promise<void>
  /** Back to the beginning after it was handed over. */
  close(): void
}

export interface State {
  phase: Phase
  /** How long somebody has spoken, up to `since`. */
  spoken: number
  /** When the present stretch began, on the clock of `clock()`. */
  since: number | undefined
  /** 0 to 1. */
  level: number
  /** Four seconds and not a sound. */
  silent: boolean
  /** Pictures are being taken. */
  pictures: boolean
  taken: number
  marks: number
  trouble: Trouble | undefined
  handed: Handed | undefined
  /** The desk did not take it: why. It went into a file instead. */
  refused: string | undefined
  /** Commentaries nobody ended: a tab was closed. */
  left: Head[]
}

/** What the browser brings; a test brings its own. */
export interface Tools {
  clock: () => number
  keep: () => Promise<Keep>
  hear: typeof hear
  pictures: typeof startPictures
  deliver: typeof deliver
  save: typeof save
  memory: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | undefined
  /** Whether this page may go on with it: not when a second tab has it. */
  mine: (id: string) => Promise<boolean>
  view: Window
}

/** Goes on through a page that is loaded anew, and no application can set it. */
export const clock = (): number => performance.timeOrigin + performance.now()

const active = 'ui.commentary.active'
const second = 1000
/** Nobody wrote to it for this long: its tab is gone. */
const abandoned = 10 * second

const two = (value: number): string => String(value).padStart(2, '0')
export function idOf(time: number): string {
  const at = new Date(time)
  return [at.getFullYear(), ...[at.getMonth() + 1, at.getDate(), at.getHours(), at.getMinutes(), at.getSeconds()].map(two)].join('-')
}

/** One tab at a time: a new tab gets a copy of what the old one remembers. */
async function onlyHere(id: string): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.locks) return true
  return await new Promise((done) => {
    // The page before this one lets go of it as it leaves.
    void navigator.locks.request(`ui-commentary ${id}`, { signal: AbortSignal.timeout(2000) }, () => { done(true); return new Promise(() => undefined) }).catch(() => done(false))
  })
}

const tabMemory = (): Tools['memory'] => { try { return sessionStorage } catch { return undefined } }

interface Now { head: Head; wishes: Wishes; log?: Log | undefined; ear?: Ear | undefined; pictures?: Pictures | undefined; targets: Target[]; parts: number; seen: string; tick?: ReturnType<typeof setInterval>; writing: Promise<unknown> }

export function createRecorder(given: Partial<Tools> = {}): Recorder {
  const tools: Tools = { clock, keep: openKeep, hear, pictures: startPictures, deliver, save, memory: undefined, mine: onlyHere, view: globalThis as unknown as Window, ...given }
  const memory = (): Tools['memory'] => given.memory ?? tabMemory()
  const state = shallowReactive<State>({ phase: 'idle', spoken: 0, since: undefined, level: 0, silent: false, pictures: false, taken: 0, marks: 0, trouble: undefined, handed: undefined, refused: undefined, left: [] })
  let kept: Promise<Keep> | undefined
  const keep = (): Promise<Keep> => (kept ??= tools.keep())
  let run: Now | undefined

  const at = (now: Now): number => Math.round(tools.clock() - Date.parse(now.head.startedAt))
  /** One after the other, so that the pieces of a file lie in their order. */
  function write(now: Now, row: Row): void {
    now.writing = now.writing.then(async () => (await keep()).add(now.head.id, row)).catch((failure: unknown) => console.warn('commentary: not kept', failure))
  }

  // ---- A stretch: the voice and the log, from here to a pause, a new page or the end ----

  async function begin(now: Now): Promise<void> {
    const file = `audio-${++now.parts}`
    let from = 0
    now.ear = await tools.hear({
      microphone: now.wishes.microphone,
      started: (type) => {
        from = at(now)
        write(now, { file: 'part', data: JSON.stringify({ file: `${file}.${endingOf(type)}`, from, type }) })
        Object.assign(state, { since: tools.clock(), phase: 'recording', silent: false })
      },
      heard: (data) => write(now, { file: `${file}.${endingOf(data.type)}`, data }),
      level: (level, silent) => Object.assign(state, { level, silent }),
      gone: () => { state.trouble = 'gone'; void pause() },
    })
    now.log = startLog(tools.view, { now: () => at(now), moment: (why, _, spot) => void picture(now, why, spot), aim: now.wishes.aim }, { targets: now.targets })
    now.tick = setInterval(() => flush(now), second)
    tools.view.addEventListener('pagehide', hide)
  }
  async function end(now: Now): Promise<void> {
    clearInterval(now.tick)
    tools.view.removeEventListener('pagehide', hide)
    const until = at(now)
    now.log?.stop()
    flush(now)
    now.targets = now.log?.targets ?? now.targets
    now.log = undefined
    if (state.since !== undefined) Object.assign(state, { spoken: state.spoken + tools.clock() - state.since, since: undefined })
    await now.ear?.stop()
    now.ear = undefined
    write(now, { file: 'part', data: JSON.stringify({ until }) })
    Object.assign(state, { level: 0, silent: false })
    await now.writing
  }
  const hide = (): void => { if (run) { run.log?.settle(); flush(run) } }

  function flush(now: Now): void {
    for (const problem of now.wishes.problems?.() ?? []) {
      // The list has them all, the oldest first.
      if (problem.at <= now.seen) continue
      now.seen = problem.at
      now.log?.add({ kind: 'problem', at: Math.max(0, Date.parse(problem.at) - Date.parse(now.head.startedAt)), text: wordsOf(problem) })
    }
    const fresh = now.log?.fresh()
    if (fresh && (fresh.events.length || fresh.targets.length || fresh.pointer.length)) write(now, { file: 'log', data: JSON.stringify(fresh) })
    now.head.seen = tools.clock()
    now.writing = now.writing.then(async () => (await keep()).head(now.head)).catch(() => undefined)
  }

  async function picture(now: Now, why: Extract<Happened, { kind: 'picture' }>['why'], spot?: { x: number; y: number }): Promise<void> {
    // A page that was just opened is not drawn yet.
    if (why === 'page') await new Promise((done) => setTimeout(done, 600))
    const when = at(now)
    const image = await now.pictures?.take(spot, why === 'mark' || why === 'point').catch(() => undefined)
    if (!image || !now.log) return
    const file = `picture-${String(++state.taken).padStart(3, '0')}.webp`
    write(now, { file, data: image })
    now.log.add({ kind: 'picture', at: when, file, why })
  }
  async function look(now: Now): Promise<void> {
    try {
      now.pictures = await tools.pictures(() => { now.pictures?.stop(); now.pictures = undefined; state.pictures = false })
      state.pictures = true
    } catch { state.pictures = false }
  }

  // ---- What the person does ----

  async function start(wishes: Wishes): Promise<void> {
    if (!['idle', 'done'].includes(state.phase)) return
    Object.assign(state, { phase: 'starting', spoken: 0, since: undefined, taken: 0, marks: 0, trouble: undefined, handed: undefined, refused: undefined })
    const time = tools.clock()
    const now: Now = {
      head: { version: 1, id: idOf(time), startedAt: new Date(time).toISOString(), seen: time, app: wishes.app, ...(wishes.build ? { build: wishes.build } : {}), browser: tools.view.navigator.userAgent, language: wishes.language },
      wishes, targets: [], parts: 0, seen: wishes.problems?.().at(-1)?.at ?? '', writing: Promise.resolve(),
    }
    // First, while the press is fresh.
    if (wishes.pictures) await look(now)
    try {
      await (await keep()).head(now.head)
      await tools.mine(now.head.id)
      run = now
      await begin(now)
      memory()?.setItem(active, now.head.id)
      if (state.pictures) void picture(now, 'start')
    } catch (failure) {
      run = undefined
      now.pictures?.stop()
      await (await keep()).drop(now.head.id).catch(() => undefined)
      Object.assign(state, { phase: 'idle', pictures: false, trouble: troubleOf(failure) })
    }
  }

  async function resume(wishes: Omit<Wishes, 'pictures'>): Promise<boolean> {
    const id = memory()?.getItem(active)
    if (!id || run) return run !== undefined
    const head = (await (await keep()).heads()).find((each) => each.id === id && !each.handed)
    if (!head || !(await tools.mine(id))) { memory()?.removeItem(active); return false }
    const { parts, targets, taken, marks } = read(await (await keep()).rows(id))
    const now: Now = { head, wishes: { ...wishes, pictures: false }, targets, parts: parts.length, seen: head.startedAt, writing: Promise.resolve() }
    run = now
    Object.assign(state, { phase: 'starting', spoken: parts.reduce((sum, { from, until }) => sum + until - from, 0), taken, marks })
    try {
      await begin(now)
    } catch (failure) {
      // What was said is not lost: it can be ended, or gone on with.
      Object.assign(state, { phase: 'paused', trouble: troubleOf(failure) })
    }
    return true
  }

  async function pause(): Promise<void> {
    if (!run || state.phase !== 'recording') return
    state.phase = 'paused'
    await end(run)
  }
  async function goOn(): Promise<void> {
    if (!run || state.phase !== 'paused') return
    Object.assign(state, { phase: 'starting', trouble: undefined })
    try { await begin(run) } catch (failure) { Object.assign(state, { phase: 'paused', trouble: troubleOf(failure) }) }
  }

  async function finish(): Promise<void> {
    const now = run
    if (!now || !['recording', 'paused'].includes(state.phase)) return
    const spoke = state.phase === 'recording'
    state.phase = 'handing'
    if (spoke) await end(now)
    now.pictures?.stop()
    state.pictures = false
    run = undefined
    memory()?.removeItem(active)
    await hand(now.head)
  }
  async function hand(head: Head): Promise<void> {
    const parcel = await pack(head)
    try {
      state.handed = await tools.deliver(parcel)
    } catch (failure) {
      state.refused = failure instanceof Error ? failure.message : String(failure)
      state.handed = await tools.save(parcel)
    }
    // A file somebody may still want again; in the project's folder it is safe.
    if (state.handed.to === 'desk') await (await keep()).drop(head.id)
    else await (await keep()).head({ ...head, handed: true })
    state.phase = 'done'
  }
  async function pack({ seen: _, handed: __, ...head }: Head): Promise<Files> {
    const rows = await (await keep()).rows(head.id)
    const { files, events, targets, pointer, parts, length } = read(rows)
    const recording: Recording = { ...head, length, parts: parts.filter(({ file }) => files.some(({ name }) => name === file)), targets, events: events.sort((a, b) => a.at - b.at), pointer }
    return { id: head.id, files: [...files, { name: 'recording.json', data: new Blob([JSON.stringify(recording, null, 1)], { type: 'application/json' }) }] }
  }

  async function tidy(): Promise<void> {
    const heads = await (await keep()).heads()
    for (const { id } of heads.filter(({ handed, seen }) => handed && tools.clock() - seen > 24 * 3600 * second)) await (await keep()).drop(id)
    state.left = heads.filter(({ id, handed, seen }) => !handed && id !== run?.head.id && tools.clock() - seen > abandoned)
  }

  return {
    state, start, pause, goOn, finish,
    resume: async (wishes) => {
      const goes = await resume(wishes)
      if (!goes) await tidy()
      return goes
    },
    mark: () => {
      if (!run?.log || state.phase !== 'recording') return
      state.marks++
      run.log.mark()
      const { x, y } = run.log.events.at(-1) as Extract<Happened, { kind: 'mark' }>
      void picture(run, 'mark', x === undefined || y === undefined ? undefined : { x, y })
    },
    picture: async () => { if (run) await look(run) },
    handOver: async (id) => {
      const head = state.left.find((each) => each.id === id)
      if (!head || state.phase !== 'idle') return
      Object.assign(state, { phase: 'handing', left: state.left.filter((each) => each !== head), refused: undefined })
      await hand(head)
    },
    forget: async (id) => {
      state.left = state.left.filter((each) => each.id !== id)
      await (await keep()).drop(id)
    },
    close: () => { if (state.phase === 'done') Object.assign(state, { phase: 'idle', handed: undefined, refused: undefined }) },
  }
}

/** The one of this tab. */
export const commentary: Recorder = createRecorder()

const endingOf = (type: string): string => (/mp4|aac/.test(type) ? 'm4a' : /ogg/.test(type) ? 'ogg' : 'webm')

function troubleOf(failure: unknown): Trouble {
  const name = (failure as { name?: string } | null)?.name
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied'
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'no-microphone'
  if (name === 'NotSupportedError') return 'no-recorder'
  console.warn('commentary', failure)
  return 'failed'
}

/** The rows of one, put together. A stretch without an end was cut off by a new page: it ends with the last thing that is known of it. */
function read(rows: readonly Row[]): Omit<Recording, keyof Head> & { files: Files['files']; taken: number; marks: number } {
  const pieces = new Map<string, Blob[]>()
  const parts: (Omit<Part, 'until'> & { until?: number })[] = []
  const log: Pick<Recording, 'events' | 'targets' | 'pointer'> = { events: [], targets: [], pointer: [] }
  /** The last sign of life in a stretch. */
  let last = 0
  const cut = (): void => { const open = parts.at(-1); if (open && open.until === undefined) open.until = Math.max(open.from, last) }
  for (const { file, data } of rows) {
    if (typeof data !== 'string') pieces.set(file, [...(pieces.get(file) ?? []), data])
    else if (file === 'log') {
      const { events, targets, pointer } = JSON.parse(data) as typeof log
      log.events.push(...events)
      log.targets.push(...targets)
      log.pointer.push(...pointer)
      last = Math.max(last, ...events.map((event) => ('until' in event ? event.until : event.at)), pointer.at(-1)?.[0] ?? 0)
    } else {
      const part = JSON.parse(data) as Partial<Part>
      if (part.file === undefined) { const open = parts.at(-1); if (open) open.until = part.until ?? last }
      else { cut(); parts.push(part as Part) }
    }
  }
  cut()
  return {
    ...log, parts: parts as Part[], files: [...pieces].map(([name, blobs]) => ({ name, data: new Blob(blobs, { type: blobs[0]!.type }) })),
    length: Math.max(last, parts.at(-1)?.until ?? 0), taken: log.events.filter(({ kind }) => kind === 'picture').length, marks: log.events.filter(({ kind }) => kind === 'mark').length,
  }
}
