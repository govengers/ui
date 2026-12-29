// The next word about a record as far as somebody has written it: it waits with the record until it is sent or given up.
import { computed, reactive, type WritableComputedRef } from 'vue'
import type { Note, Person } from '../rules/types'
import { atReset } from '../state/books'

interface Begun { to: Person; text: string }
const begun = reactive(new Map<string, Begun>())
atReset(() => { begun.clear() })

export function begunOn({ table, id }: Note['on']): WritableComputedRef<Begun | undefined> {
  const key = `${table}:${id}`
  return computed({ get: () => begun.get(key), set: (word) => { if (word) begun.set(key, word); else begun.delete(key) } })
}
