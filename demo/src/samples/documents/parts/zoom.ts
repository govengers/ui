// How large a page stands in its pane. It fits the width, up to the size it has on paper; plus and
// minus go through fixed steps from wherever it is.
import { computed, onScopeDispose, ref, watch, type ComputedRef, type Ref } from 'vue'

/** A4 at 96 dpi. */
export const printedWidth = 794
const steps = [0.5, 0.75, 1, 1.25, 1.5, 2]

export interface Zoom {
  /** In CSS pixels. */
  width: ComputedRef<number>
  percent: ComputedRef<number>
  fitted: ComputedRef<boolean>
  larger: ComputedRef<number | undefined>
  smaller: ComputedRef<number | undefined>
  to(scale: number | undefined): void
}

/** `margin`: what stays free on both sides together. */
export function useZoom(pane: Readonly<Ref<HTMLElement | null>>, margin: () => number): Zoom {
  const room = ref(printedWidth)
  const chosen = ref<number>()
  const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure)
  function measure(): void {
    const width = pane.value?.clientWidth ?? 0
    if (width > 0) room.value = Math.max(200, width - margin())
  }
  watch(pane, (element, before) => {
    if (before) observer?.unobserve(before)
    if (element) { observer?.observe(element); measure() }
  }, { flush: 'post' })
  onScopeDispose(() => observer?.disconnect())

  const width = computed(() => (chosen.value === undefined ? Math.min(room.value, printedWidth) : Math.round(chosen.value * printedWidth)))
  const scale = computed(() => width.value / printedWidth)
  return {
    width, percent: computed(() => Math.round(scale.value * 100)), fitted: computed(() => chosen.value === undefined),
    larger: computed(() => steps.find((step) => step > scale.value + 0.01)), smaller: computed(() => steps.filter((step) => step < scale.value - 0.01).at(-1)),
    to: (next) => { chosen.value = next },
  }
}
