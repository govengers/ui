// How many panes have room beside each other: the box itself decides, not the window, as every look
// leaves another width beside its navigation.
import { onScopeDispose, ref, watch, type Ref } from 'vue'

/** wide: three. medium: two. narrow: one at a time. */
export type Room = 'wide' | 'medium' | 'narrow'
const [threePanes, twoPanes] = [72, 50]

export function useRoom(box: Readonly<Ref<HTMLElement | null>>): Ref<Room> {
  const room = ref<Room>('wide')
  function measure(): void {
    const width = (box.value?.clientWidth ?? 0) / (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16)
    if (width > 0) room.value = width >= threePanes ? 'wide' : width >= twoPanes ? 'medium' : 'narrow'
  }
  const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure)
  watch(box, (element, before) => {
    if (before) observer?.unobserve(before)
    if (element) { observer?.observe(element); measure() }
  }, { flush: 'post' })
  onScopeDispose(() => observer?.disconnect())
  return room
}
