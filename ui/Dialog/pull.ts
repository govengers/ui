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
  let stop = (): void => undefined
  /** Closed or gone while the finger still holds it: letting go is no push of what stands there next. */
  function onClose(): void {
    from = undefined
    stop()
  }
  onBeforeUnmount(onClose)

  function onPointerdown(event: PointerEvent): void {
    onClose()
    const [box, to, target] = [panel.value, way(), event.target as Element]
    // What begins in a panel inside this one is for that one, though it comes by here.
    if (!box || !to || !event.isPrimary || target.closest('dialog') !== box || wants(target, box)) return
    // Not the head either once the panel itself has scrolled (large text): first back to its start.
    const head = target.closest('.ui-dialog__header') !== null && box.scrollTop === 0
    // A mouse in a text selects it, and from the side also the title.
    if (event.pointerType === 'mouse' && (!head || to !== 'down')) return
    if (!head && (event.timeStamp - scrolled < runsOut || runs(target, box, to))) return
    from = { x: event.clientX, y: event.clientY }
    stop = swipe(event, box, [to], away)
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
  return { onPointerdown, onTouchmove, onClose, onScrollCapture: (event: Event) => void (scrolled = event.timeStamp) }
}

/** What lies under the finger has a use for the movement itself, in the head, too: a field, a slider, a toast over the panel, what takes a drag. */
function wants(target: Element, box: Element): boolean {
  if (target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="slider"], .ui-toast')) return true
  for (let at: Element | null = target; at && at !== box; at = at.parentElement) if (getComputedStyle(at).touchAction === 'none') return true
  return false
}
/** It lies in something that is not at its start, and scrolls first. */
function runs(target: Element, box: Element, to: 'down' | 'left' | 'right'): boolean {
  for (let at: Element | null = target; at && at !== box; at = at.parentElement) {
    if (to === 'down' ? at.scrollTop > 0 : at.scrollWidth > at.clientWidth && /auto|scroll/.test(getComputedStyle(at).overflowX)) return true
  }
  return box.scrollTop > 0
}
