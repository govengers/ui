// What a screen reader hears of the toasts: the words alone, in regions that were on the page before.
// The toasts themselves are no live region, or every Undo and Close would be read with them.
import { onBeforeUnmount, shallowReactive, watch, type Ref } from 'vue'
import type { ToastItem } from './toast'

export interface Line { turn: number; urgent: boolean; text: string }

/** Said already: a host that comes later does not say it again. */
const heard = new WeakSet<ToastItem>()

/** The lines to put into the regions; each is taken out again, so that nobody finds it a second time. */
export function useVoice(queue: Readonly<Ref<readonly ToastItem[]>>): readonly Line[] {
  const lines = shallowReactive<Line[]>([])
  const timers = new Set<ReturnType<typeof setTimeout>>()
  function after(ms: number, run: () => void): void {
    const timer = setTimeout(() => { timers.delete(timer); run() }, ms)
    timers.add(timer)
  }
  const waiting = new Set<ToastItem>()
  function say(item: ToastItem): void {
    waiting.add(item)
    // The way to its button, where there is a keyboard. The end of a sentence is a pause.
    const reach = item.action && (matchMedia('(pointer: coarse)').matches ? item.action.label : `${item.action.label}: F6`)
    const text = [item.message, item.detail, reach].flatMap((part) => part ? [part.replace(/[^.!?]$/, '$&.')] : []).join(' ')
    const line: Line = { turn: item.turn, urgent: item.variant === 'danger', text }
    // A moment later: nobody listens yet to a region that came, or moved into a dialog, just now.
    after(100, () => {
      waiting.delete(item)
      // Closed, or something else in its place by now: the refusal before "sent" is no news any more. Or
      // another host has the queue now, and says it.
      if (!queue.value.includes(item)) return
      heard.add(item)
      lines.push(line)
      after(4000, () => void lines.splice(lines.indexOf(line), 1))
    })
  }
  watch(queue, () => { for (const item of queue.value) if (!heard.has(item) && !waiting.has(item)) say(item) }, { immediate: true })
  onBeforeUnmount(() => { for (const timer of timers) clearTimeout(timer) })
  return lines
}
