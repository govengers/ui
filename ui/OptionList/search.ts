// The rows of a list that a server answers: asked after a pause in the typing or at once, a newer
// question aborts the older one, and only the newest answer counts, whatever comes last.
import { onScopeDispose, ref, shallowRef, type Ref } from 'vue'
import type { OptionResult, OptionSearch } from './options'

/** Ms after the last key before the search asks. */
export const searchDelay = 150

export interface Search {
  answer: Ref<OptionResult>
  state: Ref<'ready' | 'loading' | 'failed'>
  failure: Ref<unknown>
  /** `pause`: somebody is typing. `then` runs when the answer is there or has failed, not when a newer question took its place. */
  ask: (search: OptionSearch, text: string, pause: boolean, then: () => void) => void
  /** Ends the pause: a key was pressed that needs the answer. */
  hurry: () => void
  /** Whatever still comes is not wanted. */
  drop: () => void
  /** And nothing of the last answer is left. */
  clear: () => void
}

export function useSearch(): Search {
  const answer = shallowRef<OptionResult>({ options: [] })
  const state = ref<'ready' | 'loading' | 'failed'>('ready')
  const failure = shallowRef<unknown>()
  let timer: ReturnType<typeof setTimeout> | undefined
  let controller: AbortController | undefined
  let run = async (): Promise<void> => undefined

  function drop(): void {
    clearTimeout(timer)
    timer = undefined
    controller?.abort()
    controller = undefined
  }
  function clear(): void {
    drop()
    answer.value = { options: [] }
    state.value = 'ready'
    failure.value = undefined
  }
  function ask(search: OptionSearch, text: string, pause: boolean, then: () => void): void {
    drop()
    state.value = 'loading'
    const own = new AbortController()
    controller = own
    run = async () => {
      timer = undefined
      let found: OptionResult | undefined
      try {
        found = await search(text, own.signal)
      } catch (reason) {
        if (controller === own) failure.value = reason
      }
      if (controller !== own) return
      answer.value = found ?? { options: [] }
      state.value = found ? 'ready' : 'failed'
      then()
    }
    if (pause) timer = setTimeout(() => void run(), searchDelay)
    else void run()
  }

  onScopeDispose(drop)
  return { answer, state, failure, ask, drop, clear, hurry: () => {
    if (timer === undefined) return
    clearTimeout(timer)
    void run()
  } }
}
