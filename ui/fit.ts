// fit: how many of the things in a row have room, so that the rest can stand behind a "More" and
// none is cut, pushed out of the screen or wrapped. The areas of a top bar, the actions of a page,
// the middle of a path.
import { onBeforeUnmount, onMounted, onUpdated, ref, type InjectionKey, type Ref } from 'vue'

export interface Room {
  /** What each thing takes, in the order in which it is kept: the last one goes first. */
  widths: readonly number[]
  /** What there is. */
  room: number
  gap?: number | undefined
  /** What the "More" takes when not all of them fit. */
  more?: number | undefined
}

/** How many of them fit; all of them only without the "More". */
export function howManyFit({ widths, room, gap = 0, more }: Room): number {
  const all = widths.reduce((sum, width) => sum + width, 0) + gap * Math.max(0, widths.length - 1)
  // Half a pixel is rounding, not a lack of room.
  if (all <= room + 0.5) return widths.length
  // Without a "More" the first of them has nothing beside it.
  let used = more ?? -gap
  let count = 0
  for (const width of widths) {
    used += width + gap
    if (used > room + 0.5) break
    count += 1
  }
  return count
}

/**
 * What something else is going to take of the width later, in px: a record that opens beside its list. A row in
 * the list that counts without it stands from the start as it will stand then, and nothing under it moves.
 */
export const roomTaken: InjectionKey<() => number> = Symbol('roomTaken')

/**
 * The width an element takes, also when it is hidden with `visibility` or lies outside the flow. To the fraction
 * of a pixel, but in the pixels of the layout, as the room it is compared with: in a picture drawn at two thirds
 * of its size the box on the screen is smaller than the one that is laid out.
 */
export function widthOf(element: Element): number {
  const { width, height } = element.getBoundingClientRect()
  const { offsetWidth, offsetHeight } = element as HTMLElement
  // Drawn smaller it is smaller in both directions; half a pixel is rounding. What has no layout has no offset.
  return offsetHeight && Math.abs(offsetWidth - width) >= 1 && Math.abs(offsetHeight - height) >= 1 ? offsetWidth : width
}

/**
 * The number that fits, measured again when the box, or a thing in it marked `data-fit`, changes its
 * size: another window, another language, a font that arrived. Before the first measure it is all of
 * them. `measure` answers undefined while there is nothing to measure.
 *
 * What does not fit keeps `data-fit` and hides with `position: absolute; width: max-content; visibility: hidden`,
 * so its width stays known. The box must not get wider by what is shown in it (`flex: 1; min-width: 0`).
 */
export function useFit(box: Readonly<Ref<HTMLElement | null>>, measure: (box: HTMLElement) => Room | undefined): Ref<number> {
  const count = ref(Infinity)
  let observer: ResizeObserver | undefined
  let observed: Element[] = []

  function run(): void {
    const room = box.value && measure(box.value)
    if (room) count.value = howManyFit(room)
  }
  function watchSizes(): void {
    if (typeof ResizeObserver === 'undefined') return
    const now = box.value ? [box.value, ...box.value.querySelectorAll('[data-fit]')] : []
    if (now.length === observed.length && now.every((element, index) => element === observed[index])) return
    observer?.disconnect()
    observer = new ResizeObserver(run)
    for (const element of now) observer.observe(element)
    observed = now
  }
  const sync = (): void => { watchSizes(); run() }
  onMounted(sync)
  onUpdated(sync)
  onBeforeUnmount(() => observer?.disconnect())
  return count
}

/** The height of a line, near enough where it is `normal`. */
function lineOf(text: HTMLElement): number {
  const { lineHeight, fontSize } = getComputedStyle(text)
  return parseFloat(lineHeight) || parseFloat(fontSize)
}

/** Whether a text of one line, or of as many `lines` as its box lets through, is cut: then a Tooltip says the whole of it. */
export function useCut(text: Readonly<Ref<HTMLElement | null>>, lines = false): Ref<boolean> {
  const cut = ref(false)
  let observer: ResizeObserver | undefined
  let observed: HTMLElement | null = null
  function measure(): void {
    const box = text.value
    // Letters may reach a little out of a tight line; what is hidden is a whole one.
    cut.value = box !== null && (box.scrollWidth > box.clientWidth || (lines && box.scrollHeight - box.clientHeight > lineOf(box) / 2))
  }
  // After every render, too: a longer name in a box of the same size tells no observer.
  function sync(): void {
    if (text.value !== observed && typeof ResizeObserver !== 'undefined') {
      observer ??= new ResizeObserver(measure)
      observer.disconnect()
      observed = text.value
      if (observed) observer.observe(observed)
    }
    measure()
  }
  onMounted(() => {
    sync()
    // Other letters in a box of the same size.
    document.fonts?.addEventListener('loadingdone', measure)
  })
  onUpdated(sync)
  onBeforeUnmount(() => {
    observer?.disconnect()
    document.fonts?.removeEventListener('loadingdone', measure)
  })
  return cut
}
