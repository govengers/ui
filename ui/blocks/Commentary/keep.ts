// Where a commentary lies until it is handed over: in the browser, second by second, so that a page
// that is loaded anew, or a tab that is closed, loses the last second and not the last ten minutes. A
// browser that keeps nothing (a private window) has it in memory, for as long as the page stands.
import type { Head } from './types'

/** A piece of a file: the pieces of one are put together in the order they came. */
export interface Row { file: string; data: Blob | string }

export interface Keep {
  /** Writes it down, or writes that it is still going on. */
  head(head: Head): Promise<void>
  add(id: string, row: Row): Promise<void>
  /** Everything of one, in the order it came. */
  rows(id: string): Promise<Row[]>
  heads(): Promise<Head[]>
  drop(id: string): Promise<void>
  /** Something of it is only in memory: a new page loses that. */
  fleeting(): boolean
}

const name = 'ui-commentary'

function open(): Promise<IDBDatabase> {
  return new Promise((done, fail) => {
    const asked = indexedDB.open(name, 1)
    asked.onupgradeneeded = () => {
      asked.result.createObjectStore('heads', { keyPath: 'id' })
      asked.result.createObjectStore('rows', { autoIncrement: true }).createIndex('id', 'id')
    }
    asked.onsuccess = () => done(asked.result)
    asked.onerror = () => fail(asked.error)
    asked.onblocked = () => fail(new Error('blocked'))
  })
}

const settled = (transaction: IDBTransaction): Promise<void> => new Promise((done, fail) => {
  transaction.oncomplete = () => done()
  transaction.onerror = transaction.onabort = () => fail(transaction.error)
})
const answer = <Value>(request: IDBRequest<Value>): Promise<Value> => new Promise((done, fail) => {
  request.onsuccess = () => done(request.result)
  request.onerror = () => fail(request.error)
})

export async function openKeep(): Promise<Keep> {
  let base: IDBDatabase
  try { base = await open() } catch { return memoryKeep() }
  // What does not fit any more, for the disk is full, goes on in memory. From then on all of it, so that the order holds.
  const beside = memoryKeep()
  const full = new Set<string>()
  const either = async (id: string, write: () => Promise<void>, instead: () => Promise<void>): Promise<void> => {
    if (!full.has(id)) {
      try { return await write() } catch { full.add(id) }
    }
    await instead()
  }
  return {
    head: (head) => either(head.id, async () => {
      const go = base.transaction('heads', 'readwrite')
      go.objectStore('heads').put(head)
      await settled(go)
    }, () => beside.head(head)),
    add: (id, row) => either(id, async () => {
      const go = base.transaction('rows', 'readwrite')
      go.objectStore('rows').add({ id, ...row })
      await settled(go)
    }, () => beside.add(id, row)),
    rows: async (id) => [...await answer(base.transaction('rows').objectStore('rows').index('id').getAll(id) as IDBRequest<Row[]>), ...await beside.rows(id)],
    heads: async () => {
      const [there, here] = [await answer(base.transaction('heads').objectStore('heads').getAll() as IDBRequest<Head[]>), await beside.heads()]
      return [...there.filter(({ id }) => !here.some((each) => each.id === id)), ...here]
    },
    drop: async (id) => {
      full.delete(id)
      await beside.drop(id)
      const go = base.transaction(['heads', 'rows'], 'readwrite')
      go.objectStore('heads').delete(id)
      const rows = go.objectStore('rows')
      for (const key of await answer(rows.index('id').getAllKeys(id))) rows.delete(key)
      await settled(go)
    },
    fleeting: () => full.size > 0,
  }
}

export function memoryKeep(): Keep {
  const heads = new Map<string, Head>()
  const rows: (Row & { id: string })[] = []
  return {
    head: async (head) => { heads.set(head.id, { ...head }) },
    add: async (id, row) => { rows.push({ id, ...row }) },
    rows: async (id) => rows.filter((row) => row.id === id),
    heads: async () => [...heads.values()],
    fleeting: () => true,
    drop: async (id) => {
      heads.delete(id)
      for (let at = rows.length - 1; at >= 0; at--) if (rows[at]!.id === id) rows.splice(at, 1)
    },
  }
}
