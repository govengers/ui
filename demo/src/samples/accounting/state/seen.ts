// What a visitor saw last on a page of figures. Coming back from the work in between, the page starts
// with that and changes in front of them, so that it says what the work did.
import { nextTick, onBeforeUnmount, onMounted, shallowRef, watch, type ShallowRef } from 'vue'
import { own } from '../../../../../ui/changed'

const seen = new Map<string, unknown>()
/** With new books nothing was seen yet. */
export const forgetSeen = (): void => seen.clear()

/**
 * `shown` is what to draw: what was there last time, a moment later what is so now. `since` stays what it was
 * when the visitor came, for the difference beside a figure.
 */
export function useArrival<T>(key: () => string, now: () => T): { shown: ShallowRef<T>; since: ShallowRef<T> } {
  const known = (): T => (seen.has(key()) ? seen.get(key()) as T : now())
  const shown = shallowRef(known())
  const since = shallowRef(shown.value)
  const arrive = async (): Promise<void> => {
    await nextTick()
    own(() => { shown.value = now() })
  }
  onMounted(arrive)
  watch(key, (_, before) => {
    seen.set(before, shown.value)
    shown.value = known()
    since.value = shown.value
    void arrive()
  })
  watch(now, (value) => { shown.value = value })
  onBeforeUnmount(() => { seen.set(key(), shown.value) })
  return { shown, since }
}
