// How many panes have room beside each other: the box itself decides, not the window, as every look
// leaves another width beside its navigation.
import { computed, onScopeDispose, ref, watch, type ComputedRef, type Ref } from 'vue'

/** The width of an element in rem; 0 until it is measured. */
export function useWidth(box: Readonly<Ref<HTMLElement | null>>): Ref<number> {
  const width = ref(0)
  function measure(): void {
    width.value = (box.value?.clientWidth ?? 0) / (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16)
  }
  const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure)
  watch(box, (element, before) => {
    if (before) observer?.unobserve(before)
    if (element) { observer?.observe(element); measure() }
  }, { flush: 'post', immediate: true })
  onScopeDispose(() => observer?.disconnect())
  return width
}

/** wide: three. medium: two. narrow: one at a time. */
export type Room = 'wide' | 'medium' | 'narrow'
export function useRoom(box: Readonly<Ref<HTMLElement | null>>, { three, two } = { three: 72, two: 50 }): ComputedRef<Room> {
  const width = useWidth(box)
  return computed(() => (width.value === 0 || width.value >= three ? 'wide' : width.value >= two ? 'medium' : 'narrow'))
}
