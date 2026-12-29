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
  return {
    head: async (head) => {
      const go = base.transaction('heads', 'readwrite')
      go.objectStore('heads').put(head)
      await settled(go)
    },
    add: async (id, row) => {
      const go = base.transaction('rows', 'readwrite')
      go.objectStore('rows').add({ id, ...row })
      await settled(go)
    },
    rows: (id) => answer(base.transaction('rows').objectStore('rows').index('id').getAll(id) as IDBRequest<Row[]>),
    heads: () => answer(base.transaction('heads').objectStore('heads').getAll() as IDBRequest<Head[]>),
    drop: async (id) => {
      const go = base.transaction(['heads', 'rows'], 'readwrite')
      go.objectStore('heads').delete(id)
      const rows = go.objectStore('rows')
      for (const key of await answer(rows.index('id').getAllKeys(id))) rows.delete(key)
      await settled(go)
    },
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
    drop: async (id) => {
      heads.delete(id)
      for (let at = rows.length - 1; at >= 0; at--) if (rows[at]!.id === id) rows.splice(at, 1)
    },
  }
}
