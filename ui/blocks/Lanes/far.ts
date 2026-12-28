// far: the rows of a long plan that lie more than a screen away. They keep their name and their height, but
// not their bars, so that a step of the zoom lays out what is seen and not four hundred bars.
import { onBeforeUnmount, shallowRef, watch, type Ref } from 'vue'

/** With fewer rows all of them are drawn: for find in page, for print, for an agent. */
const many = 40
/** Px above and below that are drawn before they are seen. */
const ahead = 600

/** The ids of the rows without bars. `scrolls`: the box has a height of its own, else the page scrolls. */
export function useFar(box: Readonly<Ref<HTMLElement | null>>, rows: () => readonly string[], scrolls: () => boolean) {
  const far = shallowRef<ReadonlySet<string>>(new Set())
  let observer: IntersectionObserver | undefined
  watch([box, rows, scrolls], ([element, ids]) => {
    observer?.disconnect()
    if (!element || ids.length < many || typeof IntersectionObserver === 'undefined') {
      if (far.value.size > 0) far.value = new Set()
      return
    }
    observer = new IntersectionObserver((entries) => {
      const now = new Set(far.value)
      for (const { target, isIntersecting } of entries) {
        const id = (target as HTMLElement).dataset['laneRow']!
        // What has the focus is not taken away from under it.
        if (isIntersecting || target.contains(document.activeElement)) now.delete(id)
        else now.add(id)
      }
      far.value = now
    }, { root: scrolls() ? element : null, rootMargin: `${ahead}px 0px` })
    for (const row of element.querySelectorAll('.ui-lanes__row')) observer.observe(row)
  }, { flush: 'post' })
  onBeforeUnmount(() => observer?.disconnect())
  return far
}
