// Columns with a width of their own: the edge of a head is dragged, or moved with the arrow keys. The
// first change holds every column at the width it has, so that only the one in the hand moves; the last
// column takes what is left.
import { computed, nextTick, onScopeDispose, shallowRef, type Ref } from 'vue'

export type Widths = Record<string, number>

/** No column gets narrower, in px. */
export const least = 64
const step = 20
const smallStep = 4

/** `table`: its heads carry `data-column`. `shown`: the columns that are there now. */
export function useWidths(table: Readonly<Ref<HTMLElement | null>>, widths: Ref<Widths>, shown: () => readonly string[]) {
  /** The widths as they came out, for the columns that nobody gave one. */
  const seen = shallowRef<Widths>({})
  const now = computed(() => ({ ...seen.value, ...widths.value }))
  const look = (): void => { seen.value = measured() }
  const held = computed(() => Object.keys(widths.value).length > 0)
  const total = computed(() => shown().reduce((sum, key) => sum + (widths.value[key] ?? least), 0))

  const heads = (): HTMLElement[] => [...(table.value?.querySelectorAll<HTMLElement>('th[data-column]') ?? [])]
  const measured = (): Widths => Object.fromEntries(heads().map((head) => [head.dataset['column']!, Math.round(head.getBoundingClientRect().width)]))

  function set(key: string, width: number, from: Widths): void {
    widths.value = { ...widths.value, ...from, [key]: Math.max(least, Math.round(width)) }
  }

  let letGo = (): void => undefined
  function drag(event: PointerEvent, key: string): void {
    if (event.button !== 0) return
    event.preventDefault()
    const from = measured()
    const handle = event.currentTarget as HTMLElement
    const way = getComputedStyle(handle).direction === 'rtl' ? -1 : 1
    const move = (next: PointerEvent): void => set(key, from[key]! + way * (next.clientX - event.clientX), from)
    handle.setPointerCapture(event.pointerId)
    handle.addEventListener('pointermove', move)
    letGo = () => handle.removeEventListener('pointermove', move)
    handle.addEventListener('lostpointercapture', letGo, { once: true })
  }

  function press(event: KeyboardEvent, key: string): void {
    const way = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
    if (event.key === 'Enter') reset()
    else if (way) {
      const from = measured()
      const turned = getComputedStyle(event.currentTarget as HTMLElement).direction === 'rtl' ? -way : way
      set(key, from[key]! + turned * (event.shiftKey ? smallStep : step), from)
    } else return
    event.preventDefault()
  }

  /** Every column as its content asks for again. */
  function reset(): void {
    widths.value = {}
    void nextTick(look)
  }

  onScopeDispose(() => letGo())
  return { held, total, now, measured, look, drag, press, reset }
}
