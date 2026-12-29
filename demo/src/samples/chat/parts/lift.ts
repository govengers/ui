// Toasts stand above the field one writes in, however high it has grown (`--ui-toast-lift` on <html>), and
// not over a thread that stands next to its channel (`--ui-toast-dock`): what one answers there is at its end.
import { onScopeDispose, watch, type Ref } from 'vue'
import { dismiss, toasts } from '../../../../../ui/Toast/toast'
import type { Message } from '../types'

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

/** Long enough to have read what was done, in ms. */
const read = 4000
/**
 * A message that comes in, or goes out, stands where the toast lies. The offer to take back what one did before
 * that goes then; the keys still reach it.
 */
export function useRoomForNews(last: () => Message | undefined): void {
  let timer: ReturnType<typeof setTimeout> | undefined
  onScopeDispose(() => clearTimeout(timer))
  watch(last, (now, before) => {
    // Another conversation, or one that lost its last message: nothing came in.
    if (now === undefined || before === undefined || now.id === before.id || now.at < before.at || (now.thread ?? now.in) !== (before.thread ?? before.in)) return
    const offer = toasts.find(({ key }) => key === 'undo')
    if (offer === undefined) return
    clearTimeout(timer)
    timer = setTimeout(() => { if (toasts.includes(offer)) dismiss(offer.id) }, Math.max(0, read - (performance.now() - offer.since)))
  })
}
