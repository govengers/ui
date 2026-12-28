// The pull: a finger takes the panel and pushes it back to the edge it came from, by its head and by
// its body. The body scrolls first: only from its start, and not while it still runs, the finger moves
// the panel and no longer the text. Beside it always stands the X (WCAG 2.5.7).
import { onBeforeUnmount, ref, type Ref } from 'vue'
import { swipe } from '../swipe'

/** On a phone Dialog and Sheet both come from the bottom. */
export function usePhone(): Readonly<Ref<boolean>> {
  const phone = matchMedia('(max-width: 48rem)')
  const narrow = ref(phone.matches)
  const look = (): void => void (narrow.value = phone.matches)
  phone.addEventListener('change', look)
  onBeforeUnmount(() => phone.removeEventListener('change', look))
  return narrow
}

/** So long after the body has scrolled the next push still belongs to it, in ms: who flicks back to its start flicks once too often. */
const runsOut = 400

/** The listeners for the panel. `way` is where it can go, undefined while it cannot; `away` closes it. */
export function usePull(panel: Readonly<Ref<HTMLElement | null>>, way: () => 'down' | 'left' | 'right' | undefined, away: () => void) {
  /** Where a finger lies that may take the panel, until it is known what it wants. */
  let from: { x: number; y: number } | undefined
  let scrolled = -Infinity

  function onPointerdown(event: PointerEvent): void {
    from = undefined
    const [box, to, target] = [panel.value, way(), event.target as Element]
    if (!box || !to || !event.isPrimary) return
    // Not the head either once the panel itself has scrolled (large text): first back to its start.
    const head = target.closest('.ui-dialog__header') !== null && box.scrollTop === 0
    // A mouse in a text selects it, and from the side also the title.
    if (event.pointerType === 'mouse' && (!head || to !== 'down')) return
    if (!head && (event.timeStamp - scrolled < runsOut || taken(target, box, to))) return
    from = { x: event.clientX, y: event.clientY }
    swipe(event, box, [to], away)
  }
  /** The browser scrolls unless the first movement is taken from it. */
  function onTouchmove(event: TouchEvent): void {
    const [touch, other] = [...event.touches]
    if (!from || !touch || !event.cancelable) return
    const [x, y] = [touch.clientX - from.x, touch.clientY - from.y]
    const along = { down: y, up: -y, right: x, left: -x }[way() ?? 'up']
    if (other || (panel.value?.dataset['swiping'] === undefined && along < Math.max(Math.abs(x), Math.abs(y)))) from = undefined
    else if (along !== 0) event.preventDefault()
  }
  return { onPointerdown, onTouchmove, onScrollCapture: (event: Event) => void (scrolled = event.timeStamp) }
}

/** Something under the finger wants the movement itself: a field, a slider, a list that is not at its start. */
function taken(target: Element, box: Element, to: 'down' | 'left' | 'right'): boolean {
  if (target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="slider"]')) return true
  for (let at: Element | null = target; at && at !== box; at = at.parentElement) {
    if (getComputedStyle(at).touchAction === 'none') return true
    if (to === 'down' ? at.scrollTop > 0 : at.scrollWidth > at.clientWidth && /auto|scroll/.test(getComputedStyle(at).overflowX)) return true
  }
  return box.scrollTop > 0
}
