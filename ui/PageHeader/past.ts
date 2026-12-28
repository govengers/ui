// Whether an element has left its screen at the top: the page's title, scrolled away.
import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

/** `under` sticks to the top; what is behind it counts as gone. Where nothing observes, it never is. */
export function usePast(element: Readonly<Ref<HTMLElement | null>>, under: Readonly<Ref<HTMLElement | null>>): Ref<boolean> {
  const past = ref(false)
  let sight: IntersectionObserver | undefined
  let size: ResizeObserver | undefined
  let top = -1

  function watch(): void {
    if (!element.value || !under.value) return
    const now = parseFloat(getComputedStyle(under.value).top) || 0
    if (now === top) return
    top = now
    sight?.disconnect()
    sight = new IntersectionObserver(([entry]) => {
      if (entry) past.value = !entry.isIntersecting && entry.boundingClientRect.top < (entry.rootBounds?.top ?? 0)
    }, { root: scroller(element.value), rootMargin: `${-top}px 0px 0px` })
    sight.observe(element.value)
  }
  onMounted(() => {
    if (typeof IntersectionObserver === 'undefined' || !under.value) return
    watch()
    // Another width is another top: on phones there is no bar above it.
    size = new ResizeObserver(watch)
    size.observe(under.value)
  })
  onBeforeUnmount(() => { sight?.disconnect(); size?.disconnect() })
  return past
}

/** The box it scrolls in; null for the page. */
function scroller(element: Element): Element | null {
  for (let box = element.parentElement; box && box !== document.body; box = box.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(box).overflowY)) return box
  }
  return null
}
