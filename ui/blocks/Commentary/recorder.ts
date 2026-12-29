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
/** Why there is no commentary, or none any more. `kept`: it was not handed over, and still lies in the browser. */
export type Trouble = 'denied' | 'no-microphone' | 'no-sound' | 'no-recorder' | 'gone' | 'failed' | 'kept'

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
  /** Goes on with one that a new page interrupted, and looks for those nobody ended. False when there is none in this tab. */
  resume(wishes: Omit<Wishes, 'pictures' | 'microphone'>): Promise<boolean>
  pause(): Promise<void>
  goOn(): Promise<void>
  mark(): void
  /** Pictures from now on, after a new page or a no. */
  picture(): Promise<void>
  finish(): Promise<void>
  /** Hands one over that nobody ended. */
  handOver(id: string): Promise<void>
  forget(id: string): Promise<void>
  /** The browser saves the file once more. */
  saveAgain(): Promise<void>
  /** Whoever spoke has seen where it is: back to the beginning. */
  close(): Promise<void>
  /** Something shows it, until the answer is called. Two seconds with nobody to stop it, and it pauses. */
  shown(): () => void
}

export interface State {
  phase: Phase
  /** How long somebody has spoken, in ms, up to `since`. */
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
  /** The browser keeps nothing: a new page would lose it. */
  fleeting: boolean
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
  memory: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  /** Takes it for this page until the page goes; false when another tab has it. */
  mine: (id: string) => Promise<boolean>
  /** Those that a page somewhere has; undefined where the browser cannot tell. */
  owned: () => Promise<ReadonlySet<string> | undefined>
  view: Window
}

/** Goes on through a page that is loaded anew, and no application can set it. */
export const clock = (): number => performance.timeOrigin + performance.now()

const active = 'ui.commentary.active'
const second = 1000
/** Nobody wrote to it for this long: its tab is gone. Only asked where the browser has no locks. */
const abandoned = 10 * second

const two = (value: number): string => String(value).padStart(2, '0')
/** The time, to be found by a person, and three letters: two may begin in one second. */
export function idOf(time: number, chance = Math.random()): string {
  const at = new Date(time)
  return [at.getFullYear(), ...[at.getMonth() + 1, at.getDate(), at.getHours(), at.getMinutes(), at.getSeconds()].map(two), Math.floor(chance * 36 ** 3).toString(36).padStart(3, '0')].join('-')
}

const lockOf = (id: string): string => `ui-commentary ${id}`
const locks = (): LockManager | undefined => (typeof navigator === 'undefined' ? undefined : navigator.locks)
const taken = new Set<string>()
/** One tab at a time: a new tab gets a copy of what the old one remembers. */
async function onlyHere(id: string): Promise<boolean> {
  if (taken.has(id) || !locks()) return true
  const got = await new Promise<boolean>((done) => {
    // The page before this one lets go of it as it leaves.
    void locks()!.request(lockOf(id), { signal: AbortSignal.timeout(2000) }, () => { done(true); return new Promise(() => undefined) }).catch(() => done(false))
  })
  if (got) taken.add(id)
  return got
}
async function ownedByPages(): Promise<ReadonlySet<string> | undefined> {
  const { held } = (await locks()?.query()) ?? {}
  return held && new Set(held.flatMap(({ name }) => (name?.startsWith(lockOf('')) ? [name.slice(lockOf('').length)] : [])))
}

/** What the tab remembers; where it may not, nothing. */
const tabMemory: Tools['memory'] = {
  getItem: (key) => { try { return sessionStorage.getItem(key) } catch { return null } },
  setItem: (key, value) => { try { sessionStorage.setItem(key, value) } catch { /* A new page finds it among those nobody ended. */ } },
  removeItem: (key) => { try { sessionStorage.removeItem(key) } catch { /* Nothing was written. */ } },
}

interface Now {
  head: Head; wishes: Wishes; log?: Log | undefined; ear?: Ear | undefined; pictures?: Pictures | undefined
  targets: Target[]; parts: number; seen: string; tick?: ReturnType<typeof setInterval>; writing: Promise<unknown>
  /** It is being handed over: what still comes, a yes to pictures for one, comes too late. */
  over?: true
}

export function createRecorder(given: Partial<Tools> = {}): Recorder {
  const tools: Tools = {
    clock, keep: openKeep, hear, pictures: startPictures, deliver, save, memory: tabMemory, mine: onlyHere, owned: ownedByPages,
    view: typeof window === 'undefined' ? (globalThis as unknown as Window) : window, ...given,
  }
  const state = shallowReactive<State>({
    phase: 'idle', spoken: 0, since: undefined, level: 0, silent: false, pictures: false, taken: 0, marks: 0, fleeting: false, trouble: undefined, handed: undefined, refused: undefined, left: [],
  })
  let kept: Promise<Keep> | undefined
  const keep = (): Promise<Keep> => (kept ??= tools.keep())
  let run: Now | undefined
  /** What was saved as a file, until somebody has seen it. */
  let saved: { head: Head; parcel: Files } | undefined

  // One step after the other: whoever stops while a pause still waits for the last second of the voice gets it.
  let step: Promise<unknown> = Promise.resolve()
  function inTurn<Result>(act: () => Promise<Result>): Promise<Result> {
    const mine = step.then(act)
    step = mine.catch(() => undefined)
    return mine
  }

  const at = (now: Now): number => Math.round(tools.clock() - Date.parse(now.head.startedAt))
  /** One after the other, so that the pieces of a file lie in their order. */
  function write(now: Now, row: Row): void {
    now.writing = now.writing.then(async () => {
      const place = await keep()
      await place.add(now.head.id, row)
      state.fleeting = place.fleeting()
    }).catch((failure: unknown) => console.error('commentary: something was not kept', failure))
  }

  // ---- A stretch: the voice and the log, from here to a pause, a new page or the end ----

  async function begin(now: Now): Promise<void> {
    const file = `audio-${++now.parts}`
    try {
      now.ear = await tools.hear({
        microphone: now.wishes.microphone,
        started: (type) => {
          write(now, { file: 'part', data: JSON.stringify({ file: `${file}.${endingOf(type)}`, from: at(now), type }) })
          Object.assign(state, { since: tools.clock(), silent: false })
        },
        heard: (data) => write(now, { file: `${file}.${endingOf(data.type)}`, data }),
        level: (level, silent) => Object.assign(state, { level, silent }),
        gone: () => { if (now.ear) { state.trouble = 'gone'; void recorder.pause() } },
      })
      now.log = startLog(tools.view, { now: () => at(now), moment: (why, _, spot) => void picture(now, why, spot), aim: now.wishes.aim }, { targets: now.targets })
      now.tick = setInterval(() => flush(now), second)
      tools.view.addEventListener('pagehide', hide)
      tools.view.addEventListener('beforeunload', warn)
      remember(now)
      state.phase = 'recording'
    } catch (failure) {
      await end(now)
      throw failure
    }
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
    const { ear } = now
    now.ear = undefined
    await ear?.stop()
    if (ear) write(now, { file: 'part', data: JSON.stringify({ until }) })
    Object.assign(state, { level: 0, silent: false })
    await now.writing
  }
  const hide = (): void => { if (run) { run.log?.settle(); flush(run) } }
  /** Only where a new page would lose it. */
  const warn = (event: Event): void => { if (run && state.fleeting) event.preventDefault() }
  const remember = ({ head: { id }, wishes: { microphone } }: Now, paused?: true): void => tools.memory.setItem(active, JSON.stringify({ id, microphone, paused }))

  function flush(now: Now): void {
    for (const problem of now.wishes.problems?.() ?? []) {
      // The list has them all, the oldest first.
      if (problem.at <= now.seen) continue
      now.seen = problem.at
      now.log?.add({ kind: 'problem', at: Math.max(0, Date.parse(problem.at) - Date.parse(now.head.startedAt)), text: wordsOf(problem) })
    }
    // Also when nothing happened: it is the last sign of life of somebody who only speaks.
    if (now.log) write(now, { file: 'log', data: JSON.stringify({ at: at(now), ...now.log.fresh() }) })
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
    if (now.pictures) return
    try {
      const pictures = await tools.pictures(() => { if (now.pictures === pictures) blind(now) })
      if (now.over) return pictures.stop()
      now.pictures = pictures
      state.pictures = true
    } catch { /* It goes on without. */ }
  }
  function blind(now: Now): void {
    now.pictures?.stop()
    now.pictures = undefined
    state.pictures = false
  }

  // ---- What the person does ----

  async function start(wishes: Wishes): Promise<void> {
    if (state.phase !== 'idle' && state.phase !== 'done') return
    await forgetSaved()
    Object.assign(state, { phase: 'starting', spoken: 0, since: undefined, taken: 0, marks: 0, trouble: undefined, handed: undefined, refused: undefined })
    const time = tools.clock()
    const now: Now = {
      head: { version: 1, id: idOf(time), startedAt: new Date(time).toISOString(), seen: time, app: wishes.app, ...(wishes.build ? { build: wishes.build } : {}), browser: tools.view.navigator.userAgent, language: wishes.language },
      wishes, targets: [], parts: 0, seen: wishes.problems?.().at(-1)?.at ?? '', writing: Promise.resolve(),
    }
    // First, while the press is fresh.
    if (wishes.pictures) await look(now)
    try {
      if (!(await tools.mine(now.head.id))) throw new Error('another tab has it')
      const place = await keep()
      await place.head(now.head)
      state.fleeting = place.fleeting()
      run = now
      await begin(now)
      if (state.pictures) void picture(now, 'start')
    } catch (failure) {
      run = undefined
      now.over = true
      blind(now)
      tools.memory.removeItem(active)
      await (await keep()).drop(now.head.id).catch(() => undefined)
      Object.assign(state, { phase: 'idle', trouble: troubleOf(failure) })
    }
  }

  async function resume(wishes: Omit<Wishes, 'pictures' | 'microphone'>): Promise<boolean> {
    if (run) return true
    const was = remembered(tools.memory.getItem(active))
    const head = was && (await (await keep()).heads()).find(({ id }) => id === was.id)
    if (!head || !(await tools.mine(head.id))) {
      tools.memory.removeItem(active)
      await findLeft()
      return false
    }
    const { parts, targets, taken, marks } = read(await (await keep()).rows(head.id))
    const now: Now = { head, wishes: { ...wishes, microphone: was.microphone, pictures: false }, targets, parts: parts.length, seen: head.startedAt, writing: Promise.resolve() }
    run = now
    Object.assign(state, { phase: 'starting', spoken: parts.reduce((sum, { from, until }) => sum + until - from, 0), taken, marks })
    // Who had paused is not heard again before they say so.
    if (was.paused) state.phase = 'paused'
    // What was said is not lost: it can be ended, or gone on with.
    else await begin(now).catch((failure: unknown) => Object.assign(state, { phase: 'paused', trouble: troubleOf(failure) }))
    return true
  }

  async function pause(): Promise<void> {
    if (!run || state.phase !== 'recording') return
    state.phase = 'paused'
    remember(run, true)
    await end(run)
  }
  async function goOn(): Promise<void> {
    if (!run || state.phase !== 'paused') return
    Object.assign(state, { phase: 'starting', trouble: undefined })
    await begin(run).catch((failure: unknown) => Object.assign(state, { phase: 'paused', trouble: troubleOf(failure) }))
  }

  async function finish(): Promise<void> {
    const now = run
    if (!now || (state.phase !== 'recording' && state.phase !== 'paused')) return
    const spoke = state.phase === 'recording'
    Object.assign(state, { phase: 'handing', trouble: undefined })
    now.over = true
    if (spoke) await end(now)
    blind(now)
    tools.view.removeEventListener('beforeunload', warn)
    run = undefined
    tools.memory.removeItem(active)
    await hand(now.head)
  }
  async function hand(head: Head): Promise<void> {
    try {
      const parcel = await pack(head)
      try {
        state.handed = await tools.deliver(parcel)
      } catch (failure) {
        state.refused = failure instanceof Error ? failure.message : String(failure)
        state.handed = await tools.save(parcel)
      }
      // In the project's folder it is safe. Whether the browser has saved a file nobody tells: it stays until somebody has seen it.
      if (state.handed.to === 'desk') await (await keep()).drop(head.id)
      else saved = { head, parcel }
      state.phase = 'done'
    } catch (failure) {
      console.error('commentary: not handed over', failure)
      Object.assign(state, { phase: 'idle', trouble: 'kept', left: [head, ...state.left.filter(({ id }) => id !== head.id)] })
    }
  }
  async function pack({ seen: _, ...head }: Head): Promise<Files> {
    const { files, events, targets, pointer, parts, length } = read(await (await keep()).rows(head.id))
    const recording: Recording = { ...head, length, parts: parts.filter(({ file }) => files.some(({ name }) => name === file)), targets, events: events.sort((a, b) => a.at - b.at), pointer }
    return { id: head.id, files: [...files, { name: 'recording.json', data: new Blob([JSON.stringify(recording, null, 1)], { type: 'application/json' }) }] }
  }
  async function forgetSaved(): Promise<void> {
    const { head } = saved ?? {}
    saved = undefined
    if (head) await (await keep()).drop(head.id)
  }

  /** Those that no page has any more. */
  async function findLeft(): Promise<void> {
    const [heads, owned] = [await (await keep()).heads(), await tools.owned()]
    state.left = heads.filter(({ id, seen }) => (owned ? !owned.has(id) : tools.clock() - seen > abandoned))
  }
  async function leave(id: string): Promise<Head | undefined> {
    const head = state.left.find((each) => each.id === id)
    // Another tab may have taken it up meanwhile.
    const mine = head !== undefined && (await tools.mine(id))
    state.left = state.left.filter((each) => each !== head)
    return mine ? head : undefined
  }

  let watched = 0
  let unwatched: ReturnType<typeof setTimeout> | undefined
  const recorder: Recorder = {
    state,
    start: (wishes) => inTurn(() => start(wishes)), resume: (wishes) => inTurn(() => resume(wishes)), pause: () => inTurn(pause), goOn: () => inTurn(goOn), finish: () => inTurn(finish),
    mark: () => {
      if (!run?.log || state.phase !== 'recording') return
      state.marks++
      run.log.mark()
      const { x, y } = run.log.events.at(-1) as Extract<Happened, { kind: 'mark' }>
      void picture(run, 'mark', x === undefined || y === undefined ? undefined : { x, y })
    },
    // Not in turn: the browser's question may stand there for as long as somebody likes, and they may stop meanwhile.
    picture: async () => { if (run) await look(run) },
    handOver: (id) => inTurn(async () => {
      if (state.phase !== 'idle') return
      const head = await leave(id)
      if (!head) return
      Object.assign(state, { phase: 'handing', trouble: undefined, refused: undefined })
      await hand(head)
    }),
    forget: (id) => inTurn(async () => { if (await leave(id)) await (await keep()).drop(id) }),
    saveAgain: async () => { if (saved) await tools.save(saved.parcel) },
    close: () => inTurn(async () => {
      if (state.phase !== 'done') return
      await forgetSaved()
      Object.assign(state, { phase: 'idle', handed: undefined, refused: undefined })
    }),
    shown: () => {
      watched++
      clearTimeout(unwatched)
      return () => {
        if (--watched > 0) return
        // A module that is replaced while somebody develops comes back at once.
        unwatched = setTimeout(() => { if (run) blind(run); void recorder.pause() }, 2 * second)
      }
    },
  }
  return recorder
}

function remembered(text: string | null): { id: string; microphone?: string; paused?: true } | undefined {
  try { return text === null ? undefined : (JSON.parse(text) as { id: string }) } catch { return undefined }
}

/** The one of this tab. */
export const commentary: Recorder = createRecorder()

const endingOf = (type: string): string => (/mp4|aac/.test(type) ? 'm4a' : /ogg/.test(type) ? 'ogg' : 'webm')

function troubleOf(failure: unknown): Trouble {
  const name = (failure as { name?: string } | null)?.name
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied'
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'no-microphone'
  if (name === 'NotReadableError') return 'no-sound'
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
  const cut = (): void => {
    const open = parts.at(-1)
    // A piece of the voice is a second: with nothing else to go by, that many.
    if (open && open.until === undefined) open.until = Math.max(last, open.from + second * (pieces.get(open.file)?.length ?? 0))
  }
  for (const { file, data } of rows) {
    if (typeof data !== 'string') pieces.set(file, [...(pieces.get(file) ?? []), data])
    else if (file === 'log') {
      const { at, events, targets, pointer } = JSON.parse(data) as typeof log & { at: number }
      log.events.push(...events)
      log.targets.push(...targets)
      log.pointer.push(...pointer)
      last = at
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
