// Whether a place is at least so wide, in rem: a board and a list of the day are two pages, not one that
// shrinks. Undefined until it is measured, so that nothing is drawn twice.
import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

export function useRoom(place: Readonly<Ref<HTMLElement | null>>, least: number): Readonly<Ref<boolean | undefined>> {
  const enough = ref<boolean>()
  let observer: ResizeObserver | undefined
  const look = (): void => {
    const width = place.value?.clientWidth ?? 0
    // Not laid out (a test, a hidden page): the wide one, which has everything in it.
    if (width > 0 || enough.value === undefined) enough.value = width === 0 || width >= least * (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16)
  }
  onMounted(() => {
    look()
    if (typeof ResizeObserver === 'undefined' || place.value === null) return
    observer = new ResizeObserver(look)
    observer.observe(place.value)
  })
  onBeforeUnmount(() => observer?.disconnect())
  return enough
}
