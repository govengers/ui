// scroll: takes a box to a place in it, in the time and on the curve of the look. The browser's own smooth
// scrolling takes more than half a second, whatever the look, and cannot be told otherwise. A hand on the box
// ends the way where it is, the next way begins from there, and with reduced motion it stands there at once.
import { tempoOf } from './tempo'

/** In px, as `scrollTop` and `scrollLeft` count. What is left out stays as it is. */
export interface ScrollPlace { top?: number | undefined; left?: number | undefined }
export interface ScrollWay {
  /** False: at once, which also ends a way the box is on. */
  glides?: boolean | undefined
  /** The token of the time. */
  time?: string | undefined
  /** After every step, the last one is `there`: for what has to know where the box is before its scroll event says so. */
  step?: ((there: boolean) => void) | undefined
}

const ways = new WeakMap<Element, () => void>()
/** Whoever does one of these goes somewhere else. */
const hands = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const

/** The box is on such a way: its scroll events are nobody's. */
export const onTheWay = (box: Element | null | undefined): boolean => box != null && ways.has(box)

/** Ends the way of a box where it is. */
export function halt(box: Element | null | undefined): void {
  if (box) ways.get(box)?.()
}

/** `place` as a function is asked at every step: something on the way may get another height meanwhile. */
export function glideTo(box: Element, place: ScrollPlace | (() => ScrollPlace), { glides = true, time, step }: ScrollWay = {}): void {
  halt(box)
  const from = { top: box.scrollTop, left: box.scrollLeft }
  const goal = (): { top: number; left: number } => {
    const { top = from.top, left = from.left } = typeof place === 'function' ? place() : place
    return { top, left }
  }
  const first = goal()
  function put(share: number): void {
    const to = goal()
    const now = { top: to.top - (first.top - from.top) * (1 - share), left: to.left - (first.left - from.left) * (1 - share) }
    // Also in a page that scrolls smoothly by itself.
    if (typeof box.scrollTo === 'function') box.scrollTo({ ...now, behavior: 'instant' })
    else Object.assign(box, { scrollTop: now.top, scrollLeft: now.left })
    step?.(share === 1)
  }
  const tempo = glides ? tempoOf(box, time) : undefined
  if (!tempo?.duration) return put(1)

  // An animation of nothing: the browser works out the curve, and it is read in every frame.
  const clock = box.animate([], tempo)
  let frame = 0
  const end = (): void => {
    cancelAnimationFrame(frame)
    clock.cancel()
    ways.delete(box)
    for (const hand of hands) box.removeEventListener(hand, end)
  }
  ways.set(box, end)
  for (const hand of hands) box.addEventListener(hand, end, { passive: true })
  const next = (): void => {
    const share = clock.effect?.getComputedTiming().progress ?? 1
    put(share)
    // Ended by its own step.
    if (ways.get(box) !== end) return
    if (share < 1) frame = requestAnimationFrame(next)
    else end()
  }
  frame = requestAnimationFrame(next)
}
