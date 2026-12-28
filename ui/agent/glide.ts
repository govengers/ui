// glide: the one clock of what travels to the next target. The ring and the pointer ask it how far
// they are, so they leave and arrive together, also when the target moves meanwhile. Time and curve
// are the look's own, read from the element: `transition: none var(--ui-duration) var(--ui-ease)`.
import { onBeforeUnmount } from 'vue'

/** Longer ways take longer, twice --ui-duration at most: 400 ms, the end of what a person waits for. */
const perPixel = 0.6

const seconds = (value: string): number => (Number.parseFloat(value) || 0) * (value.trim().endsWith('ms') ? 1 : 1000)

/** Under reduced motion --ui-moves is 0, which the element hands on as its transition-delay. */
export function moves(element: HTMLElement): boolean {
  return typeof element.animate === 'function' && seconds(getComputedStyle(element).transitionDelay) > 0
}

export function useGlide() {
  let clock: Animation | undefined

  function stop(): void {
    clock?.cancel()
    clock = undefined
  }

  /** Sets off on a way of `distance` px, `speed` times as fast. Answers how long it takes, in ms: 0 where nothing travels. */
  function go(element: HTMLElement, distance: number, speed = 1): number {
    stop()
    if (!moves(element)) return 0
    const { transitionDuration, transitionTimingFunction } = getComputedStyle(element)
    const least = seconds(transitionDuration)
    const duration = Math.min(2 * least, Math.max(least, distance * perPixel)) / speed
    clock = element.animate([], { duration, easing: transitionTimingFunction, fill: 'forwards' })
    return duration
  }

  /** How far it is, from 0 to 1, on the look's curve. */
  function progress(): number {
    const now = clock?.effect?.getComputedTiming().progress ?? 1
    if (now >= 1) stop()
    return now
  }

  onBeforeUnmount(stop)
  return { go, progress }
}
