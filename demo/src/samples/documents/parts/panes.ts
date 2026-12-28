// How many panes have room beside each other: the box itself decides, not the window, as every look
// leaves another width beside its navigation.
import { computed, onScopeDispose, ref, watch, type ComputedRef, type Ref } from 'vue'

export const widthOf = (box: Element | null): number => (box?.clientWidth ?? 0) / (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16)
/** The width of an element in rem; 0 until it is measured. */
export function useWidth(box: Readonly<Ref<HTMLElement | null>>): Ref<number> {
  const width = ref(0)
  function measure(): void { width.value = widthOf(box.value) }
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
/** What a width in rem has room for; before it is measured, for everything. */
export const roomIn = (width: number, { three, two } = { three: 72, two: 50 }): Room => (width === 0 || width >= three ? 'wide' : width >= two ? 'medium' : 'narrow')
export function useRoom(box: Readonly<Ref<HTMLElement | null>>, from?: { three: number; two: number }): ComputedRef<Room> {
  const width = useWidth(box)
  return computed(() => roomIn(width.value, from))
}
