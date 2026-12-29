// The first time an element is seen, by one observer for all: the controls of a row cost more than the row,
// and in a tree of a thousand rows nobody sees more than thirty.
const waiting = new WeakMap<Element, () => void>()
let eye: IntersectionObserver | undefined

/** Calls `seen` once, a little before the element comes into sight; at once where a browser cannot tell. Returns how to stop waiting. */
export function onSight(element: Element, seen: () => void): () => void {
  if (typeof IntersectionObserver === 'undefined') {
    seen()
    return () => {}
  }
  // `scrollMargin` looks ahead in the box that scrolls; browsers without it are a frame late.
  eye ??= new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) if (isIntersecting) {
      eye!.unobserve(target)
      waiting.get(target)?.()
      waiting.delete(target)
    }
  }, { scrollMargin: '400px' } as IntersectionObserverInit)
  waiting.set(element, seen)
  eye.observe(element)
  return () => { eye!.unobserve(element); waiting.delete(element) }
}
