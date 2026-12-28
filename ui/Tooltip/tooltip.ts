// Tooltip timing and the one-at-a-time rule (D90): module state, shared by every Tooltip.

/** Milliseconds a hovering mouse or pen waits before the tooltip shows. */
export const tooltipDelay = 500
/** Milliseconds a tooltip survives after the pointer left, so the pointer can cross the gap to the panel. */
export const tooltipGrace = 100
/** Milliseconds after a tooltip in which the next one shows without waiting: somebody reads through a row of them. */
export const tooltipWarm = 300

/** `now`: without a farewell, because the next one takes its place. */
type Hide = (now?: boolean) => void
let hideShown: Hide | undefined
let hiddenAt = -Infinity

/** Only one tooltip is shown at a time: the one that shows hides the one before. */
export function claim(hide: Hide): void {
  if (hideShown !== hide) hideShown?.(true)
  hideShown = hide
}

export function release(hide: Hide): void {
  if (hideShown !== hide) return
  hideShown = undefined
  hiddenAt = performance.now()
}

/** Another one is shown, or was a moment ago: the next follows at once. */
export function isWarm(): boolean {
  return hideShown !== undefined || performance.now() - hiddenAt < tooltipWarm
}

/**
 * The focus was given back, not taken there: after Escape, Enter or the space bar a menu or a dialog
 * closed. Nobody asks what the button is that they have just used.
 */
export let givenBack = false
if (typeof document !== 'undefined') document.addEventListener('keydown', (event) => { givenBack = ['Escape', 'Enter', ' '].includes(event.key) }, true)

/** As on a fresh page: no tooltip was read and no key pressed. Between two tests. */
export function forget(): void {
  hiddenAt = -Infinity
  givenBack = false
}

/**
 * Focus that arrives in an open modal dialog from outside it, or from nowhere, is the dialog
 * moving focus while it opens: everything outside it is inert, so the user cannot have come from
 * there. Its first control shows no tooltip then, and one Escape closes the dialog.
 */
export function modalOpening(element: Element, from: Node | null): boolean {
  const dialog = element.closest('dialog')
  try {
    return !!dialog?.matches(':modal') && !dialog.contains(from)
  } catch {
    return false
  }
}

/** True where the browser does not know `:focus-visible`, so keyboard users are never left out. */
export function focusVisible(element: Element): boolean {
  try {
    return element.matches(':focus-visible')
  } catch {
    return true
  }
}
