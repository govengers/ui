// On a phone the open pane is a screen of its own, and Back, or a swipe from the edge, means the way to the
// one before it. A page that keeps what is open in its address has that from its router. For all others a
// step stands in the history while something is open, at the same address, and Back takes it away again.
import { onBeforeUnmount, onMounted, watch } from 'vue'

export interface BackOptions {
  /** One for each Panes on the page. */
  id: string
  /** How far in the person is: 0 is the first pane. */
  depth: () => number
  /** One pane at a time, on a screen that has no room for more. */
  phone: () => boolean
  /** Goes to that pane. `drawn`: the browser has moved the screen already. */
  go: (depth: number, drawn: boolean) => void
}

/** Longer than a router needs to change the address, in ms. */
const answers = 100

/** Answers with what is to be called for whatever a person does in it, before it is done. */
export function useBack({ id, depth, phone, go }: BackOptions): () => void {
  const key = `ui-panes-${id}`
  const state = (): Record<string, unknown> => (history.state as Record<string, unknown> | null) ?? {}
  /** Our steps up to where the history stands, each the pane it is for. They are kept in the history itself. */
  const steps = (): number[] => (state()[key] as number[] | undefined) ?? []
  /** `position` counts the steps of vue-router. */
  const place = (): string => `${location.href} ${String(state()['position'])}`
  let before = ''
  let known: number[] = []
  /** Where the person was before the first of our steps: not always at the first pane, the page may have opened further in. */
  let ground = 0
  let waits: ReturnType<typeof setTimeout> | undefined
  const note = (): void => { before = place() }

  watch(depth, (now, was) => {
    clearTimeout(waits)
    waits = setTimeout(() => {
      // Another address by now: the page has steps of its own for it.
      if (place() !== before || steps().length !== known.length) return
      const stay = known.filter((step) => step <= now)
      const over = known.length - stay.length
      known = stay
      if (over > 0) history.go(-over)
      else if (now > was && now > (known.at(-1) ?? 0) && phone()) {
        if (known.length === 0) ground = was
        known = [...known, now]
        history.pushState({ ...state(), [key]: known }, '')
      }
    }, answers)
  })
  function onPop(event: PopStateEvent): void {
    const had = known.length
    known = steps()
    note()
    const to = known.at(-1) ?? ground
    if (known.length !== had && phone() && depth() !== to) go(to, (event as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition === true)
  }
  onMounted(() => {
    note()
    // Loaded again, or come back to, it may begin at its first pane: then Back must not go through steps for nothing.
    const left = steps().filter((step) => step > depth()).length
    if (left > 0) history.go(-left)
    known = steps().slice(0, steps().length - left)
    window.addEventListener('popstate', onPop)
  })
  onBeforeUnmount(() => {
    clearTimeout(waits)
    window.removeEventListener('popstate', onPop)
  })
  return note
}
