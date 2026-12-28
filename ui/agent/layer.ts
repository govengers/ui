// layer: keeps what the agent draws (the ring, the pointer, the bubble) above everything else on the
// screen. An open modal dialog lies in the browser's top layer and makes the rest of the page inert,
// so a z-index does not help: the marks are a manual popover that stands inside the dialog on top.
import { onBeforeUnmount, onMounted, type Ref } from 'vue'
import { openDialog } from './types'

export function useLayer(layer: Readonly<Ref<HTMLElement | null>>) {
  let covered = false

  /** Shows it where it belongs now; called before every frame, does nothing while all is right. */
  function keep(): void {
    const element = layer.value
    if (!element) return
    const home = openDialog() ?? document.body
    const open = element.matches(':popover-open')
    if (element.parentElement === home && open && !covered) return
    covered = false
    const focused = element.contains(document.activeElement) ? document.activeElement as HTMLElement : null
    if (open) element.hidePopover()
    // Not the last one and not the first: a dialog spaces its parts by :first-child and :last-child.
    if (element.parentElement !== home) home.insertBefore(element, home === document.body ? null : home.lastElementChild)
    element.showPopover()
    // Moved or hidden for this moment, it lost the focus it held.
    focused?.focus({ preventScroll: true })
  }

  /** What opened later (a menu, a toast) lies above it: it comes up again with the next frame. */
  function onToggle(event: Event): void {
    if ((event as ToggleEvent).newState === 'open' && event.target !== layer.value) covered = true
  }
  onMounted(() => document.addEventListener('toggle', onToggle, true))
  onBeforeUnmount(() => document.removeEventListener('toggle', onToggle, true))

  return { keep }
}
