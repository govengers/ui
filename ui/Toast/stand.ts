// Where the toasts stand. Over everything else: in the top layer, and raised again for each new one.
// While a dialog is open they are inside it, because the page around it is inert, and cover neither its
// title nor its buttons. On the page they stand above the buttons at the end of a form or a pane.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, type ComputedRef, type Ref } from 'vue'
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

/** What is on its way out and takes no press any more: there is room the moment it has faded. */
const leaving = '[inert], [class*="-leave-active"]'

export interface Stand {
  /** The dialog they are in, or null. */
  modal: ComputedRef<HTMLDialogElement | null>
  spot: Ref<Spot>
  /** They stand somewhere else than a moment ago: they fade in there. */
  moved: Ref<boolean>
  /** One has faded out: with the last one they leave the top layer. */
  lower: () => void
}

export function useStand(host: Readonly<Ref<HTMLElement | null>>, shown: Readonly<Ref<readonly ToastItem[]>>): Stand {
  const modal = computed(() => topModal.value)
  const spot = ref<Spot>('end')
  const moved = ref(false)
  let up = false
  /** By the keyboard of a phone. */
  let covered = 0

  function raise(): void {
    const box = host.value
    // With the focus inside they are on top, and would lose it.
    if (!box || (up && box.contains(document.activeElement))) return
    if (up) box.hidePopover?.()
    up = shown.value.length > 0
    if (up) box.showPopover?.()
    page.disconnect()
    if (up) page.observe(document.body, { childList: true, subtree: true, attributeFilter: ['data-state', 'data-over'] })
  }

  function go(to: Spot): void {
    if (to === spot.value) return
    spot.value = to
    moved.value = up
  }
  function stand(): void {
    const [box, dialog] = [host.value, modal.value]
    if (!box || !dialog) return go('end')
    // As they stand in the layout: the dialog may still be on its way in.
    const { offsetLeft: left, offsetTop: top, offsetWidth: width, offsetHeight: height } = dialog
    const { clientWidth, clientHeight } = document.documentElement
    const rtl = getComputedStyle(box).direction === 'rtl'
    go(spotOf({ left, top, width, height }, { width: box.offsetWidth, height: box.offsetHeight }, { width: clientWidth, height: clientHeight - covered }, 16, rtl))
    const actions = dialog.querySelector('.ui-dialog__foot')?.getBoundingClientRect()
    box.style.setProperty('--ui-toast-over', `${actions ? Math.round(clientHeight - top - (actions.top - dialog.getBoundingClientRect().top)) : 0}px`)
    box.style.setProperty('--ui-toast-side', `${rtl ? left : clientWidth - left - width}px`)
  }

  /**
   * The Buttons at the end of a form, where they rest in the page, those at the foot of a pane, the
   * field of a conversation, which somebody goes on writing in, the way from change to change under a
   * narrow Diff, and what can be done with ticked rows, which stay ticked for the next thing. A page marks
   * a bar of its own with `data-toasts-above`. Where
   * one stands changes with every scroll, so it is measured when a toast comes, when the page has come
   * to rest, and when another page or other Buttons came under the toast.
   *
   * An ActionBar that floats is known to the styles, with one line of words: what it is higher than that
   * is measured, too, as it stands in the layout, for it may still be on its way in.
   *
   * On its own way it is not yet where it will stand, and would be lifted twice: it asks again when it has arrived.
   * The first one comes in where there is room (`came`): nobody has seen it anywhere else.
   */
  function makeWay(came = false): void {
    const box = host.value
    if (!box || box.getAnimations?.().length) return
    let rest = 0
    if (!modal.value && up) {
      const was = parseFloat(box.style.getPropertyValue('--ui-toast-rest')) || 0
      const own = box.getBoundingClientRect()
      const [top, bottom] = [own.top + was, own.bottom + was]
      for (const bar of document.querySelectorAll('.ui-action-bar:not([data-over], [data-state="clean"], [data-state="saved"]), .ui-pane-foot, .ui-detail-beside .ui-dialog__foot, [data-stays] > .ui-decision-card__foot, .ui-composer, .ui-diff__bar, .ui-selection-bar, .ui-item-list__bar, [data-toasts-above]')) {
        if (bar.closest(leaving)) continue
        const at = bar.getBoundingClientRect()
        if (at.height > 0 && at.left < own.right && at.right > own.left && at.top < bottom && at.bottom > top) rest = Math.max(rest, Math.round(bottom - at.top))
      }
      const foot = (element: Element): number => parseFloat(getComputedStyle(element).bottom) || 0
      for (const bar of document.querySelectorAll<HTMLElement>('.ui-action-bar[data-over]:not(dialog *, [popover] *)')) {
        const at = bar.getBoundingClientRect()
        const highest = document.documentElement.clientHeight - foot(bar) - bar.offsetHeight - foot(box)
        if (at.left < own.right && at.right > own.left) rest = Math.max(rest, Math.round(bottom - highest))
      }
    }
    if (came) box.style.transition = 'none'
    box.style.setProperty('--ui-toast-rest', `${rest}px`)
    if (!came) return
    void box.offsetHeight
    box.style.transition = ''
  }
  const again = (): void => makeWay()
  let frame = 0
  const page = new MutationObserver(() => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(again)
  })
  /** Its own way there has ended, or it has faded in elsewhere. */
  const arrived = ['transitionend', 'transitioncancel', 'animationend'] as const
  const onArrived = ({ target }: Event): void => { if (target === host.value) makeWay() }

  const sizes = new ResizeObserver(stand)
  const newest = computed(() => Math.max(0, ...shown.value.map(({ turn }) => turn)))
  watch([modal, newest], ([dialog, turn], [before, turnBefore]) => {
    if (dialog !== before) {
      // Moved in the page they dropped out of the top layer.
      up = false
      sizes.disconnect()
      if (dialog) for (const element of [dialog, host.value!, document.documentElement]) sizes.observe(element)
    } else if (turn <= turnBefore) return
    const came = !up
    raise()
    stand()
    makeWay(came)
  }, { flush: 'post' })

  let offKeyboard = (): void => undefined
  onMounted(() => {
    offKeyboard = onKeyboard((now) => {
      covered = now
      host.value?.style.setProperty('--ui-keyboard', `${now}px`)
      // The panel moved up with it.
      void nextTick(stand)
    })
    raise()
    document.addEventListener('scrollend', again, true)
    for (const type of arrived) host.value?.addEventListener(type, onArrived)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('scrollend', again, true)
    sizes.disconnect()
    page.disconnect()
    cancelAnimationFrame(frame)
    offKeyboard()
  })
  return { modal, spot, moved, lower: () => { if (up && shown.value.length === 0) raise() } }
}
