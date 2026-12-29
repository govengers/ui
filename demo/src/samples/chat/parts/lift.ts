// Toasts stand above the field one writes in, however high it has grown (`--ui-toast-lift` on <html>), and
// not over a thread that stands next to its channel (`--ui-toast-dock`): what one answers there is at its end.
// In Catch up they stand over the list: there the row was that left, and the next conversation is read at once.
import { onScopeDispose, readonly, ref, watch, type Ref } from 'vue'
import { dismiss, toasts } from '../../../../../ui/Toast/toast'
import type { Id, Message } from '../types'

/** The feet of the conversations on the screen, and how each lies there; the one that came last lies over the others. */
const feet = new Map<HTMLElement, Lying>()
/** `beside`: next to its channel. `covers`: over the frame of a phone, its tabs too. `away`: slid out, but still drawn. */
interface Lying { beside?: boolean | undefined; covers?: boolean | undefined; away?: boolean | undefined }
/** The list they stand over instead. */
let column: HTMLElement | undefined
function settle(): void {
  const { style } = document.documentElement
  const last = (beside: boolean) => [...feet].filter(([, lies]) => !lies.away && Boolean(lies.beside) === beside).at(-1)
  const set = (name: string, size: string | undefined): unknown => (size === undefined ? style.removeProperty(name) : style.setProperty(name, size))
  const [over, next] = [last(false), last(column === undefined)]
  // Toasts clear the tabs of a phone by themselves; where the conversation lies over them, nothing is to be cleared.
  set('--ui-toast-lift', column || !over ? undefined : over[1].covers ? `calc(${over[0].offsetHeight}px - var(--ui-sticky-bottom))` : `${over[0].offsetHeight}px`)
  set('--ui-toast-dock', next && `${next[0].offsetWidth}px`)
  set('--ui-toast-w', column && `calc(${column.offsetWidth}px - 2 * var(--ui-space-4))`)
}

export function useLift(foot: Readonly<Ref<HTMLElement | null>>, lies: () => Lying = () => ({})): void {
  watch([foot, () => lies().beside, () => lies().covers, () => lies().away], ([element, beside, covers, away], _, onCleanup) => {
    if (element === null || typeof ResizeObserver === 'undefined') return
    feet.set(element, { beside, covers, away })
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

/** What was put aside brought this conversation to the screen, and the offer to take that back lies over its end: it has room there until one leaves. */
export function useRoomForOffer(conversation: () => Id): Readonly<Ref<boolean>> {
  const room = ref(false)
  watch(conversation, () => { room.value = column === undefined && toasts.some(({ key }) => key === 'undo') }, { immediate: true })
  return readonly(room)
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
