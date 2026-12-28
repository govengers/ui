// outbox: what was written without a connection, or while the server was busy. It goes by itself as soon as
// that is over, for as long as the tab is open, also when nobody is any more where it was written; and what
// cannot go is not dropped in silence.
import { computed, effectScope, shallowReactive, watch } from 'vue'
import { isTemporary } from '../../submit'

export interface Outbox<Letter> {
  add: (letter: Letter) => void
}

const offline = (): boolean => navigator.onLine === false

/** How long it waits after a server that was busy or broken, in ms. After the last time somebody is asked. */
const pauses = [5_000, 15_000, 60_000]

export function useOutbox<Letter>(options: {
  /** One try. It has to be the same call each time, with one Idempotency-Key, or an answer that was lost makes two of one. */
  send: (letter: Letter) => Promise<unknown>
  sent: (letter: Letter, answer: unknown) => void
  /** It waits no longer: the server does not take it, or has failed too often. `again` lays it back in. */
  failed: (letter: Letter, error: unknown, again: () => void) => void
  pauses?: readonly number[]
}): Outbox<Letter> {
  const waiting = shallowReactive<Letter[]>([])
  const waits = options.pauses ?? pauses
  let going = false
  let tries = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  /** One after the other, the oldest first. One stays in the list until the server has it, so the tab is held as long. */
  async function go(): Promise<void> {
    clearTimeout(timer)
    if (going) return
    going = true
    while (waiting.length > 0 && !offline()) {
      const letter = waiting[0]!
      try {
        const answer = await options.send(letter)
        waiting.shift()
        tries = 0
        options.sent(letter, answer)
      } catch (error) {
        // Gone again on the way: `online` calls.
        if (offline()) break
        if (isTemporary(error) && tries < waits.length) {
          timer = setTimeout(() => void go(), waits[tries])
          tries += 1
          break
        }
        waiting.shift()
        tries = 0
        options.failed(letter, error, () => add(letter))
      }
    }
    going = false
  }
  function add(letter: Letter): void {
    waiting.push(letter)
    void go()
  }

  const onOnline = (): void => void go()
  /** The tab is about to go, and with it what waits: the browser asks. */
  const onLeave = (event: BeforeUnloadEvent): void => event.preventDefault()
  const some = computed(() => waiting.length > 0)
  // In a scope of its own, for it outlives the component; nothing but `waiting` holds it.
  effectScope(true).run(() => watch(some, (now) => {
    window[now ? 'addEventListener' : 'removeEventListener']('online', onOnline)
    window[now ? 'addEventListener' : 'removeEventListener']('beforeunload', onLeave as EventListener)
  }, { flush: 'sync' }))
  return { add }
}
