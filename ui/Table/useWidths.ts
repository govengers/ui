// Columns with a width of their own: the edge of a head is dragged, or moved with the arrow keys. The
// first change holds every column at the width it has, so that only the one in the hand moves; the last
// column takes what is left.
import { computed, nextTick, onScopeDispose, shallowRef, type Ref } from 'vue'

export type Widths = Record<string, number>

/** No column gets narrower, in px. Under a finger its edge alone takes 44 of them, and what sorts needs as much again. */
export const least = (): number => (matchMedia('(pointer: coarse)').matches ? 88 : 64)
const widest = 1200
const step = 20
const smallStep = 4

/** `table`: its heads carry `data-column`. `shown`: the columns that are there now. `room`: how wide the table's own box is, in px. */
export function useWidths(table: Readonly<Ref<HTMLElement | null>>, widths: Ref<Widths>, shown: () => readonly string[], room: () => number) {
  /** The first column stays at the side while the others pass by, so half of the box is left for them. */
  const most = (key: string): number => (key === shown()[0] ? Math.max(least(), Math.min(widest, Math.round(room() / 2))) : widest)
  /** As they can be here: they may have been made on a larger screen. */
  const given = computed<Widths>(() => Object.fromEntries(Object.entries(widths.value).map(([key, width]) => [key, Math.min(width, most(key))])))
  /** The widths as they came out, for the columns that nobody gave one. */
  const seen = shallowRef<Widths>({})
  const now = computed(() => ({ ...seen.value, ...given.value }))
  const look = (): void => { seen.value = measured() }
  const held = computed(() => Object.keys(widths.value).length > 0)
  const total = computed(() => shown().reduce((sum, key) => sum + (given.value[key] ?? least()), 0))

  const heads = (): HTMLElement[] => [...(table.value?.querySelectorAll<HTMLElement>('th[data-column]') ?? [])]
  /** In whole pixels to be kept with the user; `exact` to hold them where they stand. */
  const measured = (exact = false): Widths => Object.fromEntries(heads().map((head) => {
    const { width } = head.getBoundingClientRect()
    return [head.dataset['column']!, exact ? width : Math.round(width)]
  }))

  function set(key: string, width: number, from: Widths): void {
    widths.value = { ...widths.value, ...from, [key]: Math.min(most(key), Math.max(least(), Math.round(width))) }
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
  return { held, total, made: given, now, most, measured, look, drag, press, reset }
}
