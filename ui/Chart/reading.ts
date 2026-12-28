// Reading a Chart: which category is read, by pointer, finger or arrow keys, and when that ends. The
// category is kept by key, so a push that moves the days does not move the reader.
import { computed, onBeforeUnmount, ref, watch, type ComputedRef, type Ref } from 'vue'
import { stepOf } from './chart'

export interface Reading {
  /** Somebody reads: a pointer is on the plot, or it has the focus. */
  open: Ref<boolean>
  /** The slider's place. It stays when the reading ends, so the next arrow key goes on from there. */
  index: ComputedRef<number>
  /** What the plot shows as read: the place while somebody reads, else the category at rest. */
  shown: ComputedRef<number>
  /** The plot was tapped: the ring of the keyboard focus stays away until the next key. */
  touched: Ref<boolean>
  on: Record<string, (event: never) => void>
}

export function useReading(options: {
  plot: Ref<HTMLElement | null>
  keys: () => readonly string[]
  /** Where the reading rests, by index. */
  rest: () => number
  /** Lines from edge to edge read the nearest point, bars the band under the pointer. */
  edges: () => boolean
  known: () => boolean
  /** A press or Enter on a category; undefined when nothing is picked here. */
  pick: () => ((index: number) => void) | undefined
}): Reading {
  const { plot, keys, rest } = options
  const readKey = ref<string>()
  const open = ref(false)
  const touched = ref(false)
  const count = computed(() => keys().length)
  const index = computed<number>((before = 0) => {
    if (readKey.value === undefined) return Math.max(0, rest())
    const found = keys().indexOf(readKey.value)
    // A category that a push dropped leaves the reading in its place, not at the other end of the plot.
    return found < 0 ? Math.min(count.value - 1, Math.max(0, before)) : found
  })
  const shown = computed(() => (open.value ? index.value : Math.max(0, rest())))

  function read(next: number): void {
    readKey.value = keys()[next]
    open.value = true
  }
  function onPointer(event: PointerEvent): void {
    const box = plot.value!.getBoundingClientRect()
    if (box.width <= 0 || count.value === 0) return
    const share = (event.clientX - box.left) / box.width
    const at = options.edges() ? Math.round(share * (count.value - 1)) : Math.floor(share * count.value)
    read(Math.min(count.value - 1, Math.max(0, at)))
  }
  // A finger leaves the plot when it lifts: the reading stays, and the focus makes the next tap elsewhere end it.
  function onPointerup(event: PointerEvent): void {
    if (event.pointerType !== 'touch') return
    touched.value = true
    plot.value?.focus({ preventScroll: true })
  }
  // Keyboard focus, or a click, holds the reading until blur or Escape.
  function onPointerleave(): void {
    if (document.activeElement !== plot.value) open.value = false
  }
  function onKeydown(event: KeyboardEvent): void {
    touched.value = false
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const pick = options.pick()
    if (pick && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault()
      return pick(index.value)
    }
    const next = stepOf(event.key, index.value, count.value)
    if (next === undefined) return
    event.preventDefault()
    read(next)
  }
  // On the document: a reading opened by the mouse has no focus. Cancelled, so a dialog under it stays for the next Escape.
  function onEscape(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return
    event.preventDefault()
    open.value = false
  }
  const listen = (on: boolean): void => on ? document.addEventListener('keydown', onEscape, true) : document.removeEventListener('keydown', onEscape, true)
  watch(open, listen)
  watch(options.known, () => (open.value = false))
  onBeforeUnmount(() => listen(false))

  return {
    open, index, shown, touched,
    on: {
      pointermove: onPointer,
      pointerdown: onPointer,
      pointerup: onPointerup,
      pointerleave: onPointerleave,
      pointercancel: () => { open.value = false },
      click: () => options.pick()?.(index.value),
      focus: () => { open.value = true },
      blur: () => { open.value = false; touched.value = false },
      keydown: onKeydown,
    },
  }
}
