// Where the toasts stand. Over everything else: in the top layer, and raised again for each new one.
// While a dialog is open they are inside it, because the page around it is inert, and cover neither its
// title nor its buttons.
import { computed, onBeforeUnmount, onMounted, ref, watch, type ComputedRef, type Ref } from 'vue'
import { onKeyboard, topModal } from '../modal'
import type { ToastItem } from './toast'

export interface Box { left: number; top: number; width: number; height: number }

/**
 * `end` is their usual corner, at the bottom; `start` the other one; `top` the end of the upper edge;
 * `over` lies on the panel, just above its buttons, where a panel leaves no room at all.
 */
export type Spot = 'end' | 'start' | 'top' | 'over'

/** The first place where toasts of this size do not touch the panel. `gap` is their distance to the edges. */
export function spotOf(panel: Box, toasts: { width: number; height: number }, screen: { width: number; height: number }, gap = 16, rtl = false): Spot {
  const right = screen.width - toasts.width - gap
  const [end, start] = rtl ? [gap, right] : [right, gap]
  const bottom = screen.height - toasts.height - gap
  const free = (left: number, top: number): boolean => left + toasts.width <= panel.left || left >= panel.left + panel.width || top + toasts.height <= panel.top || top >= panel.top + panel.height
  if (free(end, bottom)) return 'end'
  if (free(start, bottom)) return 'start'
  if (free(end, gap)) return 'top'
  return 'over'
}

export interface Stand {
  /** The dialog they are in, or null. */
  modal: ComputedRef<HTMLDialogElement | null>
  spot: Ref<Spot>
  /** One has faded out: with the last one they leave the top layer. */
  lower: () => void
}

export function useStand(host: Readonly<Ref<HTMLElement | null>>, shown: Readonly<Ref<readonly ToastItem[]>>): Stand {
  const modal = computed(() => topModal.value)
  const spot = ref<Spot>('end')
  let up = false

  function raise(): void {
    const box = host.value
    // With the focus inside they are on top, and would lose it.
    if (!box || (up && box.contains(document.activeElement))) return
    if (up) box.hidePopover?.()
    up = shown.value.length > 0
    if (up) box.showPopover?.()
  }

  function stand(): void {
    const [box, dialog] = [host.value, modal.value]
    if (!box || !dialog) return void (spot.value = 'end')
    // As they stand in the layout: the dialog may still be on its way in.
    const { offsetLeft: left, offsetTop: top, offsetWidth: width, offsetHeight: height } = dialog
    const { clientWidth, clientHeight } = document.documentElement
    spot.value = spotOf({ left, top, width, height }, { width: box.offsetWidth, height: box.offsetHeight }, { width: clientWidth, height: clientHeight }, 16, getComputedStyle(box).direction === 'rtl')
    const actions = dialog.querySelector('.ui-dialog__foot')?.getBoundingClientRect()
    box.style.setProperty('--ui-toast-over', `${actions ? Math.round(clientHeight - top - (actions.top - dialog.getBoundingClientRect().top)) : 0}px`)
  }

  const sizes = new ResizeObserver(stand)
  const newest = computed(() => Math.max(0, ...shown.value.map(({ turn }) => turn)))
  watch([modal, newest], ([dialog, turn], [before, turnBefore]) => {
    if (dialog !== before) {
      // Moved in the page they dropped out of the top layer.
      up = false
      sizes.disconnect()
      if (dialog) for (const element of [dialog, host.value!, document.documentElement]) sizes.observe(element)
    } else if (turn <= turnBefore) return
    raise()
    stand()
  }, { flush: 'post' })

  let offKeyboard = (): void => undefined
  onMounted(() => {
    offKeyboard = onKeyboard((covered) => host.value?.style.setProperty('--ui-keyboard', `${covered}px`))
    raise()
  })
  onBeforeUnmount(() => {
    sizes.disconnect()
    offKeyboard()
  })
  return { modal, spot, lower: () => { if (up && shown.value.length === 0) raise() } }
}
