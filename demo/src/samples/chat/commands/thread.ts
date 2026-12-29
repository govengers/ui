// What is kept about a thread: its name, who follows it, what it led to. Everybody changes only what they mean, so
// that taking back a new name does not take back what was decided since.
import { threadOf } from '../derive/places'
import { state, type Writer } from '../state'
import type { Id, Thread } from '../types'

export function changeThread(rows: Writer, id: Id, next: (thread: Thread) => Partial<Omit<Thread, 'id'>>): void {
  const thread = threadOf(state, id)
  if (state.threads[id] === undefined) rows.put('threads', { ...thread, ...next(thread) })
  else rows.patch('threads', id, next(thread))
}
