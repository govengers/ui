// What has been read stays readable without a line. A view that is left ends its subscriptions, so without this one
// that is opened again while nobody answers would be bare, without a word: here it gets what was read last, and one that
// was never read hears after a moment that it cannot be, so it says so and offers to try again. With the line
// comes the answer of the server, over either.
import { NetworkError, wireParameters, type LiveConnection, type LiveListener, type LiveState } from '../api/runtime'

/** A line that is back at once is nobody's business. */
const patience = 2_000

export function keepLastReads(connection: LiveConnection): void {
  const last = new Map<string, LiveState<unknown>>()
  const subscribe = connection.subscribe.bind(connection)
  connection.subscribe = (target, parameters, listener) => {
    type Read = Parameters<typeof listener.next>[0]
    const key = JSON.stringify([target.target, Object.entries(wireParameters(parameters)).sort()])
    let there = false
    let gone = false
    let timer: ReturnType<typeof setTimeout> | undefined
    /** Nobody answers, and there is nothing to show yet. */
    function without(): void {
      clearTimeout(timer)
      if (gone || there || connection.status !== 'reconnecting') return
      const known = last.get(key) as Read | undefined
      if (known === undefined) timer = setTimeout(() => listener.error(new NetworkError('no line, and never read before')), patience)
      // Not before the caller has its subscription.
      else queueMicrotask(() => { if (!gone && !there) listener.next({ ...known, cause: 'snapshot' }) })
    }
    const own: LiveListener<Read['data']> = {
      next(state) {
        there = true
        clearTimeout(timer)
        // What a call only expects is not yet read.
        if (state.cause !== 'optimistic') last.set(key, { ...state, pending: [] })
        listener.next(state)
      },
      error: (refusal) => listener.error(refusal),
      end() {
        gone = true
        last.clear()
        listener.end?.()
      },
    }
    const subscription = subscribe(target, parameters, own)
    const stop = connection.onStatus(without)
    return {
      unsubscribe() {
        gone = true
        clearTimeout(timer)
        stop()
        subscription.unsubscribe()
      },
      retry() {
        subscription.retry()
        without()
      },
    }
  }
}
