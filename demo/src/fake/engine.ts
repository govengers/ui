// The demo's in-browser fake livewire backend (D14): a `fetch` for the REST routes and a WebSocket
// class for the socket, both speaking livewire's wire protocol over the tables of a world
// (world.ts), so the vendored runtime.ts and vue.ts, and every piece on them, run unchanged on any
// world. This file answers reads and calls; socket.ts carries them over frames and pushes what
// changed, rest.ts over requests, store.ts holds the rows and what an undo needs, clock.ts the time.

import { uuidv7, type DistinctValue, type FilterItem, type ListResponse, type PresenceItem, type WebSocketLike } from '../api/runtime'
import { createClock, wait, type Clock } from './clock'
import { Refusal, canonical, distinctValues, listPage, notFound, parseFilter, select, withoutField, type Row } from './query'
import { createFetch } from './rest'
import { checked } from './rules'
import { createSockets } from './socket'
import { createStore } from './store'
import type { Context, Store, TableDefinition, World } from './world'

/**
 * What a visitor may ask to see (`?show=`): reads that never answer, a workspace with nothing in
 * it, reads that fail, answers that take 2.5 seconds, a lost connection, changes that are refused.
 */
export type Showing = 'normal' | 'loading' | 'empty' | 'error' | 'slow' | 'offline' | 'refuse'

export interface EngineOptions {
  /** The time the world lives in; the real time without one. */
  clock?: Clock
  /** How long a request takes in ms (default 150), so loading states show; jobs and uploads step in multiples of it. */
  latency?: number
  /** The seed of the data and of the random changes (default 1). */
  seed?: number
}

/** A call's answer: its status and the body, none for 204. */
export interface Answer {
  status: number
  payload?: unknown
}

export interface EngineStore<Tables> extends Store<Tables> {
  /** One random, plausible change by somebody else, as the world defines it. */
  tick(): void
  /** Evicts every unnamed stored filter, as the server's cap may (D54): a read naming one answers 404 and the runtime sends it inline. */
  forgetFilters(): void
  /** Closes every socket as a lost network does (1006): the runtime reconnects after its delay. */
  dropSockets(): void
}

export interface FakeEngine<Tables = any, Shown = any> {
  /** Pass as ClientOptions.fetch. */
  fetch: typeof fetch
  /** Pass as LiveOptions.WebSocket. */
  WebSocket: new (url: string) => WebSocketLike
  store: EngineStore<Tables>
  /** What the world's handlers get, for a script that changes the world from outside. */
  context: Context<Tables, Shown>
  /** Runs `work` as one step and answers its undo token, for a script that wants to take it back. */
  step(work: () => void): string | undefined
  /** Who is signed in from now on; make a new pair afterwards, as after every login. */
  signIn(user: string): void
  /** Forces a state on every view; `empty` and `normal` put the tables back to their start. */
  show(state: Showing): void
  readonly showing: Showing
  /** The tables, the clock and every plan back to the start. */
  reset(): void
}

/** What the transports ask of the engine. */
export interface Server {
  readonly latency: number
  readonly showing: Showing
  /** One more with every reset: what was sent before it is not done in the world that began since. */
  readonly age: number
  /** The answer to a read by its socket target. */
  read(target: string, parameters: Record<string, string>): unknown
  /** Runs a call; a key seen before gets its first answer again without running it (D16). */
  call(name: string, parameters: Record<string, string>, body: unknown, key: string | undefined): Answer
  receive(name: string, parameters: Record<string, string>, body: unknown, contentType: string | null, key: string | undefined): Promise<Answer>
  /** Every row of a table under the filter and sort, for an export; without what is there for the search alone. */
  exported(table: string, parameters: Record<string, string>): { columns: string[]; rows: Row[] }
  filterOf(table: string, parameters: Record<string, string>): unknown
  /** The table a target lists or counts, when a stored filter may name it (D13). */
  filterable(target: string): string | undefined
  filters: Map<string, FilterItem>
  saveFilter(body: unknown): FilterItem
  recordOf(table: string | undefined, id: string | undefined): string
  display(): string
  /** Who joined a record ("customers:<id>"), by socket id (D37). */
  presences: Map<string, Map<string, PresenceItem>>
  world: World
}

const maximumUpload = 10 * 1024 * 1024

export function createFakeEngine<Tables, Shown>(world: World<Tables, Shown, any>, options: EngineOptions = {}): FakeEngine<Tables, Shown> {
  const clock = options.clock ?? createClock()
  const base = options.latency ?? 150
  let showing: Showing = 'normal'
  let user = world.user?.id ?? ''
  let random = createRandom((options.seed ?? 1) + 1)
  const filters = new Map<string, FilterItem>()
  const idempotency = new Map<string, Answer>()
  /** The uploads that are on their way, by the same keys. */
  const arriving = new Map<string, Promise<Answer>>()
  /** One more with every reset. */
  let age = 0
  const presences = new Map<string, Map<string, PresenceItem>>()

  const seeded = (): Record<string, Row[]> => {
    const rows = world.seed({ now: clock.now(), random: createRandom(options.seed ?? 1) }) as unknown as Record<string, Row[]>
    if (showing !== 'empty') return rows
    const keep: readonly string[] = world.keep ?? []
    return Object.fromEntries(Object.entries(rows).map(([name, all]) => [name, keep.includes(name) ? all : []]))
  }
  const store = createStore(seeded(), () => sockets.changed())
  const definitions = world.tables as Record<string, TableDefinition<any, any, any> | undefined>
  const fieldsFor = (table: string) => world.fields[table] ?? []

  const context = {
    tables: store.tables,
    insert: store.insert, update: store.update, remove: store.remove,
    get: (table: string, id: string | undefined) => store.tables[table]?.find((row) => row.id === id) ?? notFound(),
    rows,
    matching,
    shown: (table: string, id: string | undefined) => rows(table).find((row) => row.id === id) ?? notFound(),
    get user() {
      return user
    },
    clock,
    now: () => new Date(clock.now()).toISOString(),
    id: () => uuidv7(),
    random: () => random(),
    after: (milliseconds: number, run: () => void) => {
      const done = store.plan(() => cancel())
      const cancel = clock.after(milliseconds, () => {
        done()
        run()
      })
    },
    get latency() {
      return latency()
    },
  } as unknown as Context<Tables, Shown>

  function latency(): number {
    return showing === 'slow' ? Math.max(base, 2500) : base
  }

  /** A table's rows as the reads show them: computed from the tables as they are now, never stored. */
  function rows(table: string): Row[] {
    const show = definitions[table]?.show?.(context as never) as ((row: Row) => Row) | undefined
    const own = definitions[table]?.own?.(context as never) as ((row: Row) => boolean) | undefined
    const all = store.tables[table] ?? notFound()
    const stored = own === undefined ? all : all.filter(own)
    return show === undefined ? stored : stored.map(show)
  }

  // Reads: a table's name with a kind after a dot (livewire D46), or a read the world declares.

  function read(target: string, parameters: Record<string, string>): unknown {
    if (showing === 'error') throw new Refusal('internal')
    const own = world.handlers.reads[target]
    if (own !== undefined) return own(context as never, parameters as never)
    const [name = '', kind = ''] = target.split('.')
    const table = definitions[name]
    if (table === undefined || world.live[target] === undefined) throw new Refusal('not_found')
    if (kind === 'item') return rows(name).find((row) => row.id === parameters['id']) ?? notFound()
    if (kind === 'distinct') return distinct(name, parameters)
    if (kind === 'facets') return facets(name, table.facets ?? [], parameters)
    if (kind === 'presence') return presence(name, parameters['key'])
    const page = listPage(rows(name), parameters, filterOf(name, parameters), { fields: fieldsFor(name), defaultSort: table.sort, cursor: table.cursor ?? false, maximum: table.maximum ?? 100 }, clock.now())
    return table.item === undefined ? page : { ...page, items: page.items.map((row) => table.item?.(row as never)) }
  }

  /** The filter document a read names inline or by filterId; an unknown or evicted filterId is 404 (D54). */
  function filterOf(table: string, parameters: Record<string, string>): unknown {
    const { filterId, filter: inline } = parameters
    if (filterId !== undefined && filterId !== '') {
      if (inline !== undefined) throw new Refusal('invalid_request', { filter: 'filter and filterId exclude each other' })
      const stored = filters.get(filterId)
      if (stored === undefined || stored.resource !== table) throw new Refusal('not_found')
      stored.lastUsedAt = context.now()
      return stored.filter
    }
    if (inline === undefined || inline === '') return undefined
    try {
      return JSON.parse(inline)
    } catch {
      throw new Refusal('invalid_filter', { '': 'is not valid JSON' })
    }
  }

  /** A read hands on the filter as the text it got; one that a handler has written itself is there already. */
  function matching(table: string, parameters: Omit<Record<string, string>, 'filter'> & { filter?: unknown }): Row[] {
    const { filter } = parameters
    const document = typeof filter === 'object' && filter !== null ? filter : filterOf(table, parameters as Record<string, string>)
    return rows(table).filter(parseFilter(fieldsFor(table), document, clock.now()))
  }

  /** What a handler answers. One that is async has changed nothing yet when its step is over, and nothing after it could be taken back. */
  function atOnce<Result>(name: string, result: Result): Result {
    if (typeof (result as { then?: unknown } | null | undefined)?.then === 'function') throw new TypeError(`fake engine: "${name}" answers a promise; a handler does its work at once, and what comes later with context.after()`)
    return result
  }

  /** The distinct read (livewire D15): one filterable scalar field under the filter, most frequent value first. */
  function distinct(table: string, parameters: Record<string, string>): DistinctValue[] {
    const name = parameters['field']
    if (name === undefined || name === '') throw new Refusal('invalid_request', { field: 'required' })
    const meta = fieldsFor(table).find((candidate) => candidate.name === name)
    if (meta === undefined || !meta.filter || meta.type === 'stringArray') throw new Refusal('invalid_request', { field: 'must be a filterable scalar field' })
    return distinctValues(matching(table, parameters), name).slice(0, 1000)
  }

  /**
   * The facets of a table (D31): every value of each facet field in a fixed order, zero counts
   * included, each counted under the filter without that field's own clauses, so a count shows
   * what ticking the value would yield.
   */
  function facets(table: string, names: readonly string[], parameters: Record<string, string>): Record<string, DistinctValue[]> {
    const document = filterOf(table, parameters)
    const meta = fieldsFor(table)
    parseFilter(meta, document, clock.now()) // a bad document is refused as a whole, not per facet
    const all = rows(table) as (Row & Record<string, unknown>)[]
    const valuesOf = (row: Row & Record<string, unknown>, name: string): unknown[] => {
      const value = row[name]
      return Array.isArray(value) ? value : value === null || value === undefined ? [] : [value]
    }
    return Object.fromEntries(names.map((name) => {
      const counted = all.filter(parseFilter(meta, withoutField(document, name), clock.now())).flatMap((row) => valuesOf(row, name))
      const values = meta.find((field) => field.name === name)?.enum
        ?? [...new Set(all.flatMap((row) => valuesOf(row, name)))].sort((left, right) => String(left).localeCompare(String(right), 'en'))
      return [name, values.map((value) => ({ value, count: counted.filter((other) => other === value).length }))]
    }))
  }

  /** The record a presence read, join or leave names (D37). */
  function recordOf(table: string | undefined, id: string | undefined): string {
    if (table === undefined || definitions[table]?.presence === undefined) throw new Refusal('not_found')
    if (id === undefined || id === '') throw new Refusal('invalid_request', { key: 'required, once' })
    if (!store.tables[table]?.some((row) => row.id === id)) throw new Refusal('not_found')
    return `${table}:${id}`
  }

  /** Who is on a record: the colleagues the world names, then the sockets that joined it. */
  function presence(table: string, id: string | undefined): ListResponse<PresenceItem> {
    const joined = presences.get(recordOf(table, id))?.values() ?? []
    const colleagues = definitions[table]?.presence?.(context as never, id ?? '') ?? []
    const items: PresenceItem[] = [...colleagues.map(({ id: colleague, display: name }) => ({ id: `colleague-${colleague}`, display: name, state: null })), ...joined]
    return { limit: items.length, offset: 0, total: items.length, items }
  }

  function display(): string {
    const person = world.user && store.tables[world.user.table]?.find((row) => row.id === user)
    return (person as { name?: string } | undefined)?.name ?? user
  }

  // Calls: one step each, so a refused one leaves nothing behind and an answered one can be undone.

  function call(name: string, parameters: Record<string, string>, body: unknown, key: string | undefined): Answer {
    if (showing === 'refuse') throw new Refusal('internal')
    const recorded = key === undefined ? undefined : idempotency.get(key)
    if (recorded !== undefined) return recorded
    const { result: payload, token } = store.step(() => atOnce(name, run(name, parameters, body)))
    const answer: Answer = token !== undefined
      ? { status: 200, payload: { ...(payload as object | undefined), undo: token } }
      : payload === undefined ? { status: 204 } : { status: 200, payload }
    if (key !== undefined) idempotency.set(key, answer)
    return answer
  }

  function run(name: string, parameters: Record<string, string>, body: unknown): unknown {
    if (name === 'undo') {
      const token = (body as { undo?: unknown } | undefined)?.undo
      if (typeof token !== 'string') throw new Refusal('invalid_request', { undo: 'required' })
      if (!store.revert(token)) throw new Refusal('conflict')
      return undefined
    }
    const definition = Object.hasOwn(world.handlers.calls, name) ? world.handlers.calls[name] : undefined
    if (definition === undefined) throw new Refusal('not_found')
    return definition.run(context, parameters, (definition.body === undefined ? body : checked(body, definition.body)) as never)
  }

  /**
   * An upload (D17), REST only. The body "arrives" for a while (the client's onProgress counts it,
   * livewire D79), then the handler stores the file, which is pushed before the answer reaches the
   * client, as on a real server.
   */
  function receive(name: string, parameters: Record<string, string>, body: unknown, contentType: string | null, key: string | undefined): Promise<Answer> {
    if (key === undefined) return take(name, parameters, body, contentType)
    const recorded = idempotency.get(key)
    // Refused also here, as every change is while that is on show.
    if (recorded !== undefined && showing !== 'refuse') return Promise.resolve(recorded)
    const same = arriving.get(key)
    if (same !== undefined) return same
    const mine = age
    const going = take(name, parameters, body, contentType).then((answer) => {
      if (mine === age) idempotency.set(key, answer)
      return answer
    }).finally(() => { if (arriving.get(key) === going) arriving.delete(key) })
    arriving.set(key, going)
    return going
  }

  async function take(name: string, parameters: Record<string, string>, body: unknown, contentType: string | null): Promise<Answer> {
    const definition = world.handlers.uploads[name]
    if (definition === undefined) throw new Refusal('not_found')
    if (showing === 'refuse') throw new Refusal('internal')
    const part = body instanceof FormData ? body.get('file') : body
    if (!(part instanceof Blob)) throw new Refusal('invalid_request', body instanceof FormData ? { file: 'required' } : { body: 'must be a file' })
    const type = body instanceof FormData ? part.type : (contentType ?? part.type)
    const maximum = definition.maximum ?? maximumUpload
    if (!definition.contentTypes.includes(type)) throw new Refusal('invalid_request', { file: `must be one of ${definition.contentTypes.join(', ')}` })
    if (part.size > maximum) throw new Refusal('invalid_request', { file: `at most ${maximum} bytes` })
    const file = { name: parameters['name'] ?? (part instanceof File ? part.name : 'file'), size: part.size, type, url: URL.createObjectURL(part) }
    const mine = age
    await wait(latency() * 6)
    try {
      if (mine !== age) throw new Refusal('not_found') // the world it was sent to is gone
      const { result, token } = store.step(() => atOnce(name, definition.run(context, parameters, file)))
      await wait(latency())
      if (mine !== age) throw new Refusal('not_found') // and so is the row
      return { status: 201, payload: { ...(result as object), ...(token === undefined ? {} : { undo: token }) } }
    } catch (refusal) {
      URL.revokeObjectURL(file.url)
      throw refusal
    }
  }

  function exported(table: string, parameters: Record<string, string>): { columns: string[]; rows: Row[] } {
    if (showing === 'error') throw new Refusal('internal')
    const fields = fieldsFor(table)
    return { columns: fields.filter((field) => field.filter || field.sort).map((field) => field.name), rows: select(rows(table), fields, filterOf(table, parameters), parameters['sort'], definitions[table]?.sort ?? [], clock.now()) }
  }

  // Stored filters (livewire D13): an unnamed one is deduplicated by its canonical document.

  function saveFilter(body: unknown): FilterItem {
    if (typeof body !== 'object' || body === null) throw new Refusal('invalid_request', { body: 'must be an object' })
    const { resource, filter, name: given, context: about } = body as Record<string, unknown>
    if (typeof resource !== 'string' || definitions[resource] === undefined) throw new Refusal('invalid_request', { resource: 'is not a filterable target' })
    if (filter === undefined) throw new Refusal('invalid_request', { filter: 'required' })
    parseFilter(fieldsFor(resource), filter, clock.now())
    const name = typeof given === 'string' && given !== '' ? given : undefined
    const now = context.now()
    if (name === undefined) {
      const known = [...filters.values()].find((stored) => stored.name === undefined && stored.resource === resource && canonical(stored.filter) === canonical(filter))
      if (known !== undefined) return Object.assign(known, { lastUsedAt: now })
    }
    const stored: FilterItem = { id: uuidv7(), resource, filter, createdAt: now, lastUsedAt: now }
    if (name !== undefined) stored.name = name
    if (typeof about === 'string' && about !== '') stored.context = about
    filters.set(stored.id, stored)
    return stored
  }

  const server: Server = {
    get latency() {
      return latency()
    },
    get showing() {
      return showing
    },
    get age() {
      return age
    },
    read, call, receive, exported, filterOf, filters, saveFilter, recordOf, display, presences, world: world as World,
    filterable(target) {
      const [name = '', kind = ''] = target.split('.')
      return definitions[name] !== undefined && ['', 'distinct', 'facets'].includes(kind) ? name : undefined
    },
  }
  const sockets = createSockets(server)

  function reset(): void {
    age += 1
    clock.reset()
    random = createRandom((options.seed ?? 1) + 1)
    idempotency.clear()
    arriving.clear()
    store.replace(seeded())
    world.start?.(context)
  }

  world.start?.(context)

  return {
    fetch: createFetch(server),
    WebSocket: sockets.WebSocket,
    context, reset,
    store: {
      tables: store.tables as unknown as Tables,
      insert: store.insert, update: store.update, remove: store.remove,
      tick: () => world.tick?.(context),
      forgetFilters: () => {
        for (const [id, stored] of filters) if (stored.name === undefined) filters.delete(id)
      },
      dropSockets: () => sockets.drop(),
    } as unknown as EngineStore<Tables>,
    step: (work) => store.step(work).token,
    signIn(id) {
      context.get(world.user?.table as never, id)
      user = id
    },
    get showing() {
      return showing
    },
    show(state) {
      const emptied = showing === 'empty' || state === 'empty'
      showing = state
      if (emptied) reset()
      if (state === 'offline') sockets.drop()
    },
  }
}

/** A seeded PRNG (mulberry32): the same seed gives the same numbers in [0, 1). */
export function createRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = Math.imul(state ^ (state >>> 15), state | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}
