// far: the rows of a long plan that lie more than a screen away. They keep their name and their height, but
// not their bars, so that a notch of the zoom lays out what is seen and not four hundred bars. Each row knows
// it of itself: scrolling draws the row that comes and nothing else.
import { computed, onBeforeUnmount, onMounted, shallowRef, watch, type Ref } from 'vue'

/** With fewer rows all of them are drawn: for find in page, for print, for an agent. */
const many = 40
/** Px above and below that are drawn before they are seen. */
const ahead = 600

/** One observer for all rows. `scrolls`: the box has a height of its own, else the page scrolls. */
export function useFar(box: Readonly<Ref<HTMLElement | null>>, rows: () => number, scrolls: () => boolean) {
  const told = new Map<Element, (far: boolean) => void>()
  let observer: IntersectionObserver | undefined
  watch([box, () => rows() >= many, scrolls], ([element, long]) => {
    observer?.disconnect()
    observer = undefined
    if (!element || !long || typeof IntersectionObserver === 'undefined') {
      for (const tell of told.values()) tell(false)
      return
    }
    observer = new IntersectionObserver((entries) => {
      // What has the focus is not taken away from under it.
      for (const { target, isIntersecting } of entries) told.get(target)?.(!isIntersecting && !target.contains(document.activeElement))
    }, { root: scrolls() ? element : null, rootMargin: `${ahead}px 0px` })
    for (const row of told.keys()) observer.observe(row)
  }, { flush: 'post' })
  onBeforeUnmount(() => observer?.disconnect())

  /** In a row: whether its bars are left out. `held`: it has the tab stop, or something in it moves. */
  return function useRow(row: Readonly<Ref<HTMLElement | null>>, held: () => boolean) {
    const far = shallowRef(false)
    onMounted(() => {
      if (!row.value) return
      told.set(row.value, (now) => { far.value = now })
      observer?.observe(row.value)
    })
    onBeforeUnmount(() => {
      if (!row.value) return
      told.delete(row.value)
      observer?.unobserve(row.value)
    })
    return computed(() => far.value && !held())
  }
}
export type UseRow = ReturnType<typeof useFar>
