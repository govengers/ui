// The mark on the current entry is one mark: it travels from the old entry to the new one, so the eye
// is led along. It is an element inside the current entry, right without any script; only the way
// there is measured. Nothing moves on first paint, nor under reduced motion.
import { nextTick, onMounted, watch, type Ref } from 'vue'

const mark = '[data-nav-mark]'

/**
 * Watches `current` in `root`; the mark is the one element in it with `data-nav-mark`. `form` is what the
 * list is drawn as: in another one the entry stands elsewhere and has to be seen again.
 */
export function useTravel(root: Readonly<Ref<HTMLElement | null>>, current: () => unknown, form?: () => unknown): void {
  // The router may answer only after the first render: the first entry that is current is no change.
  let seen = current() !== undefined
  // Runs before the render: the mark still stands at the old entry, or is on its way to it.
  watch(current, async (now) => {
    const from = boxOf(root.value?.querySelector(mark))
    await nextTick()
    const element = root.value?.querySelector<HTMLElement>(mark)
    if (!element) return
    reveal(element.parentElement!)
    const to = boxOf(element)
    // One that was scrolled out of the list has no way to show.
    const box = scrollerOf(element)?.getBoundingClientRect()
    if (seen && to && from && (!box || (from.bottom > box.top && from.top < box.bottom))) {
      const way = { x: from.left - to.left, y: from.top - to.top, w: from.width - to.width, h: from.height - to.height }
      for (const [name, value] of Object.entries(way)) element.style.setProperty(`--_${name}`, `${value}px`)
      element.dataset['travels'] = ''
    } else if (seen) element.dataset['arrives'] = ''
    seen ||= now !== undefined
  })
  function show(): void {
    const element = root.value?.querySelector(mark)
    if (element) reveal(element.parentElement!)
  }
  onMounted(show)
  if (form) watch(form, show, { flush: 'post' })
}

/** Where it stands, or nothing when it is not drawn. */
function boxOf(element: Element | null | undefined): DOMRect | undefined {
  const rect = element?.getBoundingClientRect()
  return rect && rect.width > 0 ? rect : undefined
}

/** The box the list scrolls in, never the page. */
function scrollerOf(entry: Element): Element | undefined {
  let scroller = entry.parentElement
  while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement
  // In a frame the page scrolls in a box, too: the one that holds the main part is no list.
  return !scroller || scroller === document.scrollingElement || scroller === document.body || scroller.querySelector('main') ? undefined : scroller
}

/** Scrolls the list until the entry is seen. */
function reveal(entry: Element): void {
  const scroller = scrollerOf(entry)
  if (!scroller) return
  const inner = entry.getBoundingClientRect()
  const outer = scroller.getBoundingClientRect()
  const room = inner.height / 2
  if (inner.top < outer.top) scroller.scrollTop -= outer.top - inner.top + room
  else if (inner.bottom > outer.bottom) scroller.scrollTop += inner.bottom - outer.bottom + room
}
