// The time a toast has. One timeout, to the next one that goes; nobody loses what they are about to
// read or press, so all of them stand while a mouse is over them, a finger rests on one, the focus is
// inside, or the tab is in the back.
import { onBeforeUnmount, watch, type Ref } from 'vue'
import { dismiss, toasts, type ToastItem } from './toast'

export interface Clock {
  /** Something that may hold the time has changed: looks again. */
  count: () => void
  onPointerenter: (event: PointerEvent) => void
  onPointerleave: () => void
  /** A finger is on one of them, until it is lifted. */
  hold: () => void
}

/** Counts down `shown`; `reads` says that the person looks at them for another reason. */
export function useClock(host: Readonly<Ref<HTMLElement | null>>, shown: Readonly<Ref<readonly ToastItem[]>>, reads: () => boolean): Clock {
  let timer: ReturnType<typeof setTimeout> | undefined
  let since = 0
  let counting: readonly ToastItem[] = []
  let hovered = false
  let held = false

  function stop(): void {
    if (timer === undefined) return
    clearTimeout(timer)
    timer = undefined
    for (const item of counting) item.remaining -= performance.now() - since
  }
  function count(): void {
    stop()
    if (hovered || held || reads() || document.hidden || host.value?.contains(document.activeElement)) return
    // One whose place was taken in the meantime is not on the list any more, though its id is.
    for (const item of counting) if (item.remaining <= 0 && toasts.includes(item)) dismiss(item.id)
    counting = shown.value.filter((item) => item.remaining !== Infinity)
    if (counting.length === 0) return
    since = performance.now()
    // A timeout holds no more than 24 days.
    timer = setTimeout(count, Math.max(0, counting.reduce((least, item) => Math.min(least, item.remaining), 2 ** 31 - 1)))
  }
  function letGo(): void {
    held = false
    window.removeEventListener('pointerup', letGo)
    window.removeEventListener('pointercancel', letGo)
    count()
  }
  watch([shown, reads], count, { flush: 'post', immediate: true })
  document.addEventListener('visibilitychange', count)
  onBeforeUnmount(() => {
    letGo()
    stop()
    document.removeEventListener('visibilitychange', count)
  })

  return {
    count,
    onPointerenter({ pointerType }) {
      // A finger leaves no hover behind it.
      hovered = pointerType === 'mouse'
      count()
    },
    onPointerleave() {
      hovered = false
      count()
    },
    hold() {
      held = true
      window.addEventListener('pointerup', letGo)
      window.addEventListener('pointercancel', letGo)
      count()
    },
  }
}
