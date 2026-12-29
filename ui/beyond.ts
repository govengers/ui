// beyond: whether an element lies past an edge of the screen it scrolls in. The title of a page that
// has gone under the top bar, the end of a form that is still below. And whether it is in sight at all.
import { computed, onBeforeUnmount, ref, shallowRef, watch, type Ref } from 'vue'

/**
 * True while the element is past that edge. `edge` is where the edge lies, in pixels and as the `top` or
 * `bottom` of something sticky says it: under a bar, above the phone's tabs. It is read again when a
 * ref in it changes and when the box changes its size. Where nothing observes, it is never past.
 *
 * `part`: already when a part of it is. A sticky element never leaves, but with an edge one pixel
 * further in than where it stands, a part of it is past while it sticks.
 */
export function useBeyond(element: Readonly<Ref<HTMLElement | null>>, side: 'top' | 'bottom', edge: () => number, part = false): Ref<boolean> {
  const beyond = ref(false)
  let sight: IntersectionObserver | undefined
  let size: ResizeObserver | undefined
  let at = NaN

  /** `anew`: observed from the start again, although the edge is where it was. */
  function look(anew = false): void {
    if (!element.value) return
    const box = scroller(element.value)
    // Something sticky stands inside the padding of the box it scrolls in.
    const now = edge() + (box ? parseFloat(getComputedStyle(box)[side === 'top' ? 'paddingTop' : 'paddingBottom']) || 0 : 0)
    if (now === at && !anew) return
    at = now
    sight?.disconnect()
    // The page's own screen and not the one of the window: in a frame that is another, with other coordinates.
    const mine = sight = new IntersectionObserver((entries) => {
      // Of several at once, as when the window changes its size and back, the last one is how it stands.
      const entry = entries.at(-1)
      // One that was let go of may still have something to say, about another element.
      if (!entry || sight !== mine) return
      const { boundingClientRect: rect, rootBounds: screen } = entry
      const gone = part ? entry.intersectionRatio < 1 : !entry.isIntersecting
      beyond.value = gone && (side === 'top' ? rect.top < (screen?.top ?? 0) : rect.bottom > (screen?.bottom ?? 0))
    }, { root: box ?? document, rootMargin: side === 'top' ? `${-now}px 0px 0px` : `0px 0px ${-now}px`, threshold: part ? [0, 1] : 0 })
    sight.observe(element.value)
  }
  function start(): void {
    stop()
    if (!element.value || typeof IntersectionObserver === 'undefined') {
      // What is no longer there lies past no edge.
      beyond.value = false
      return
    }
    look()
    // A dialog that opens: an element that was not drawn and one that lies below are the same to the
    // observer, so it has to be asked again.
    const isDrawn = (): boolean => element.value?.checkVisibility?.() ?? true
    let drawn = isDrawn()
    size = new ResizeObserver(() => {
      const before = drawn
      drawn = isDrawn()
      look(drawn && !before)
    })
    size.observe(scroller(element.value) ?? document.documentElement)
  }
  function stop(): void {
    sight?.disconnect()
    size?.disconnect()
    at = NaN
  }
  watch([element, edge], start, { flush: 'post', immediate: true })
  onBeforeUnmount(stop)
  return beyond
}

/**
 * True while the element stands on the screen, also when it was never scrolled to. Where nothing observes, it does.
 * `what` names what is seen with it, the last entry of a list: when another one takes its place the element may
 * have been pushed off the screen by it, so nothing is in sight until the browser has looked again.
 * `covered`: so many pixels of the screen at the top and at the bottom lie under something sticky.
 */
export function useSight(element: Readonly<Ref<HTMLElement | null>>, what: () => unknown = () => undefined, covered: () => readonly [top: number, bottom: number] = () => [0, 0]): Readonly<Ref<boolean>> {
  const found = shallowRef<{ in: HTMLElement; what: unknown; there: boolean }>()
  let sight: IntersectionObserver | undefined
  watch([element, what] as const, ([now, of]) => {
    sight?.disconnect()
    found.value = undefined
    if (!now || typeof IntersectionObserver === 'undefined') return
    const [top, bottom] = covered()
    const mine = sight = new IntersectionObserver((entries) => {
      if (sight === mine) found.value = { in: now, what: of, there: entries.at(-1)?.isIntersecting ?? false }
    }, { root: document, rootMargin: `${-top}px 0px ${-bottom}px` })
    sight.observe(now)
  }, { flush: 'post', immediate: true })
  onBeforeUnmount(() => sight?.disconnect())
  return computed(() => typeof IntersectionObserver === 'undefined' || (found.value?.there === true && found.value.in === element.value && Object.is(found.value.what, what())))
}

/** The box an element scrolls in; null for the page. */
export function scroller(element: Element): Element | null {
  for (let box = element.parentElement; box && box !== document.body; box = box.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(box).overflowY)) return box
  }
  return null
}
