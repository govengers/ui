// What stands in for a server: every answer takes a moment, and the bar over the sample can make it
// slow, cut the line or have it refuse. A refusal is a key of messages.ts (chat.refused.*), so that
// it is said in the visitor's language.
import { onScopeDispose, ref, type Ref } from 'vue'
import { useSample } from '../sample'

/** Something that was not done, and why. `reason` names a text below chat.refused. */
export class Refused extends Error {
  readonly reason: string
  readonly details: Record<string, string | number>
  constructor(reason: string, details: Record<string, string | number> = {}) {
    super(reason)
    this.reason = reason
    this.details = details
    this.name = 'Refused'
  }
}

/** How long an answer takes, in ms. Tests set it to 0. */
export const latency = { normal: 150, slow: 2500 }
const wait = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, useSample().show.value === 'slow' ? latency.slow : latency.normal))

export const isOffline = (): boolean => useSample().show.value === 'offline'
const refuses = (): boolean => useSample().show.value === 'refuse'

/** For what shows at once and is only refused when the server takes nothing at all. */
export function mayChange(): void {
  if (refuses()) throw new Refused('server')
}
/** For what waits for the answer: money, a new channel, an upload. `why` is what a refusal says. */
export async function answered(why: ConstructorParameters<typeof Refused> = ['server']): Promise<void> {
  if (isOffline()) throw new Refused('offline')
  await wait()
  if (refuses()) throw new Refused(...why)
}

/** The state of a view's data: it comes after a moment, never with ?show=loading, and is refused with ?show=error. */
export interface Loading {
  state: Readonly<Ref<'loading' | 'ready' | 'failed'>>
  retry(): void
}
export function useLoading(): Loading {
  const { show } = useSample()
  const state = ref<'loading' | 'ready' | 'failed'>('loading')
  let timer: ReturnType<typeof setTimeout> | undefined
  function load(): void {
    clearTimeout(timer)
    // The rows are there: nothing is shown as loading that is not on its way.
    if (show.value !== 'loading' && show.value !== 'error' && show.value !== 'slow') return void (state.value = 'ready')
    state.value = 'loading'
    if (show.value !== 'loading') timer = setTimeout(() => { state.value = show.value === 'error' ? 'failed' : 'ready' }, show.value === 'slow' ? latency.slow : latency.normal)
  }
  load()
  onScopeDispose(() => clearTimeout(timer))
  return { state, retry: load }
}
