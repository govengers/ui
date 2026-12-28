// A text that arrives in lumps is shown at an even pace: what has come in is on the page within a quarter
// of a second, and its last letter comes as fast as its first. The first look, reduced motion and the end of the text show all of it at once.
// The pace is that of assistant-ui's useSmooth.ts (MIT, AgentbaseAI Inc.,
// https://github.com/assistant-ui/assistant-ui), written anew.
import { computed, onBeforeUnmount, ref, watch, type ComputedRef } from 'vue'

/** In ms: how long a lump takes at the most, how long a letter does, and between two drawings of the text. */
const drain = 250
const perLetter = 5
const between = 40

/** Not between the halves of an emoji. */
function whole(text: string, end: number): number {
  const code = text.charCodeAt(end - 1)
  return code >= 0xd800 && code <= 0xdbff ? end + 1 : end
}

export function useReveal(text: () => string, live: () => boolean): ComputedRef<string> {
  const end = ref(text().length)
  let frame = 0
  let last = 0
  /** For the lump that came last, in ms a letter. */
  let pace = perLetter

  function step(now: number): void {
    const target = text()
    if (end.value >= target.length || !live()) return stop()
    const add = Math.floor((now - last) / pace)
    if (now - last >= between && add > 0) {
      end.value = Math.min(target.length, whole(target, end.value + add))
      last = now
    }
    frame = requestAnimationFrame(step)
  }
  function stop(): void {
    cancelAnimationFrame(frame)
    frame = 0
  }

  watch(text, (now, before) => {
    // Another text, not a longer one.
    if (!now.startsWith(before)) end.value = now.length
    const still = !live() || matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset['motion'] === 'reduced' || document.hidden
    if (still) {
      stop()
      end.value = now.length
      return
    }
    pace = Math.min(perLetter, drain / Math.max(1, now.length - end.value))
    if (frame === 0 && end.value < now.length) {
      last = performance.now()
      frame = requestAnimationFrame(step)
    }
  }, { flush: 'sync' })
  onBeforeUnmount(stop)

  return computed(() => (live() ? text().slice(0, end.value) : text()))
}
