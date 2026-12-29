// Toasts stand above the field one writes in, however high it has grown (`--ui-toast-lift` on <html>), and
// not over a thread that stands next to its channel (`--ui-toast-dock`): what one answers there is at its end.
// In Catch up they stand over the list: there the row was that left, and the next conversation is read at once.
import { onScopeDispose, watch, type Ref } from 'vue'
import { dismiss, toasts } from '../../../../../ui/Toast/toast'
import type { Message } from '../types'

/** The feet of the conversations on the screen; the one that came last lies over the others. */
const feet = new Map<HTMLElement, boolean>()
/** The list they stand over instead. */
let column: HTMLElement | undefined
function settle(): void {
  const { style } = document.documentElement
  const last = (beside: boolean): HTMLElement | undefined => [...feet].filter(([, aside]) => aside === beside).at(-1)?.[0]
  const set = (name: string, px: number | undefined): unknown => (px === undefined ? style.removeProperty(name) : style.setProperty(name, `${px}px`))
  set('--ui-toast-lift', column ? undefined : last(false)?.offsetHeight)
  set('--ui-toast-dock', last(column === undefined)?.offsetWidth)
  if (column) style.setProperty('--ui-toast-w', `calc(${column.offsetWidth}px - 2 * var(--ui-space-4))`)
  else style.removeProperty('--ui-toast-w')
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

/** Toasts over this list, as long as there is one. */
export function useToastsOver(list: () => HTMLElement | null | undefined): void {
  watch(list, (element, _, onCleanup) => {
    if (!element || typeof ResizeObserver === 'undefined') return
    column = element
    const sizes = new ResizeObserver(settle)
    sizes.observe(element)
    onCleanup(() => { sizes.disconnect(); column = undefined; settle() })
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
