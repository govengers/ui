// Answers stand at the same place one after the other, so that four of them are four presses. The
// second half of a double click must not give the next one.
import { watch } from 'vue'

/** Longer than a double click takes, shorter than anybody reads. */
const pause = 400

/** `steady()` is false for a press of the pointer right after `what` has changed; keys always count. */
export function useSteady(what: () => unknown): () => boolean {
  let since = performance.now()
  watch(what, () => { since = performance.now() }, { flush: 'sync' })
  return () => !(window.event instanceof MouseEvent && window.event.detail > 0 && performance.now() - since < pause)
}
