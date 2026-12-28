// Whether a part of a page has room for two things side by side. A page asks this instead of a
// container query where the answer changes more than the look: what is marked, what Back does.
import { onScopeDispose, ref, watch, type Ref } from 'vue'

/** True from this width in rem on, and until it is measured. The element may come later, after a fault or with the first record. */
export function useRoom(element: Readonly<Ref<HTMLElement | null>>, rem: number): Ref<boolean> {
  const enough = ref(true)
  let observer: ResizeObserver | undefined
  watch(element, (now) => {
    observer?.disconnect()
    if (now === null || typeof ResizeObserver === 'undefined') return
    const measure = (): void => { enough.value = (now.clientWidth || Infinity) >= rem * parseFloat(getComputedStyle(document.documentElement).fontSize) }
    observer = new ResizeObserver(measure)
    observer.observe(now)
    measure()
  }, { immediate: true, flush: 'post' })
  onScopeDispose(() => observer?.disconnect())
  return enough
}
