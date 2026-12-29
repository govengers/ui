// Reading a Chart: which category is read, by pointer, finger, arrow keys or a screen reader's gesture, and
// when that ends. The category is kept by key, so a push that moves the days does not move the reader.
import { computed, onBeforeUnmount, ref, watch, type ComputedRef, type Ref } from 'vue'
import { stepOf } from './chart'

export interface Reading {
  /** Somebody reads: a pointer is on the plot, or it has the focus. */
  open: Ref<boolean>
  /** The slider's place. Leaving the plot keeps it, so that the next arrow key goes on from there; Escape gives it up. */
  index: ComputedRef<number>
  /** What the plot shows as read: the place while somebody reads, else the category at rest. */
  shown: ComputedRef<number>
  /** The plot was tapped: the ring of the keyboard focus stays away until the next key. */
  touched: Ref<boolean>
  /** The focus leaves the plot, or what stands beside it. */
  onLeave: (event: FocusEvent) => void
  on: Record<string, (event: never) => void>
}

export function useReading(options: {
  /** The native slider that lies over the plot. */
  slider: Ref<HTMLInputElement | null>
  keys: () => readonly string[]
  /** Where the reading rests, by index. */
  rest: () => number
  /** Lines from edge to edge read the nearest point, bars the band under the pointer. */
  edges: () => boolean
  known: () => boolean
  /** A press or Enter on a category; undefined when nothing is picked here. */
  pick: () => ((index: number) => void) | undefined
  /** What stands above the plot, when it can hold the focus: a reading does not end on the way there. */
  beside: () => HTMLElement | null
  /** There is something to press beside the value: a click then holds its category, or the way to it would read another one. */
  holds: () => boolean
}): Reading {
  const { slider, keys, rest } = options
  const readKey = ref<string>()
  const open = ref(false)
  const touched = ref(false)
  /** The browser moves its own thumb while a button is down, a little beside the band under the pointer. */
  let pressed = false
  /** A click has chosen what is read: the mouse that goes on over the plot changes nothing until the next click. */
  let held = false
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
    if (held && !pressed) return
    const box = slider.value!.getBoundingClientRect()
    if (box.width <= 0 || count.value === 0) return
    const share = (event.clientX - box.left) / box.width
    const at = options.edges() ? Math.round(share * (count.value - 1)) : Math.floor(share * count.value)
    read(Math.min(count.value - 1, Math.max(0, at)))
  }
  /** Where a finger came down, and when the last one lifted. */
  let from: { x: number; y: number } | undefined
  let lifted = -Infinity
  // A finger leaves the plot when it lifts: the reading stays, and the focus makes the next tap elsewhere end it.
  // A tap chooses as well, a finger that slid has only read.
  function onPointerup(event: PointerEvent): void {
    held = event.pointerType !== 'touch' && options.holds() && !options.pick()
    if (event.pointerType !== 'touch' && !held) return
    touched.value = true
    lifted = event.timeStamp
    slider.value?.focus({ preventScroll: true })
    if (from !== undefined && Math.hypot(event.clientX - from.x, event.clientY - from.y) < 10) options.pick()?.(index.value)
  }
  // Some browsers send a click after the tap on a slider, some keep it to themselves.
  function onClick(event: MouseEvent): void {
    if (event.timeStamp - lifted > 700) options.pick()?.(index.value)
  }
  // Keyboard focus, or a click, holds the reading until the focus goes elsewhere or Escape.
  function onLeave(event: FocusEvent): void {
    const to = event.relatedTarget as Node | null
    if (to && (to === slider.value || options.beside()?.contains(to))) return
    open.value = false
    touched.value = false
  }
  // Where one is picked the reading goes back to that one: what the pointer crossed on its way to a link beside the figures is
  // not what was chosen. A finger leaves by lifting.
  function onPointerleave(event: PointerEvent): void {
    if (document.activeElement !== slider.value) open.value = false
    else if (options.pick() && event.pointerType !== 'touch') readKey.value = keys()[Math.max(0, rest())]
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
  /** A screen reader moves a native slider without keys. A chart in a form is no field of it: the event ends here. */
  function onInput(event: Event): void {
    event.stopPropagation()
    if (pressed) slider.value!.value = String(index.value + 1)
    else read(Number(slider.value!.value) - 1)
  }
  // On the document: a reading opened by the mouse has no focus. Cancelled, so a dialog under it stays for the next Escape.
  function onEscape(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return
    event.preventDefault()
    open.value = false
    // What is chosen next is what is shown, not a category that was left.
    readKey.value = undefined
  }
  const listen = (on: boolean): void => on ? document.addEventListener('keydown', onEscape, true) : document.removeEventListener('keydown', onEscape, true)
  watch(open, (on) => { listen(on); if (!on) held = false })
  watch(options.known, () => (open.value = false))
  onBeforeUnmount(() => listen(false))

  return {
    open, index, shown, touched, onLeave,
    on: {
      pointermove: onPointer,
      // Captured, so that the button's release is heard wherever it happens.
      pointerdown: (event: PointerEvent) => { pressed = true; from = { x: event.clientX, y: event.clientY }; slider.value?.setPointerCapture?.(event.pointerId); onPointer(event) },
      pointerup: (event: PointerEvent) => { pressed = false; onPointerup(event) },
      pointerleave: onPointerleave,
      pointercancel: () => { pressed = false; open.value = false },
      click: onClick,
      focus: () => { open.value = true },
      blur: onLeave,
      keydown: onKeydown,
      input: onInput,
      change: (event: Event) => event.stopPropagation(),
    },
  }
}
