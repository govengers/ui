// Toasts stand above the field one writes in, however high it has grown (`--ui-toast-lift` on <html>), and
// not over a thread that stands next to its channel (`--ui-toast-dock`): what one answers there is at its end.
import { watch, type Ref } from 'vue'

/** The feet of the conversations on the screen; the one that came last lies over the others. */
const feet = new Map<HTMLElement, boolean>()
function settle(): void {
  const { style } = document.documentElement
  const last = (beside: boolean): HTMLElement | undefined => [...feet].filter(([, aside]) => aside === beside).at(-1)?.[0]
  const [lift, dock] = [last(false)?.offsetHeight, last(true)?.offsetWidth]
  if (lift === undefined) style.removeProperty('--ui-toast-lift')
  else style.setProperty('--ui-toast-lift', `${lift}px`)
  if (dock === undefined) style.removeProperty('--ui-toast-dock')
  else style.setProperty('--ui-toast-dock', `${dock}px`)
}

export function useLift(foot: Readonly<Ref<HTMLElement | null>>, beside: () => boolean = () => false): void {
  watch([foot, beside], ([element, aside], _, onCleanup) => {
    if (element === null || typeof ResizeObserver === 'undefined') return
    feet.set(element, aside)
    const sizes = new ResizeObserver(settle)
    sizes.observe(element)
    onCleanup(() => { sizes.disconnect(); feet.delete(element); settle() })
  }, { flush: 'post', immediate: true })
}
