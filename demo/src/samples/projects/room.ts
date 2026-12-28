// Whether a part of a page has room for two things side by side. A page asks this instead of a
// container query where the answer changes more than the look: what is marked, what Back does.
import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

/** True from this width in rem on, and until it is measured. */
export function useRoom(element: Readonly<Ref<HTMLElement | null>>, rem: number): Ref<boolean> {
  const enough = ref(true)
  let observer: ResizeObserver | undefined
  onMounted(() => {
    if (element.value === null || typeof ResizeObserver === 'undefined') return
    const measure = (): void => { enough.value = (element.value?.clientWidth || Infinity) >= rem * parseFloat(getComputedStyle(document.documentElement).fontSize) }
    observer = new ResizeObserver(measure)
    observer.observe(element.value)
    measure()
  })
  onBeforeUnmount(() => observer?.disconnect())
  return enough
}
