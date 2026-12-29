// What the engine does for any world, on a second one (tiny.ts): undo and redo, a refused call that
// leaves nothing behind, what follows later, the states a visitor may ask to see, and the reset.

import { describe, expect, test } from 'bun:test'
import { ApiError, NetworkError, createLivePair } from '../api/runtime'
import { createClock } from './clock'
import { createFakeEngine } from './engine'
import { calls, library, live, uploads } from './tiny'
import { worldOf } from './world'

function open(latency = 0) {
  const clock = createClock(() => Date.parse('2027-01-14T09:40'))
  clock.pause()
  clock.reset() // it ran until it rested: now and then a millisecond
  const engine = createFakeEngine(library, { latency, clock })
  const { client, connection, end } = createLivePair({
    identity: () => 'test', client: { baseURL: 'http://fake/api/v1', fetch: engine.fetch }, connection: { url: 'ws://fake', WebSocket: engine.WebSocket, reconnectDelay: 1 },
  })
  return { engine, clock, client, connection, end, rows: () => structuredClone(engine.store.tables) }
}
const failure = (promise: Promise<unknown>): Promise<unknown> => promise.then(() => undefined, (error: unknown) => error)
const minute = 60_000

describe('a world of its own', () => {
  test('its tables answer lists, items, facets and counts; its reads compute with parameters', async () => {
    const { client, end } = open()
    const south = await client.read(live.books, { filter: { where: { field: 'shelf', op: 'eq', value: 'South' }, search: 'the' }, sort: ['-pages'] })
    expect(south.items.map((book) => book.title)).toEqual(['Birds of the Estuary'])
    expect((await client.read(live['books.item'], { id: 'book-2' })).reader).toBe('Hedda Ekman') // joined when it is read
    expect((await client.read(live['books.facets'], { filter: { where: { field: 'state', op: 'eq', value: 'lent' } } }))['state']).toEqual([{ value: 'here', count: 7 }, { value: 'lent', count: 1 }, { value: 'repair', count: 0 }])
    expect((await client.read(live['books.distinct'], { field: 'shelf' })).map(({ value, count }) => [value, count])).toEqual([['North', 4], ['South', 4]])
    expect(await client.read(live.pagesOn, { shelf: 'North' })).toEqual({ pages: 120 + 180 + 240 + 300 })
    expect(await client.read(live.pagesOn, {})).toEqual({ pages: 1800 })
    end()
  })

  test('a body is checked field by field by its rules', async () => {
    const { client, end } = open()
    const error = await failure(client.call(calls.updateBook, { id: 'book-1' }, { title: ' ', shelf: 'East' as 'North', author: 'x' } as object))
    expect((error as ApiError).fields).toEqual({ title: 'must not be empty', shelf: 'must be one of North, South', author: 'unknown field' })
    end()
  })
})

describe('undo', () => {
  test('one token takes back everything the call changed, and the undo answers its redo', async () => {
    const { client, rows, end } = open()
    const before = rows()
    const lent = await client.call(calls.lend, { id: 'book-1' }, { reader: 'Nils Öberg' })
    const after = rows()
    expect(lent.reader).toBe('Nils Öberg')
    expect(after.loans).toHaveLength(2)
    const { undo: redo } = await client.call(calls.undo, {}, { undo: lent.undo })
    expect(rows()).toEqual(before)
    await client.call(calls.undo, {}, { undo: redo })
    expect(rows()).toEqual(after)
    expect((await failure(client.call(calls.undo, {}, { undo: redo })) as ApiError).code).toBe('conflict') // once
    end()
  })

  test('a removed row comes back to its place; a call that changed nothing has no token', async () => {
    const { client, engine, rows, end } = open()
    engine.store.insert('scans', { id: 'scan-2', name: 'b.png', size: 1, status: 'ready', url: null })
    const before = rows()
    const { undo } = await client.call(calls.deleteScan, { id: 'scan-1' }, undefined)
    expect(rows().scans.map((scan) => scan.id)).toEqual(['scan-2'])
    await client.call(calls.undo, {}, { undo })
    expect(rows()).toEqual(before)
    expect(await client.call(calls.deleteScan, { id: 'nobody' }, undefined)).toBeUndefined()
    end()
  })

  test('what somebody changed since keeps their value, and what had not happened yet never does', async () => {
    const { client, engine, clock, rows, end } = open()
    const { undo } = await client.call(calls.updateBook, { id: 'book-3' }, { title: 'Moss', pages: 99 })
    engine.store.update('books', 'book-3', { pages: 250 })
    await client.call(calls.undo, {}, { undo })
    expect(rows().books[2]).toMatchObject({ title: 'A Field Guide to Moss', pages: 250 })

    const lent = await client.call(calls.lend, { id: 'book-1' }, { reader: 'Nils Öberg', remind: true })
    await client.call(calls.undo, {}, { undo: lent.undo })
    clock.set(clock.now() + 5 * minute)
    expect(rows().reminders).toHaveLength(2)
    const again = await client.call(calls.lend, { id: 'book-1' }, { reader: 'Nils Öberg', remind: true })
    clock.set(clock.now() + 5 * minute)
    expect(rows().reminders.at(-1)?.title).toBe('Nils Öberg has The Tide Tables')
    await client.call(calls.undo, {}, { undo: again.undo }) // the reminder has arrived: only the lending goes back
    expect(rows()).toMatchObject({ loans: [{ id: 'loan-1' }], reminders: { length: 3 } })
    end()
  })

  test('a refused call leaves nothing behind, whatever it had done before', async () => {
    const { client, rows, end } = open()
    const before = rows()
    expect((await failure(client.call(calls.lend, { id: 'book-2' }, { reader: 'Nils Öberg' })) as ApiError).code).toBe('conflict')
    expect(rows()).toEqual(before)
    end()
  })
})

describe('the states a visitor may ask to see', () => {
  test('empty keeps the people and loses the rest, normal brings it back', async () => {
    const { client, engine, rows, end } = open()
    const before = rows()
    engine.show('empty')
    expect((await client.read(live.books, {})).total).toBe(0)
    expect(engine.store.tables.staff).toHaveLength(2)
    engine.show('normal')
    expect(rows()).toEqual(before)
    end()
  })

  test('error refuses every read, refuse every change, loading answers none, offline drops the line', async () => {
    const { client, connection, engine, end } = open()
    engine.show('error')
    expect((await failure(client.read(live.unread, {})) as ApiError).code).toBe('internal')
    engine.show('refuse')
    expect((await client.read(live.unread, {})).unread).toBe(1)
    expect(await failure(client.call(calls.markAllRead, {}, undefined))).toBeInstanceOf(ApiError)
    expect((await client.read(live.unread, {})).unread).toBe(1)
    engine.show('loading')
    const answered = await Promise.race([client.read(live.unread, {}).then(() => 'answered'), new Promise((resolve) => setTimeout(resolve, 20, 'silent'))])
    expect(answered).toBe('silent')
    engine.show('normal')
    await connection.query(live.unread, {})
    engine.show('offline')
    expect(await failure(client.read(live.unread, {}))).toBeInstanceOf(NetworkError)
    expect(engine.showing).toBe('offline')
    engine.show('normal')
    expect(await connection.query(live.unread, {})).toEqual({ unread: 1 }) // reconnected by itself
    end()
  })

  test('reset puts rows, clock and plans back and pushes it to whoever watches', async () => {
    const { engine, clock, connection, client, rows, end } = open()
    const before = rows()
    const counts: number[] = []
    connection.subscribe(live.unread, {}, { next: ({ data }) => counts.push(data.unread), error: () => undefined })
    await connection.query(live.unread, {})
    await client.call(calls.lend, { id: 'book-1' }, { reader: 'Nils Öberg', remind: true })
    engine.store.tick()
    clock.set(clock.now() + minute * 2)
    await connection.query(live.unread, {})
    engine.reset()
    clock.set(clock.now() + minute * 2)
    await connection.query(live.unread, {})
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect(rows()).toEqual(before)
    expect(counts.at(0)).toBe(1)
    expect(Math.max(...counts)).toBeGreaterThan(1)
    expect(counts.at(-1)).toBe(1)
    end()
  })
})

test('an upload obeys its own types and size', async () => {
  const { client, rows, end } = open()
  const stored = await client.upload(uploads.scan, { name: 'cover.png' }, new Blob(['x'], { type: 'image/png' }))
  expect(rows().scans.at(-1)).toMatchObject({ id: stored.id, name: 'cover.png', size: 1 })
  const tooBig = await failure(client.upload(uploads.scan, {}, new Blob(['x'.repeat(1001)], { type: 'image/png' })))
  expect((tooBig as ApiError).fields).toEqual({ file: 'at most 1000 bytes' })
  end()
})

test('an upload sent twice under one key is one file; one that was on its way when the world began anew is none', async () => {
  const { engine, client, rows, end } = open(5)
  const file = new Blob(['x'], { type: 'image/png' })
  const [first, again] = [await client.upload(uploads.scan, {}, file, { idempotencyKey: 'k1' }), await client.upload(uploads.scan, {}, file, { idempotencyKey: 'k1' })]
  expect([again.id, rows().scans.length]).toEqual([first.id, 2])
  // Also when the first one is still under way.
  const both = await Promise.all([1, 2].map(() => client.upload(uploads.scan, {}, file, { idempotencyKey: 'k2' })))
  expect([both[0]!.id === both[1]!.id, rows().scans.length]).toEqual([true, 3])
  const late = failure(client.upload(uploads.scan, {}, file))
  // Arrived after 5 ms, stored after 30 more.
  await new Promise((resolve) => setTimeout(resolve, 15))
  engine.reset()
  expect((await late as ApiError).code).toBe('not_found')
  expect(rows().scans).toHaveLength(1)
  // Its row was there already, and only the answer was still on its way.
  const stored = failure(client.upload(uploads.scan, {}, file))
  while (rows().scans.length < 2) await new Promise((resolve) => setTimeout(resolve))
  engine.reset()
  expect((await stored as ApiError).code).toBe('not_found')
  end()
})

test('what was sent before the world began anew does nothing in the new one, by socket or by request', async () => {
  const { engine, client, connection, rows, end } = open(30)
  await connection.query(live.unread, {})
  const before = rows()
  const sent = [connection.call(calls.lend, { id: 'book-1' }, { reader: 'Nils Öberg' }), client.call(calls.lend, { id: 'book-1' }, { reader: 'Nils Öberg' })].map(failure)
  // Both are out, none has arrived.
  await new Promise((resolve) => setTimeout(resolve, 1))
  engine.reset()
  expect(await Promise.all(sent)).toEqual([expect.any(Error), expect.any(Error)])
  expect(rows()).toEqual(before)
  end()
})

test('a new row that has the id of a removed one is not taken away with that', async () => {
  const { engine, client, rows, end } = open()
  const scan = (name: string) => ({ id: 'scan-9', name, size: 1, status: 'ready' as const, url: null })
  const token = engine.step(() => engine.store.insert('scans', scan('first')))!
  engine.step(() => engine.store.remove('scans', 'scan-9'))
  engine.step(() => engine.store.insert('scans', scan('second')))
  engine.step(() => engine.store.update('scans', 'scan-9', { size: 2 }))
  await client.call(calls.undo, {}, { undo: token })
  expect(rows().scans.filter(({ id }) => id === 'scan-9')).toMatchObject([{ name: 'second', size: 2 }])
  end()
})

test('nor does the undo of a change write into another row that has taken the id, also of one that was there from the start', async () => {
  const { engine, client, rows, end } = open()
  const token = engine.step(() => engine.store.update('scans', 'scan-1', { size: 2 }))!
  engine.step(() => engine.store.remove('scans', 'scan-1'))
  engine.step(() => engine.store.insert('scans', { id: 'scan-1', name: 'another', size: 2, status: 'ready', url: null }))
  await client.call(calls.undo, {}, { undo: token })
  expect(rows().scans).toMatchObject([{ name: 'another', size: 2 }])
  // One that was only away for a moment is still the one that was changed.
  const second = engine.step(() => engine.store.update('scans', 'scan-1', { size: 3 }))!
  const gone = engine.step(() => engine.store.remove('scans', 'scan-1'))!
  await client.call(calls.undo, {}, { undo: gone })
  await client.call(calls.undo, {}, { undo: second })
  expect(rows().scans).toMatchObject([{ name: 'another', size: 2 }])
  end()
})

test('a handler that is async is refused and leaves nothing behind; one with a filter of its own reads by it', async () => {
  const { call, upload, define } = worldOf<{ scans: { id: string; name: string }[] }>()
  let found = 0
  const world = define({
    name: 'async',
    seed: () => ({ scans: [{ id: 'scan-1', name: 'moss' }, { id: 'scan-2', name: 'rope' }] }),
    tables: { scans: { fields: { name: { type: 'string', search: true } }, sort: ['name'] } },
    calls: {
      // @ts-expect-error It does not compile either.
      rename: call({ async run(context) { context.update('scans', 'scan-1', { name: 'x' }); return { id: 'scan-1' } } }),
      count: call({ run(context) { found = context.matching('scans', { filter: { search: 'moss' } }).length } }),
    },
    // @ts-expect-error Nor does this one.
    uploads: { scan: upload({ contentTypes: ['image/png'], run: async () => ({ id: 'scan-3' }) }) },
  })
  const engine = createFakeEngine(world, { latency: 0 })
  const { client, end } = createLivePair({ identity: () => 'test', client: { baseURL: 'http://fake/api/v1', fetch: engine.fetch }, connection: { url: 'ws://fake', WebSocket: engine.WebSocket, reconnectDelay: 1 } })
  expect(await failure(client.call(world.calls['rename'] as never, {}, undefined))).toBeInstanceOf(Error)
  expect(engine.store.tables.scans[0]!.name).toBe('moss')
  await client.call(world.calls.count, {}, undefined)
  expect(found).toBe(1)
  end()
})

test('a second row of one id is refused, and the refusal takes nothing of the first', () => {
  const { engine, rows, end } = open()
  const before = rows()
  expect(() => engine.step(() => engine.store.insert('scans', { id: 'scan-1', name: 'x', size: 1, status: 'ready', url: null }))).toThrow('conflicts')
  expect(rows()).toEqual(before)
  end()
})

test('a read that answers with a table itself is pushed when a row comes', async () => {
  const { client, connection, end } = open()
  const seen: number[] = []
  connection.subscribe(live.lent, {}, { next: ({ data }) => seen.push((data as unknown[]).length), error: () => undefined })
  await connection.query(live.unread, {})
  await client.call(calls.lend, { id: 'book-1' }, { reader: 'Nils Öberg' })
  await new Promise((resolve) => setTimeout(resolve, 5))
  expect(seen).toEqual([1, 2])
  end()
})

test('a request that is taken back ends in that moment, also where no answer ever comes', async () => {
  const { engine, end } = open()
  engine.show('loading')
  const controller = new AbortController()
  const asked = failure(engine.fetch(`http://fake/api/v1${live.unread.path}`, { signal: controller.signal }))
  await new Promise((resolve) => setTimeout(resolve, 5))
  controller.abort(new Error('changed my mind'))
  expect(await asked).toEqual(new Error('changed my mind'))
  end()
})

test('changes refused: a view is not saved and not deleted, a long filter still reads', async () => {
  const { engine, client, end } = open()
  const filter = { where: { field: 'shelf', op: 'eq', value: 'North' } }
  const kept = await client.saveFilter({ resource: 'books', filter, name: 'North' })
  engine.show('refuse')
  expect((await failure(client.saveFilter({ resource: 'books', filter, name: 'Again' })) as ApiError).code).toBe('internal')
  expect((await failure(client.deleteFilter(kept.id)) as ApiError).code).toBe('internal')
  expect((await client.saveFilter({ resource: 'books', filter })).id).toBeString()
  expect((await client.listFilters('books')).items.map(({ name }) => name)).toEqual(['North'])
  engine.show('error')
  expect((await failure(client.listFilters('books')) as ApiError).code).toBe('internal')
  end()
})

test('an export shows the state that is asked for, as every read does', async () => {
  const { engine, end } = open()
  const url = 'http://fake/api/v1/books/export'
  expect((await (await engine.fetch(url)).text()).split('\n').length).toBeGreaterThan(8)
  engine.show('error')
  expect((await engine.fetch(url)).status).toBe(500)
  engine.show('loading')
  const controller = new AbortController()
  const asked = engine.fetch(url, { signal: controller.signal }).then(() => 'answered', () => 'given up')
  await new Promise((resolve) => setTimeout(resolve, 5))
  controller.abort()
  expect(await asked).toBe('given up')
  end()
})
